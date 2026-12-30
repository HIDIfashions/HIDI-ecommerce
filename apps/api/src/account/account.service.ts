import { decodeJson } from "../prisma/json.js";
import { BadRequestException, ConflictException, Injectable, NotFoundException, Optional } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import type { VerifiedAuthUser } from "../auth/supabase-auth.service.js";
import { WalletService } from "../wallet/wallet.service.js";
import { withSerializableRetry } from "../wallet/wallet-transaction.js";
import { appendOrderAudit } from "../audit/order-audit.js";
import { ReviewsService } from "../reviews/reviews.service.js";
import { parseSilverCoinGiftFromNotes } from "../checkout/silver-coin-gift.js";
import { DelhiveryService } from "../delhivery/delhivery.service.js";

const RETURN_WINDOW_DAYS = 7;
const RETURN_REASONS = new Set([
  "SIZE_FIT",
  "DAMAGED_DEFECTIVE",
  "WRONG_ITEM",
  "DIFFERENT_FROM_DESCRIPTION",
  "QUALITY_NOT_EXPECTED",
  "CHANGED_MIND",
  "OTHER",
]);
const ACTIVE_RETURN_STATUSES = ["REQUESTED", "APPROVED", "PICKUP_SCHEDULED", "RECEIVED", "REFUND_PROCESSING", "EXCHANGE_SHIPPED"];
const CANCELLABLE_ORDER_STATUSES = new Set(["PENDING_PAYMENT", "CONFIRMED", "PACKED", "PAYMENT_REVIEW"]);
const DISPATCHED_SHIPMENT_STATUSES = new Set(["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"]);

const ORDER_DETAIL_INCLUDE = {
  items: {
    include: {
      product: {
        include: {
          images: { orderBy: { position: "asc" as const }, take: 1 },
          variants: {
            where: { active: true },
            include: { inventory: true },
            orderBy: [{ color: "asc" as const }, { size: "asc" as const }],
          },
        },
      },
      variant: {
        include: { images: { orderBy: { position: "asc" as const }, take: 1 } },
      },
      returnRequests: { orderBy: { createdAt: "desc" as const } },
      review: true,
    },
    orderBy: { id: "asc" as const },
  },
  payments: { orderBy: { createdAt: "desc" as const }, take: 1 },
  shipments: { orderBy: [{ deliveredAt: "desc" as const }, { createdAt: "desc" as const }] },
};

function findStageDate(events: Array<{ eventType: string; toStatus?: string | null; createdAt: Date }>, status: string, eventTypes: string[]) {
  const match = events.find((event) => event.toStatus === status || eventTypes.includes(event.eventType));
  return match?.createdAt ?? null;
}

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly reviews: ReviewsService,
    @Optional() private readonly delhivery?: DelhiveryService,
  ) {}

  private async customer(authUser: VerifiedAuthUser) {
    const firstName = typeof authUser.metadata.first_name === "string" ? authUser.metadata.first_name : null;
    const lastName = typeof authUser.metadata.last_name === "string" ? authUser.metadata.last_name : null;

    const wallet = await this.prisma.walletAccount.findUnique({
      where: { authSubject: authUser.id }, select: { userId: true },
    });

    let user;
    if (wallet) {
      user = await this.prisma.user.findUniqueOrThrow({ where: { id: wallet.userId } });
    } else if (authUser.phoneVerified && authUser.phone) {
      user = await this.prisma.user.upsert({
        where: { phone: authUser.phone },
        create: { phone: authUser.phone, email: authUser.email ?? null, firstName, lastName },
        update: authUser.email ? { email: authUser.email } : {},
      });
    } else if (authUser.email) {
      user = await this.prisma.user.upsert({
        where: { email: authUser.email },
        create: { email: authUser.email, firstName, lastName },
        update: {},
      });
    } else {
      throw new ConflictException("A verified mobile number or email address is required");
    }

    const linkedWallet = await this.prisma.walletAccount.findUnique({ where: { userId: user.id }, select: { authSubject: true } });
    if (linkedWallet && linkedWallet.authSubject !== authUser.id) {
      throw new ConflictException("This account requires support review before linking order history");
    }

    const claimFilter = authUser.phoneVerified && authUser.phone
      ? { customerPhone: authUser.phone }
      : authUser.email
        ? { customerEmail: { equals: authUser.email } }
        : null;

    if (claimFilter) {
      const unclaimed = await this.prisma.order.findMany({
        where: { userId: null, ...claimFilter },
        select: { id: true },
      });

      if (unclaimed.length) {
        await this.prisma.order.updateMany({
          where: { id: { in: unclaimed.map((order) => order.id) }, userId: null, ...claimFilter },
          data: { userId: user.id },
        });
      }
    }

    return user;
  }

  private async loadOrderReviewMedia(orders: any[]) {
    const ids = orders.flatMap((order) => (order.items ?? []).map((item: any) => item.review?.id).filter(Boolean));
    const loader = (this.reviews as { reviewMediaMap?: (ids: string[]) => Promise<Map<string, Array<{ url: string; type: "image" | "video" }>>> })?.reviewMediaMap;
    if (!ids.length || typeof loader !== "function") {
      return new Map<string, Array<{ url: string; type: "image" | "video" }>>();
    }
    return loader.call(this.reviews, ids);
  }

  async orders(authUser: VerifiedAuthUser) {
    const user = await this.customer(authUser);
    const orders = await this.prisma.order.findMany({
      where: { userId: user.id, status: { not: "CANCELLED" } },
      orderBy: { createdAt: "desc" },
      include: ORDER_DETAIL_INCLUDE,
    });
    const mediaMap = await this.loadOrderReviewMedia(orders);

    return {
      customer: {
        email: authUser.email ?? user.email,
        phone: authUser.phone ?? user.phone,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      orders: orders.map((order) => this.serializeOrder(order, [], mediaMap)),
    };
  }

  private serializeOrder(
    order: any,
    auditEvents: Array<{ eventType: string; toStatus?: string | null; createdAt: Date }>,
    reviewMediaMap = new Map<string, Array<{ url: string; type: "image" | "video" }>>(),
  ) {
    const shipment = order.shipments?.[0] ?? null;
    const confirmedAt = findStageDate(auditEvents, "CONFIRMED", ["ORDER_CONFIRMED"])
      ?? (order.status !== "PENDING_PAYMENT" ? order.createdAt : null);
    const packedAt = findStageDate(auditEvents, "PACKED", ["ORDER_PACKED"]);
    const shippedAt = shipment?.shippedAt ?? findStageDate(auditEvents, "SHIPPED", ["ORDER_SHIPPED"]);
    const deliveredAt = order.shipments?.find((entry: any) => entry.deliveredAt)?.deliveredAt
      ?? findStageDate(auditEvents, "DELIVERED", ["ORDER_DELIVERED"])
      ?? (order.status === "DELIVERED" ? order.updatedAt : null);
    const cancelledAt = findStageDate(auditEvents, "CANCELLED", ["ORDER_CANCELLED"])
      ?? (order.status === "CANCELLED" ? order.updatedAt : null);
    const returnWindowEndsAt = deliveredAt
      ? new Date(deliveredAt.getTime() + RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000)
      : null;
    const canReturnOrExchange = order.status === "DELIVERED"
      && !!returnWindowEndsAt
      && returnWindowEndsAt.getTime() > Date.now();
    const canCancel = CANCELLABLE_ORDER_STATUSES.has(order.status)
      && !(order.shipments ?? []).some((entry: any) => DISPATCHED_SHIPMENT_STATUSES.has(entry.status));

    const createdMs = new Date(order.createdAt).getTime();
    const estimatedDeliveryStart = !deliveredAt && order.status !== "CANCELLED"
      ? new Date(createdMs + 3 * 24 * 60 * 60 * 1000)
      : null;
    const estimatedDeliveryEnd = !deliveredAt && order.status !== "CANCELLED"
      ? new Date(createdMs + 7 * 24 * 60 * 60 * 1000)
      : null;

    const allRequests = (order.items ?? [])
      .flatMap((item: any) => item.returnRequests ?? [])
      .sort((a: any, b: any) => b.createdAt.getTime() - a.createdAt.getTime());
    const activeAfterSales = allRequests.find((request: any) => ACTIVE_RETURN_STATUSES.includes(request.status));
    const latestAfterSales = activeAfterSales ?? allRequests[0] ?? null;

    return {
      orderNumber: order.orderNumber,
      status: order.status,
      afterSales: latestAfterSales ? {
        id: latestAfterSales.id,
        type: latestAfterSales.type,
        status: latestAfterSales.status,
        createdAt: latestAfterSales.createdAt,
      } : null,
      createdAt: order.createdAt,
      confirmedAt,
      packedAt,
      shippedAt,
      deliveredAt,
      cancelledAt,
      estimatedDeliveryStart,
      estimatedDeliveryEnd,
      canCancel,
      returnWindowEndsAt,
      canReturnOrExchange,
      subtotalPaise: order.subtotalPaise,
      discountPaise: order.discountPaise,
      shippingPaise: order.shippingPaise,
      silverCoinGift: parseSilverCoinGiftFromNotes(order.notes),
      taxPaise: order.taxPaise,
      totalPaise: order.totalPaise,
      walletAppliedPaise: order.walletAppliedPaise,
      cashPayablePaise: order.totalPaise - order.walletAppliedPaise,
      paymentStatus: order.payments?.[0]?.status ?? null,
      shippingAddress: decodeJson(order.shippingAddress),
      shipment: shipment ? {
        provider: shipment.provider,
        awb: shipment.awb,
        trackingUrl: shipment.trackingUrl,
        status: shipment.status,
        createdAt: shipment.createdAt,
        shippedAt: shipment.shippedAt,
        deliveredAt: shipment.deliveredAt,
      } : null,
      itemCount: (order.items ?? []).reduce((sum: number, item: any) => sum + item.quantity, 0),
      items: (order.items ?? []).map((item: any) => {
        const exchangeSizes = Array.from(new Set(
          (item.product?.variants ?? [])
            .filter((variant: any) => {
              if (variant.color !== item.color || !variant.inventory) return false;
              const available = Math.max(0, variant.inventory.onHand - variant.inventory.reserved - variant.inventory.safetyStock);
              return available > 0;
            })
            .map((variant: any) => variant.size),
        ));
        return {
          id: item.id,
          productName: item.productName,
          slug: item.product?.slug ?? "",
          image: item.variant?.images?.[0]?.url ?? item.product?.images?.[0]?.url ?? null,
          size: item.size,
          color: item.color,
          quantity: item.quantity,
          returnableQuantity: Math.max(0, item.quantity - (item.returnRequests ?? [])
            .filter((request: any) => !["REJECTED", "CANCELLED"].includes(request.status))
            .reduce((sum: number, request: any) => sum + request.quantity, 0)),
          unitPricePaise: item.unitPricePaise,
          discountPaise: item.discountPaise,
          totalPaise: item.totalPaise,
          exchangeSizes,
          review: item.review ? {
            id: item.review.id,
            rating: item.review.rating,
            title: item.review.title,
            body: item.review.body,
            media: reviewMediaMap.get(item.review.id) ?? [],
            createdAt: item.review.createdAt,
          } : null,
          returnRequests: (item.returnRequests ?? []).map((request: any) => ({
            id: request.id,
            type: request.type,
            reason: request.reason,
            quantity: request.quantity,
            refundDestination: request.refundDestination,
            requestedSize: request.requestedSize,
            refundPaise: request.refundPaise,
            status: request.status,
            pickupProvider: request.pickupProvider,
            pickupAwb: request.pickupAwb,
            pickupTrackingUrl: request.pickupTrackingUrl,
            refundWalletPaise: request.refundWalletPaise,
            refundCashPaise: request.refundCashPaise,
            refundStatus: request.refundStatus,
            replacementProvider: request.replacementProvider,
            replacementAwb: request.replacementAwb,
            replacementTrackingUrl: request.replacementTrackingUrl,
            rejectionReason: request.rejectionReason,
            completedAt: request.completedAt,
            createdAt: request.createdAt,
          })),
        };
      }),
    };
  }

  async order(authUser: VerifiedAuthUser, orderNumber: string) {
    const user = await this.customer(authUser);
    const customerInfo = {
      email: authUser.email ?? user.email,
      phone: authUser.phone ?? user.phone,
      firstName: user.firstName,
      lastName: user.lastName,
    };
    const direct = await this.prisma.order.findFirst({
      where: { orderNumber, userId: user.id },
      include: ORDER_DETAIL_INCLUDE,
    });
    if (direct && Array.isArray((direct as any).items)) {
      const events = typeof (this.prisma as any)?.orderAuditEvent?.findMany === "function"
        ? await this.prisma.orderAuditEvent.findMany({
            where: { orderId: direct.id },
            orderBy: { createdAt: "asc" },
            select: { eventType: true, toStatus: true, createdAt: true },
          })
        : [];
      const mediaMap = await this.loadOrderReviewMedia([direct]);
      return { customer: customerInfo, order: this.serializeOrder(direct, events, mediaMap) };
    }
    const payload = await this.orders(authUser);
    const order = payload.orders.find((entry) => entry.orderNumber === orderNumber);
    if (!order) throw new NotFoundException("Order not found");
    return { customer: payload.customer, order };
  }

  async cancelOrder(
    authUser: VerifiedAuthUser,
    orderNumber: string,
    body: { reason?: unknown } = {},
  ) {
    const user = await this.customer(authUser);
    const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) : null;

    const cancelledOrder = await withSerializableRetry(this.prisma, async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WITH (UPDLOCK, HOLDLOCK, ROWLOCK) WHERE "orderNumber" = ${orderNumber} `;
      const order = await tx.order.findFirst({
        where: { orderNumber, userId: user.id },
        include: {
          items: { orderBy: { variantId: "asc" } },
          reservations: { orderBy: { variantId: "asc" } },
          shipments: true,
        },
      });
      if (!order) throw new NotFoundException("Order not found");
      if (order.status === "CANCELLED") {
        return { orderId: order.id, alreadyCancelled: true };
      }
      const dispatched = order.shipments.some((shipment) => DISPATCHED_SHIPMENT_STATUSES.has(shipment.status));
      if (!CANCELLABLE_ORDER_STATUSES.has(order.status) || dispatched) {
        throw new ConflictException("This order has already been shipped and cannot be cancelled online.");
      }

      const now = new Date();
      for (const reservation of order.reservations) {
        const locked = await tx.$queryRaw<Array<{ reserved: number; onHand: number }>>`
          SELECT "reserved", "onHand" FROM "Inventory" WITH (UPDLOCK, HOLDLOCK, ROWLOCK) WHERE "variantId" = ${reservation.variantId} 
        `;
        if (!locked[0]) continue;
        if (reservation.status === "ACTIVE") {
          await tx.inventory.update({
            where: { variantId: reservation.variantId },
            data: { reserved: Math.max(0, locked[0].reserved - reservation.quantity) },
          });
        } else if (reservation.status === "CONSUMED") {
          await tx.inventory.update({
            where: { variantId: reservation.variantId },
            data: { onHand: locked[0].onHand + reservation.quantity },
          });
        }
      }
      if (order.reservations.some((reservation) => reservation.status === "ACTIVE")) {
        await tx.inventoryReservation.updateMany({
          where: { orderId: order.id, status: "ACTIVE" },
          data: { status: "RELEASED", releasedAt: now },
        });
      }
      if (!order.reservations.some((reservation) => reservation.status === "CONSUMED") && order.status !== "PENDING_PAYMENT") {
        for (const item of order.items) {
          await tx.inventory.updateMany({
            where: { variantId: item.variantId },
            data: { onHand: { increment: item.quantity } },
          });
        }
      }

      await this.wallet.release(tx, order.id);
      await this.wallet.reverseEarned(tx, order.id, "CUSTOMER_ORDER_CANCELLED");

      await tx.order.update({
        where: { id: order.id },
        data: { status: "CANCELLED" },
      });
      await tx.shipment.updateMany({
        where: { orderId: order.id, status: { notIn: ["DELIVERED", "CANCELLED"] } },
        data: { status: "CANCELLED" },
      });
      await tx.reviewFollowUp.updateMany({
        where: { orderId: order.id, status: "PENDING" },
        data: { status: "CANCELLED" },
      });
      await appendOrderAudit(tx, {
        orderId: order.id,
        eventType: "ORDER_CANCELLED",
        actorType: "CUSTOMER",
        actorId: authUser.id,
        entityType: "ORDER",
        entityId: order.id,
        fromStatus: order.status,
        toStatus: "CANCELLED",
        amountPaise: order.totalPaise,
        eventKey: `order:${order.id}:cancelled:customer`,
        source: "CUSTOMER_ACCOUNT",
        metadata: reason ? { reason } : undefined,
      });

      return { orderId: order.id, alreadyCancelled: false };
    });

    await this.wallet.reconcileOrder(cancelledOrder.orderId).catch(() => undefined);
    return this.order(authUser, orderNumber);
  }

  async submitReview(
    authUser: VerifiedAuthUser,
    orderNumber: string,
    orderItemId: string,
    body: { rating?: unknown; title?: unknown; body?: unknown; media?: unknown },
  ) {
    const user = await this.customer(authUser);
    return this.reviews.submitAccountReview(user.id, orderNumber, orderItemId, body);
  }

  async createReturnRequest(
    authUser: VerifiedAuthUser,
    orderNumber: string,
    body: {
      orderItemId?: unknown;
      type?: unknown;
      reason?: unknown;
      quantity?: unknown;
      refundDestination?: unknown;
      requestedSize?: unknown;
      detail?: unknown;
    },
  ) {
    const user = await this.customer(authUser);
    const type = body.type === "RETURN" || body.type === "EXCHANGE" ? body.type : null;
    const reason = typeof body.reason === "string" ? body.reason.trim().toUpperCase() : "";
    const orderItemId = typeof body.orderItemId === "string" ? body.orderItemId.trim() : "";
    const quantity = Number(body.quantity ?? 1);
    const detail = typeof body.detail === "string" ? body.detail.trim().slice(0, 600) : null;

    if (!type || !orderItemId || !RETURN_REASONS.has(reason)) {
      throw new BadRequestException("Choose return or exchange and select a valid reason");
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      throw new BadRequestException("Invalid return quantity");
    }

    const refundDestination = type === "RETURN"
      ? body.refundDestination === "WALLET" || body.refundDestination === "ORIGINAL"
        ? body.refundDestination
        : null
      : null;
    if (type === "RETURN" && !refundDestination) throw new BadRequestException("Choose how you want the refund");
    if (refundDestination === "WALLET") await this.wallet.ensureWallet(authUser);

    return withSerializableRetry(this.prisma, async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WITH (UPDLOCK, HOLDLOCK, ROWLOCK) WHERE "orderNumber" = ${orderNumber} `;
      const order = await tx.order.findFirst({
        where: { orderNumber, userId: user.id },
        include: {
          items: { include: { returnRequests: true } },
          shipments: { orderBy: [{ deliveredAt: "desc" }, { createdAt: "desc" }] },
        },
      });
      if (!order) throw new NotFoundException("Order not found");
      if (order.status !== "DELIVERED") throw new ConflictException("Returns and exchanges are available after delivery");

      const deliveredAt = order.shipments.find((shipment) => shipment.deliveredAt)?.deliveredAt ?? order.updatedAt;
      const deadline = new Date(deliveredAt.getTime() + RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000);
      if (deadline.getTime() <= Date.now()) throw new ConflictException("The 7-day return and exchange window has closed");

      const item = order.items.find((entry) => entry.id === orderItemId);
      if (!item) throw new NotFoundException("Order item not found");

      const active = item.returnRequests.find((request) => ACTIVE_RETURN_STATUSES.includes(request.status));
      if (active) throw new ConflictException("A return or exchange request is already active for this item");

      const alreadyHandled = item.returnRequests
        .filter((request) => !["REJECTED", "CANCELLED"].includes(request.status))
        .reduce((sum, request) => sum + request.quantity, 0);
      const remaining = Math.max(0, item.quantity - alreadyHandled);
      if (quantity > remaining) throw new BadRequestException(`Only ${remaining} item(s) remain eligible for return or exchange`);

      let requestedSize: string | null = null;
      let requestedVariantId: string | null = null;
      if (type === "EXCHANGE") {
        requestedSize = typeof body.requestedSize === "string" ? body.requestedSize.trim().toUpperCase() : "";
        if (!requestedSize) throw new BadRequestException("Choose the replacement size");
        const replacement = await tx.productVariant.findFirst({
          where: { productId: item.productId, color: item.color, size: requestedSize, active: true },
          include: { inventory: true },
        });
        const available = replacement?.inventory
          ? Math.max(0, replacement.inventory.onHand - replacement.inventory.reserved - replacement.inventory.safetyStock)
          : 0;
        if (!replacement || available < quantity) throw new ConflictException("The selected replacement size is not currently available");
        requestedVariantId = replacement.id;
      }

      const refundPaise = type === "RETURN"
        ? Math.floor((item.totalPaise * quantity) / item.quantity)
        : 0;

      const created = await tx.returnRequest.create({
        data: {
          orderId: order.id,
          orderItemId: item.id,
          type,
          reason,
          quantity,
          refundDestination,
          requestedVariantId,
          requestedSize,
          refundPaise,
          detail: detail || null,
          status: "REQUESTED",
        },
        select: {
          id: true,
          type: true,
          reason: true,
          quantity: true,
          refundDestination: true,
          requestedSize: true,
          refundPaise: true,
          status: true,
          createdAt: true,
        },
      });

      await this.wallet.holdForReturn(tx, order.id, created.id);
      await appendOrderAudit(tx, {
        orderId: order.id,
        eventType: type === "RETURN" ? "RETURN_REQUESTED" : "EXCHANGE_REQUESTED",
        actorType: "CUSTOMER",
        actorId: authUser.id,
        entityType: "RETURN_REQUEST",
        entityId: created.id,
        toStatus: "REQUESTED",
        amountPaise: type === "RETURN" ? refundPaise : null,
        eventKey: `return:${created.id}:requested`,
        source: "CUSTOMER_ACCOUNT",
        metadata: {
          orderItemId: item.id,
          productName: item.productName,
          sku: item.sku,
          quantity,
          reason,
          refundDestination,
          requestedSize,
        },
      });
      return created;
    });
  }

  async cancelReturnRequest(authUser: VerifiedAuthUser, orderNumber: string, requestId: string) {
    const user = await this.customer(authUser);
    const updated = await withSerializableRetry(this.prisma, async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Order" WITH (UPDLOCK, HOLDLOCK, ROWLOCK) WHERE "orderNumber" = ${orderNumber} 
      `;
      if (!locked[0]) throw new NotFoundException("Order not found");

      const request = await tx.returnRequest.findFirst({
        where: {
          id: requestId,
          order: { orderNumber, userId: user.id },
        },
      });
      if (!request) throw new NotFoundException("Return request not found");
      if (request.status !== "REQUESTED") {
        throw new ConflictException("Only a newly requested return or exchange can be cancelled online");
      }

      const cancelled = await tx.returnRequest.update({
        where: { id: request.id },
        data: {
          status: "CANCELLED",
          processedAt: new Date(),
          completedAt: new Date(),
        },
      });
      await appendOrderAudit(tx, {
        orderId: request.orderId,
        eventType: request.type === "RETURN" ? "RETURN_CANCELLED" : "EXCHANGE_CANCELLED",
        actorType: "CUSTOMER",
        actorId: authUser.id,
        entityType: "RETURN_REQUEST",
        entityId: request.id,
        fromStatus: request.status,
        toStatus: "CANCELLED",
        eventKey: `return:${request.id}:cancelled`,
        source: "CUSTOMER_ACCOUNT",
      });
      return cancelled;
    });

    // Cancellation is already durable. Reward reconciliation is a follow-up
    // calculation and the normal worker can retry it if the database is busy.
    await this.wallet.reconcileOrder(updated.orderId).catch(() => undefined);
    return updated;
  }

  async ownsOrder(authUser: VerifiedAuthUser, orderNumber: string) {
    const user = await this.customer(authUser);
    const order = await this.prisma.order.findFirst({
      where: { orderNumber, userId: user.id },
      select: { id: true },
    });
    if (!order) throw new NotFoundException("Order not found");
    return true;
  }

  private async resolveOrderTracking(order: any, requestedAwb?: string) {
    const forwardShipment = order.shipments?.[0] ?? null;
    const returnShipments: Array<{ kind: "PICKUP" | "REPLACEMENT"; provider: string | null; awb: string | null; status: string }> = (order.items ?? [])
      .flatMap((item: any) => item.returnRequests ?? [])
      .flatMap((req: any) => [
        ...(req.pickupAwb ? [{ kind: "PICKUP" as const, provider: req.pickupProvider ?? "DELHIVERY", awb: req.pickupAwb, status: req.status }] : []),
        ...(req.replacementAwb ? [{ kind: "REPLACEMENT" as const, provider: req.replacementProvider ?? "DELHIVERY", awb: req.replacementAwb, status: req.status }] : []),
      ]);

    const cleanRequested = typeof requestedAwb === "string" ? requestedAwb.trim() : "";
    let selectedKind: "FORWARD" | "PICKUP" | "REPLACEMENT" = "FORWARD";
    let selectedProvider: string | null = forwardShipment?.provider ?? null;
    let selectedAwb: string | null = forwardShipment?.awb ?? null;
    let selectedStatus: string | null = forwardShipment?.status ?? null;

    if (cleanRequested) {
      if (forwardShipment?.awb === cleanRequested) {
        selectedKind = "FORWARD";
      } else {
        const match = returnShipments.find((entry) => entry.awb === cleanRequested);
        if (!match) throw new NotFoundException("Tracking reference not found for this order");
        selectedKind = match.kind;
        selectedProvider = match.provider;
        selectedAwb = match.awb;
        selectedStatus = match.status;
      }
    }

    const auditEvents = typeof (this.prisma as any)?.orderAuditEvent?.findMany === "function"
      ? await this.prisma.orderAuditEvent.findMany({
          where: { orderId: order.id },
          orderBy: { createdAt: "asc" },
          select: { eventType: true, toStatus: true, createdAt: true },
        })
      : [];

    const confirmedAt = findStageDate(auditEvents, "CONFIRMED", ["ORDER_CONFIRMED"])
      ?? (order.status !== "PENDING_PAYMENT" ? order.createdAt : null);
    const packedAt = findStageDate(auditEvents, "PACKED", ["ORDER_PACKED"]);
    const shippedAt = forwardShipment?.shippedAt ?? findStageDate(auditEvents, "SHIPPED", ["ORDER_SHIPPED"]);
    const deliveredAt = order.shipments?.find((entry: any) => entry.deliveredAt)?.deliveredAt
      ?? findStageDate(auditEvents, "DELIVERED", ["ORDER_DELIVERED"])
      ?? (order.status === "DELIVERED" ? order.updatedAt : null);
    const cancelledAt = findStageDate(auditEvents, "CANCELLED", ["ORDER_CANCELLED"])
      ?? (order.status === "CANCELLED" ? order.updatedAt : null);

    let liveAvailable = false;
    let message: string | null = null;
    let live: {
      status: string | null;
      statusType: string | null;
      statusDateTime: string | null;
      statusLocation: string | null;
      instructions: string | null;
      origin: string | null;
      destination: string | null;
      expectedDeliveryDate: string | null;
      pickedUpAt: string | null;
      scans: Array<{ status: string; statusType: string | null; dateTime: string | null; location: string | null; instructions: string | null }>;
    } | null = null;

    const isDelhivery = !selectedProvider || selectedProvider.toUpperCase() === "DELHIVERY";
    if (selectedAwb && isDelhivery && this.delhivery) {
      try {
        const tracked = await this.delhivery.track(selectedAwb);
        liveAvailable = Boolean(tracked.status || (tracked.scans && tracked.scans.length > 0));
        live = {
          status: tracked.status ?? null,
          statusType: (tracked as any).statusType ?? null,
          statusDateTime: tracked.statusDateTime ?? null,
          statusLocation: tracked.statusLocation ?? null,
          instructions: tracked.instructions ?? null,
          origin: (tracked as any).origin ?? null,
          destination: (tracked as any).destination ?? null,
          expectedDeliveryDate: (tracked as any).expectedDeliveryDate ?? null,
          pickedUpAt: (tracked as any).pickedUpAt ?? null,
          scans: Array.isArray((tracked as any).scans) ? (tracked as any).scans : [],
        };
        if (!liveAvailable) {
          message = "Your shipment has been registered with Delhivery. Live courier scan updates will appear here once picked up.";
        } else {
          const headline = tracked.status ? tracked.status.trim() : null;
          const place = tracked.statusLocation ? tracked.statusLocation.trim() : null;
          const detail = tracked.instructions ? tracked.instructions.trim() : null;
          message = detail || (headline ? (place ? `${headline} — ${place}` : headline) : null);
        }
      } catch {
        message = "Live courier scan updates are temporarily unavailable. Showing your latest HIDI order timeline.";
      }
    } else if (!selectedAwb) {
      message = order.status === "CANCELLED"
        ? "This order was cancelled before dispatch."
        : "Your AWB tracking number will appear here as soon as your parcel is dispatched.";
    } else {
      message = `Showing latest HIDI shipment updates for ${selectedProvider ?? "courier"}.`;
    }

    const address = decodeJson(order.shippingAddress) as Record<string, unknown> | null;
    const city = typeof address?.city === "string" ? address.city : null;
    const state = typeof address?.state === "string" ? address.state : null;

    return {
      orderNumber: order.orderNumber,
      orderStatus: order.status,
      shipmentKind: selectedKind,
      provider: selectedProvider ?? (selectedAwb ? "DELHIVERY" : null),
      awb: selectedAwb,
      shipmentStatus: selectedStatus,
      liveAvailable,
      message,
      destinationSummary: [city, state].filter(Boolean).join(", ") || null,
      milestones: {
        placedAt: order.createdAt,
        confirmedAt,
        packedAt,
        shippedAt,
        deliveredAt,
        cancelledAt,
      },
      live,
    };
  }

  async trackOrder(authUser: VerifiedAuthUser, orderNumber: string, awb?: string) {
    const user = await this.customer(authUser);
    const order = await this.prisma.order.findFirst({
      where: { orderNumber, userId: user.id },
      include: ORDER_DETAIL_INCLUDE,
    });
    if (!order) throw new NotFoundException("Order not found");
    return this.resolveOrderTracking(order, awb);
  }

  async trackGuestOrder(input: { orderNumber?: unknown; contact?: unknown; awb?: unknown }) {
    const orderNumber = typeof input?.orderNumber === "string" ? input.orderNumber.trim() : "";
    const contact = typeof input?.contact === "string" ? input.contact.trim() : "";
    const awb = typeof input?.awb === "string" ? input.awb.trim() : undefined;
    if (!orderNumber || orderNumber.length > 64) throw new BadRequestException("Enter a valid order number");
    if (!contact || contact.length > 254) throw new BadRequestException("Enter the email address or mobile number used for this order");

    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: ORDER_DETAIL_INCLUDE,
    });
    if (!order) throw new NotFoundException("We couldn’t find an order matching those details");

    const normalizedEmail = contact.toLowerCase();
    const emailMatches = Boolean(order.customerEmail && order.customerEmail.trim().toLowerCase() === normalizedEmail);
    const inputDigits = contact.replace(/\D/g, "").slice(-10);
    const orderDigits = order.customerPhone.replace(/\D/g, "").slice(-10);
    const phoneMatches = Boolean(inputDigits.length === 10 && inputDigits === orderDigits);

    if (!emailMatches && !phoneMatches) {
      throw new NotFoundException("We couldn’t find an order matching those details");
    }

    const tracking = await this.resolveOrderTracking(order, awb);
    return {
      ...tracking,
      items: (order.items ?? []).map((item: any) => ({
        productName: item.productName,
        color: item.color,
        size: item.size,
        quantity: item.quantity,
      })),
    };
  }
}

