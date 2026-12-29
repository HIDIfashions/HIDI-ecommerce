import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { RETENTION_CONSENT_VERSION } from "../retention/retention-policy.js";
import type { CartReminderChannel, CartReminderContext } from "./cart-reminder-message.js";

export type CartReminderJob = {
  id: string;
  cartId: string;
  episodeKey: string;
  channel: CartReminderChannel;
  provider: string | null;
  payload: string | null;
  attempts: number;
  firstAttemptAt: Date | null;
  leaseOwner: string;
};

@Injectable()
export class CartReminderStore {
  constructor(private readonly prisma: PrismaService) {}

  async schemaReady(): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<Array<{ ready: number }>>`
      SELECT CASE WHEN OBJECT_ID('dbo.CartReminderOutbox','U') IS NULL THEN 0 ELSE 1 END AS ready`;
    return rows[0]?.ready === 1;
  }

  async enqueue(channel: CartReminderChannel, delayMinutes: number, maxAgeDays: number) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO [dbo].[CartReminderOutbox] ([id],[cartId],[episodeKey],[channel])
        SELECT CONVERT(NVARCHAR(64), NEWID()), eligible.[cartId], eligible.[episodeKey], ${channel}
        FROM (
          SELECT TOP (50)
            c.[id] AS [cartId],
            CONCAT('cart:', c.[id], ':', DATEDIFF_BIG(SECOND, '1970-01-01', MIN(ci.[createdAt]))) AS [episodeKey]
          FROM [dbo].[Cart] c
          JOIN [dbo].[CartItem] ci ON ci.[cartId] = c.[id]
          LEFT JOIN [dbo].[User] u ON u.[id] = c.[userId]
          LEFT JOIN [dbo].[RetentionProfile] rp ON rp.[userId] = u.[id]
          WHERE (c.[expiresAt] IS NULL OR c.[expiresAt] > SYSUTCDATETIME())
            AND (rp.[id] IS NULL OR rp.[personalizationOptIn] = 1)
            AND (
              c.[userId] IS NOT NULL
              OR EXISTS (
                SELECT 1 FROM [dbo].[Order] po
                WHERE po.[cartSessionId] = c.[sessionId] AND po.[status] = 'PENDING_PAYMENT'
              )
            )
            AND NOT EXISTS (
              SELECT 1 FROM [dbo].[Order] done
              WHERE done.[status] NOT IN ('PENDING_PAYMENT', 'CANCELLED')
                AND done.[createdAt] >= CASE WHEN c.[updatedAt] > MAX(ci.[updatedAt]) THEN c.[updatedAt] ELSE MAX(ci.[updatedAt]) END
                AND (
                  (c.[sessionId] IS NOT NULL AND done.[cartSessionId] = c.[sessionId])
                  OR (c.[userId] IS NOT NULL AND done.[userId] = c.[userId])
                  OR (u.[email] IS NOT NULL AND done.[customerEmail] = u.[email])
                )
            )
          GROUP BY c.[id], c.[updatedAt], c.[sessionId], c.[userId], u.[email]
          HAVING
            (CASE WHEN c.[updatedAt] > MAX(ci.[updatedAt]) THEN c.[updatedAt] ELSE MAX(ci.[updatedAt]) END) <= DATEADD(MINUTE, -${delayMinutes}, SYSUTCDATETIME())
            AND (CASE WHEN c.[updatedAt] > MAX(ci.[updatedAt]) THEN c.[updatedAt] ELSE MAX(ci.[updatedAt]) END) >= DATEADD(DAY, -${maxAgeDays}, SYSUTCDATETIME())
            AND NOT EXISTS (
              SELECT 1 FROM [dbo].[CartReminderOutbox] existing WITH (UPDLOCK, HOLDLOCK)
              WHERE existing.[episodeKey] = CONCAT('cart:', c.[id], ':', DATEDIFF_BIG(SECOND, '1970-01-01', MIN(ci.[createdAt])))
                AND existing.[channel] = ${channel}
            )
          ORDER BY MIN(ci.[createdAt]), c.[id]
        ) eligible`;
    }, { isolationLevel: "Serializable", timeout: 15000 });
  }

  async recover() {
    await this.prisma.$executeRaw`
      UPDATE [dbo].[CartReminderOutbox] SET
        [status]=CASE WHEN [status]='PROCESSING' THEN 'RETRY'
          WHEN [provider]='RESEND' AND [firstAttemptAt]>DATEADD(HOUR,-23,SYSUTCDATETIME()) THEN 'RETRY' ELSE 'UNKNOWN' END,
        [lastError]='WORKER_LEASE_EXPIRED', [leaseOwner]=NULL, [leaseUntil]=NULL,
        [dueAt]=SYSUTCDATETIME(), [updatedAt]=SYSUTCDATETIME()
      WHERE [status] IN ('PROCESSING','SENDING') AND [leaseUntil]<SYSUTCDATETIME()`;
  }

  async claim(owner: string): Promise<CartReminderJob | null> {
    const rows = await this.prisma.$transaction((tx) => tx.$queryRaw<CartReminderJob[]>`
      ;WITH nextJob AS (
        SELECT TOP (1) * FROM [dbo].[CartReminderOutbox] WITH (UPDLOCK, READPAST, READCOMMITTEDLOCK)
        WHERE [status] IN ('PENDING','RETRY','WAITING_CONFIG') AND [dueAt] <= SYSUTCDATETIME()
        ORDER BY [dueAt], [id]
      )
      UPDATE nextJob SET [status]='PROCESSING', [leaseOwner]=${owner},
        [leaseUntil]=DATEADD(MINUTE, 2, SYSUTCDATETIME()), [updatedAt]=SYSUTCDATETIME()
      OUTPUT INSERTED.[id], INSERTED.[cartId], INSERTED.[episodeKey], INSERTED.[channel], INSERTED.[provider],
        INSERTED.[payload], INSERTED.[attempts], INSERTED.[firstAttemptAt], INSERTED.[leaseOwner]`,
      { isolationLevel: "ReadCommitted", timeout: 15000 });
    return rows[0] ?? null;
  }

  async loadCartContext(cartId: string, expectedEpisodeKey: string): Promise<CartReminderContext | null> {
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
      include: {
        user: {
          include: {
            retentionProfile: true,
          },
        },
        items: {
          orderBy: { createdAt: "asc" },
          include: {
            product: true,
            variant: { include: { inventory: true } },
          },
        },
      },
    });
    if (!cart || !cart.items.length) return null;

    const firstItemAt = Math.min(...cart.items.map((item) => item.createdAt.getTime()));
    const episodeKey = `cart:${cart.id}:${Math.floor(firstItemAt / 1000)}`;
    const lastActivityAt = new Date(Math.max(cart.updatedAt.getTime(), ...cart.items.map((item) => item.updatedAt.getTime())));

    const pendingOrder = cart.sessionId
      ? await this.prisma.order.findFirst({
          where: { cartSessionId: cart.sessionId, status: "PENDING_PAYMENT" },
          orderBy: { createdAt: "desc" },
          select: { customerEmail: true, customerPhone: true, shippingAddress: true },
        })
      : null;

    let fallbackName: string | null = null;
    if (pendingOrder?.shippingAddress) {
      try {
        const parsed = typeof pendingOrder.shippingAddress === "string"
          ? JSON.parse(pendingOrder.shippingAddress)
          : pendingOrder.shippingAddress;
        if (parsed && typeof parsed === "object" && typeof (parsed as any).firstName === "string") {
          fallbackName = (parsed as any).firstName;
        }
      } catch {
        fallbackName = null;
      }
    }

    const email = cart.user?.email ?? pendingOrder?.customerEmail ?? null;
    const phone = cart.user?.phone ?? pendingOrder?.customerPhone ?? null;

    const completedOrder = await this.prisma.order.findFirst({
      where: {
        status: { notIn: ["PENDING_PAYMENT", "CANCELLED"] },
        createdAt: { gte: lastActivityAt },
        OR: [
          ...(cart.sessionId ? [{ cartSessionId: cart.sessionId }] : []),
          ...(cart.userId ? [{ userId: cart.userId }] : []),
          ...(email ? [{ customerEmail: { equals: email } }] : []),
        ],
      },
      select: { id: true },
    });

    const weekAgo = new Date(Date.now() - 7 * 86_400_000);
    const weeklyCartSent = await this.prisma.cartReminderOutbox.count({
      where: {
        status: "SENT",
        sentAt: { gte: weekAgo },
        OR: [
          { cartId: cart.id },
          ...(cart.userId ? [{ cart: { userId: cart.userId } }] : []),
        ],
      },
    });
    const weeklyRetentionSent = cart.user?.retentionProfile
      ? await this.prisma.retentionDelivery.count({
          where: {
            profileId: cart.user.retentionProfile.id,
            category: "MARKETING",
            status: "SENT",
            sentAt: { gte: weekAgo },
          },
        })
      : 0;

    const rp = cart.user?.retentionProfile;
    const optedOut = Boolean(rp && !rp.personalizationOptIn);
    const marketingOptIn = Boolean(
      cart.user?.marketingOptIn
      || (rp?.whatsappOptIn && rp.personalizationOptIn && rp.consentVersion === RETENTION_CONSENT_VERSION),
    );

    return {
      cartId: cart.id,
      episodeKey: expectedEpisodeKey === episodeKey ? episodeKey : `${episodeKey}:mismatch`,
      sessionId: cart.sessionId,
      userId: cart.userId,
      customerName: cart.user?.firstName ?? fallbackName,
      email,
      phone,
      items: cart.items.map((item) => ({
        productName: item.product.name,
        size: item.variant.size,
        color: item.variant.color,
        quantity: item.quantity,
        unitPricePaise: item.variant.pricePaise,
        available: item.variant.inventory
          ? Math.max(0, item.variant.inventory.onHand - item.variant.inventory.reserved - item.variant.inventory.safetyStock)
          : 0,
        productActive: item.product.status === "ACTIVE",
        variantActive: item.variant.active,
      })),
      updatedAt: lastActivityAt,
      expiresAt: cart.expiresAt,
      optedOut,
      marketingOptIn,
      weeklySentCount: weeklyCartSent + weeklyRetentionSent,
      purchasedSinceActivity: Boolean(completedOrder),
    };
  }

  async beginSend(job: CartReminderJob, provider: string, payload: string): Promise<boolean> {
    const changed = await this.prisma.$executeRaw`
      UPDATE [dbo].[CartReminderOutbox] SET [status]='SENDING', [provider]=${provider}, [payload]=${payload},
        [attempts]=[attempts]+1, [firstAttemptAt]=COALESCE([firstAttemptAt], SYSUTCDATETIME()),
        [leaseUntil]=DATEADD(MINUTE, 2, SYSUTCDATETIME()), [updatedAt]=SYSUTCDATETIME()
      WHERE [id]=${job.id} AND [leaseOwner]=${job.leaseOwner} AND [status]='PROCESSING' AND [leaseUntil]>SYSUTCDATETIME()`;
    return changed === 1;
  }

  async finish(job: CartReminderJob, status: string, error: string | null, messageId: string | null = null, delaySeconds = 0) {
    await this.prisma.$executeRaw`
      UPDATE [dbo].[CartReminderOutbox] SET [status]=${status}, [lastError]=${error},
        [providerMessageId]=${messageId}, [sentAt]=CASE WHEN ${status}='SENT' THEN SYSUTCDATETIME() ELSE [sentAt] END,
        [dueAt]=DATEADD(SECOND, ${delaySeconds}, SYSUTCDATETIME()), [leaseOwner]=NULL, [leaseUntil]=NULL, [updatedAt]=SYSUTCDATETIME()
      WHERE [id]=${job.id} AND [leaseOwner]=${job.leaseOwner} AND [status] IN ('PROCESSING','SENDING')`;
  }

  async summary() {
    return this.prisma.$queryRaw<Array<{ channel: string; status: string; count: number }>>`
      SELECT [channel],[status],COUNT(*) AS [count] FROM [dbo].[CartReminderOutbox] GROUP BY [channel],[status]`;
  }

  async recent() {
    return this.prisma.cartReminderOutbox.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        cartId: true,
        channel: true,
        status: true,
        provider: true,
        attempts: true,
        sentAt: true,
        lastError: true,
        createdAt: true,
      },
    });
  }
}
