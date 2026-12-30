import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { RETENTION_CONSENT_VERSION } from "../retention/retention-policy.js";
import { decodeJson, encodeJson } from "../prisma/json.js";
import { NOTIFIABLE_STATES, type NotificationChannel } from "./order-message.js";
import type { PreparedNotification, SendResult } from "./order-notification.sender.js";
import {
  trackingMessage,
  trackingRecipient,
  type TrackingOrder,
  type TrackingStage,
} from "./order-tracking-message.js";

const DEFAULT_TRACKING_START_AT_ISO = "2026-12-30T00:00:00Z";
const MAX_ATTEMPTS = 5;
const IDEMPOTENCY_WINDOW_MS = 23 * 3600 * 1000;
const CRASH_STALE_MS = 2 * 60 * 1000;

export type TrackingCandidate = {
  orderId: string;
  stage: TrackingStage;
  location?: string | null;
};

function parseUtcIso(raw: string | undefined): { present: boolean; valid: boolean; date: Date | null } {
  const value = (raw || "").trim();
  if (!value) return { present: false, valid: true, date: null };
  const date = new Date(value);
  const valid =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)
    && Number.isFinite(date.getTime());
  return { present: true, valid, date: valid ? date : null };
}

function stageSmsEnv(stage: TrackingStage): string {
  switch (stage) {
    case "COD_CONFIRMED":
      return (process.env.MSG91_COD_ORDER_SMS_TEMPLATE_ID || "").trim();
    case "ORDER_PACKED":
      return (process.env.MSG91_TRACKING_PACKED_SMS_TEMPLATE_ID || process.env.MSG91_ORDER_PACKED_SMS_TEMPLATE_ID || "").trim();
    case "ORDER_SHIPPED":
      return (process.env.MSG91_TRACKING_SHIPPED_SMS_TEMPLATE_ID || process.env.MSG91_ORDER_SHIPPED_SMS_TEMPLATE_ID || "").trim();
    case "OUT_FOR_DELIVERY":
      return (process.env.MSG91_TRACKING_OUT_FOR_DELIVERY_SMS_TEMPLATE_ID || process.env.MSG91_ORDER_OUT_FOR_DELIVERY_SMS_TEMPLATE_ID || "").trim();
    case "ORDER_DELIVERED":
      return (process.env.MSG91_TRACKING_DELIVERED_SMS_TEMPLATE_ID || process.env.MSG91_ORDER_DELIVERED_SMS_TEMPLATE_ID || "").trim();
  }
}

function stageWhatsappEnv(stage: TrackingStage): string {
  switch (stage) {
    case "COD_CONFIRMED":
      return (process.env.MSG91_COD_ORDER_TEMPLATE_NAME || "").trim();
    case "ORDER_PACKED":
      return (process.env.MSG91_TRACKING_PACKED_TEMPLATE_NAME || process.env.MSG91_ORDER_PACKED_TEMPLATE_NAME || "").trim();
    case "ORDER_SHIPPED":
      return (process.env.MSG91_TRACKING_SHIPPED_TEMPLATE_NAME || process.env.MSG91_ORDER_SHIPPED_TEMPLATE_NAME || "").trim();
    case "OUT_FOR_DELIVERY":
      return (process.env.MSG91_TRACKING_OUT_FOR_DELIVERY_TEMPLATE_NAME || process.env.MSG91_ORDER_OUT_FOR_DELIVERY_TEMPLATE_NAME || "").trim();
    case "ORDER_DELIVERED":
      return (process.env.MSG91_TRACKING_DELIVERED_TEMPLATE_NAME || process.env.MSG91_ORDER_DELIVERED_TEMPLATE_NAME || "").trim();
  }
}

function emailFromAddress(): string {
  return (process.env.ORDER_FROM_EMAIL || process.env.REVIEW_FROM_EMAIL || "").trim();
}

export function trackingNotificationConfig() {
  const masterEnabled = process.env.ORDER_NOTIFICATIONS_ENABLED === "true";
  const trackingEnabled = process.env.ORDER_TRACKING_NOTIFICATIONS_ENABLED !== "false";
  const masterStart = parseUtcIso(process.env.ORDER_NOTIFICATIONS_START_AT);
  const trackingStart = parseUtcIso(process.env.ORDER_TRACKING_START_AT);

  const effectiveStart = (() => {
    if (trackingStart.present && !trackingStart.valid) return null;
    if (masterStart.present && !masterStart.valid) return null;
    const base = trackingStart.date ?? new Date(DEFAULT_TRACKING_START_AT_ISO);
    if (masterStart.date && masterStart.date > base) return masterStart.date;
    return base;
  })();

  const channels: NotificationChannel[] = [];
  if (process.env.ORDER_TRACKING_EMAIL_ENABLED !== "false") channels.push("EMAIL");
  if (process.env.ORDER_WHATSAPP_ENABLED === "true") channels.push("WHATSAPP");
  if (process.env.ORDER_SMS_ENABLED === "true" && process.env.ORDER_SMS_PROVIDER_VERIFIED === "true") {
    channels.push("SMS");
  }

  return {
    enabled: masterEnabled && trackingEnabled && effectiveStart !== null && channels.length > 0,
    startAt: effectiveStart,
    channels,
  };
}

function isStageEligibleForOrder(stage: TrackingStage, order: TrackingOrder): boolean {
  if (!order || order.currency !== "INR" || !NOTIFIABLE_STATES.includes(order.status)) {
    return false;
  }
  switch (stage) {
    case "COD_CONFIRMED":
      return (
        order.paymentProvider === "COD"
        && order.paymentStatus === "CREATED"
        && ["CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"].includes(order.status)
      );
    case "ORDER_PACKED":
      return ["PACKED", "SHIPPED", "DELIVERED"].includes(order.status);
    case "ORDER_SHIPPED":
      return ["SHIPPED", "DELIVERED"].includes(order.status);
    case "OUT_FOR_DELIVERY":
      return order.status === "SHIPPED";
    case "ORDER_DELIVERED":
      return order.status === "DELIVERED";
  }
}

@Injectable()
export class OrderTrackingNotificationService {
  private readonly logger = new Logger(OrderTrackingNotificationService.name);
  private running = false;

  constructor(private readonly prisma: PrismaService) {}

  senderConfigured(provider: "RESEND" | "MSG91" | "MSG91_SMS", stage?: TrackingStage): boolean {
    if (provider === "RESEND") {
      const from = emailFromAddress();
      return Boolean(process.env.RESEND_API_KEY?.trim() && from && !/[\r\n]/.test(from));
    }
    if (provider === "MSG91_SMS") {
      const authkey = (process.env.MSG91_SMS_AUTHKEY || process.env.MSG91_AUTHKEY || "").trim();
      const verified = process.env.ORDER_SMS_PROVIDER_VERIFIED === "true";
      if (!authkey || !verified) return false;
      if (!stage) {
        return (["COD_CONFIRMED", "ORDER_PACKED", "ORDER_SHIPPED", "OUT_FOR_DELIVERY", "ORDER_DELIVERED"] as TrackingStage[])
          .some((s) => /^[a-f0-9]{24}$/i.test(stageSmsEnv(s)));
      }
      return /^[a-f0-9]{24}$/i.test(stageSmsEnv(stage));
    }
    const authkey = (process.env.MSG91_WHATSAPP_AUTHKEY || process.env.MSG91_AUTHKEY || "").trim();
    const sender = (process.env.MSG91_WHATSAPP_INTEGRATED_NUMBER || "").trim();
    const namespace = (process.env.MSG91_TRACKING_TEMPLATE_NAMESPACE || process.env.MSG91_ORDER_TEMPLATE_NAMESPACE || "").trim();
    if (!authkey || !sender || !namespace) return false;
    if (!stage) {
      return (["COD_CONFIRMED", "ORDER_PACKED", "ORDER_SHIPPED", "OUT_FOR_DELIVERY", "ORDER_DELIVERED"] as TrackingStage[])
        .some((s) => Boolean(stageWhatsappEnv(s)));
    }
    return Boolean(stageWhatsappEnv(stage));
  }

  prepare(order: TrackingOrder, stage: TrackingStage, channel: NotificationChannel): PreparedNotification | null {
    const to = trackingRecipient(order, channel);
    if (!to) return null;
    const message = trackingMessage(order, stage);

    if (channel === "EMAIL") {
      if (!this.senderConfigured("RESEND", stage)) return null;
      return {
        provider: "RESEND",
        body: {
          from: emailFromAddress(),
          to: [to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        },
      };
    }

    if (channel === "SMS") {
      if (!this.senderConfigured("MSG91_SMS", stage)) return null;
      return {
        provider: "MSG91_SMS",
        body: {
          template_id: stageSmsEnv(stage),
          short_url: "0",
          recipients: [{ mobiles: to, ...message.smsVariables }],
        },
      };
    }

    if (!this.senderConfigured("MSG91", stage)) return null;
    const namespace = (process.env.MSG91_TRACKING_TEMPLATE_NAMESPACE || process.env.MSG91_ORDER_TEMPLATE_NAMESPACE || "").trim();
    const sender = (process.env.MSG91_WHATSAPP_INTEGRATED_NUMBER || "").trim();
    const components: Record<string, { type: "text"; value: string }> = {};
    message.whatsappVariables.forEach((value, idx) => {
      components[`body_${idx + 1}`] = { type: "text", value };
    });
    return {
      provider: "MSG91",
      body: {
        integrated_number: sender,
        content_type: "template",
        payload: {
          messaging_product: "whatsapp",
          type: "template",
          template: {
            name: stageWhatsappEnv(stage),
            language: { code: process.env.MSG91_ORDER_TEMPLATE_LANGUAGE || "en", policy: "deterministic" },
            namespace,
            to_and_components: [{ to: [to], components }],
          },
        },
      },
    };
  }

  async sendPrepared(orderId: string, stage: TrackingStage, prepared: PreparedNotification): Promise<SendResult> {
    const email = prepared.provider === "RESEND";
    const sms = prepared.provider === "MSG91_SMS";
    const authkey = sms
      ? (process.env.MSG91_SMS_AUTHKEY || process.env.MSG91_AUTHKEY || "").trim()
      : (process.env.MSG91_WHATSAPP_AUTHKEY || process.env.MSG91_AUTHKEY || "").trim();
    const url = email
      ? "https://api.resend.com/emails"
      : sms
        ? "https://control.msg91.com/api/v5/flow"
        : "https://control.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/";

    try {
      const response = await fetch(url, {
        method: "POST",
        signal: AbortSignal.timeout(15000),
        redirect: "error",
        headers: email
          ? {
              Authorization: `Bearer ${process.env.RESEND_API_KEY?.trim() || ""}`,
              "Content-Type": "application/json",
              "Idempotency-Key": `hidi-tracking-${stage.toLowerCase().replace(/_/g, "-")}/${orderId}`,
            }
          : { authkey, "Content-Type": "application/json" },
        body: JSON.stringify(prepared.body),
      });

      const body = (await response.json().catch(() => null)) as any;
      if (response.ok) {
        const messageId = email ? body?.id : body?.request_id || body?.message;
        const accepted =
          email || ((body?.status === "success" || body?.type === "success") && body?.hasError !== true);
        if (!email && (body?.type === "error" || body?.status === "error")) {
          return { status: "FAILED", error: "PROVIDER_REJECTED" };
        }
        if (accepted && typeof messageId === "string" && messageId.length > 0 && messageId.length <= 191) {
          return { status: "SENT", error: null, messageId };
        }
        return { status: email ? "RETRY" : "UNKNOWN", error: "PROVIDER_ACK_UNCLEAR" };
      }

      if (response.status === 429) return { status: "RETRY", error: "PROVIDER_RATE_LIMIT" };
      if (email && response.status === 409 && body?.name === "concurrent_idempotent_requests") {
        return { status: "RETRY", error: "PROVIDER_REQUEST_IN_PROGRESS" };
      }
      if (response.status >= 500 || response.status === 408) {
        return { status: email ? "RETRY" : "UNKNOWN", error: `PROVIDER_HTTP_${response.status}` };
      }
      return { status: "FAILED", error: `PROVIDER_HTTP_${response.status}` };
    } catch {
      return { status: email ? "RETRY" : "UNKNOWN", error: "PROVIDER_NETWORK_UNCLEAR" };
    }
  }

  async discoverCandidates(channel: NotificationChannel, startAt: Date): Promise<TrackingCandidate[]> {
    const rows = await this.prisma.$queryRaw<Array<{ orderId: string; stage: string; location: string | null }>>`
      SELECT TOP (20)
        x.[orderId],
        x.[stage],
        x.[location]
      FROM (
        SELECT
          o.[id] AS [orderId],
          CASE
            WHEN a.[eventType] = 'ORDER_CONFIRMED' THEN 'COD_CONFIRMED'
            WHEN a.[eventType] = 'ORDER_PACKED' THEN 'ORDER_PACKED'
            WHEN a.[eventType] = 'ORDER_SHIPPED' THEN 'ORDER_SHIPPED'
            WHEN a.[eventType] = 'ORDER_OUT_FOR_DELIVERY' THEN 'OUT_FOR_DELIVERY'
            ELSE 'ORDER_DELIVERED'
          END AS [stage],
          NULL AS [location],
          a.[createdAt] AS [eventAt]
        FROM [dbo].[OrderAuditEvent] a
        JOIN [dbo].[Order] o ON o.[id] = a.[orderId]
        WHERE a.[createdAt] >= ${startAt}
          AND o.[currency] = 'INR'
          AND o.[status] IN ('CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED')
          AND (
            (a.[eventType] = 'ORDER_CONFIRMED' AND a.[toStatus] = 'CONFIRMED'
              AND EXISTS (SELECT 1 FROM [dbo].[Payment] p WHERE p.[orderId] = o.[id] AND p.[provider] = 'COD' AND p.[status] = 'CREATED'))
            OR (a.[eventType] = 'ORDER_PACKED' AND o.[status] IN ('PACKED', 'SHIPPED', 'DELIVERED'))
            OR (a.[eventType] = 'ORDER_SHIPPED' AND o.[status] IN ('SHIPPED', 'DELIVERED'))
            OR (a.[eventType] = 'ORDER_OUT_FOR_DELIVERY' AND o.[status] = 'SHIPPED')
            OR (a.[eventType] = 'ORDER_DELIVERED' AND o.[status] = 'DELIVERED')
          )
      ) x
      WHERE NOT EXISTS (
        SELECT 1 FROM [dbo].[OrderAuditEvent] done
        WHERE done.[orderId] = x.[orderId]
          AND done.[eventKey] IN (
            CONCAT('notify:', x.[orderId], ':', x.[stage], ':', ${channel}, ':sent'),
            CONCAT('notify:', x.[orderId], ':', x.[stage], ':', ${channel}, ':final')
          )
      )
      GROUP BY x.[orderId], x.[stage], x.[location]
      ORDER BY MIN(x.[eventAt]), x.[orderId]`;

    return rows.map((row) => ({
      orderId: row.orderId,
      stage: row.stage as TrackingStage,
      location: row.location,
    }));
  }

  async loadOrder(orderId: string, location?: string | null): Promise<TrackingOrder | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          orderBy: { id: "asc" },
          select: { id: true, productName: true, size: true, color: true, quantity: true, totalPaise: true },
        },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { provider: true, status: true },
        },
        shipments: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { provider: true, awb: true, trackingUrl: true, shippedAt: true, deliveredAt: true },
        },
        user: {
          select: {
            retentionProfile: {
              select: { whatsappOptIn: true, verifiedPhone: true, phoneVerifiedAt: true, consentVersion: true },
            },
          },
        },
      },
    });
    if (!order) return null;
    const shipment = order.shipments?.[0] ?? null;
    const payment = order.payments?.[0] ?? null;
    const consent = order.user?.retentionProfile;
    const customerDigits = String(order.customerPhone ?? "").replace(/\D/g, "").slice(-10);
    const verifiedDigits = String(consent?.verifiedPhone ?? "").replace(/\D/g, "").slice(-10);
    const whatsappOptIn = Boolean(
      consent?.whatsappOptIn
      && consent.phoneVerifiedAt
      && consent.consentVersion === RETENTION_CONSENT_VERSION
      && customerDigits.length === 10
      && verifiedDigits === customerDigits,
    );

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      currency: order.currency,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      shippingAddress: order.shippingAddress,
      subtotalPaise: order.subtotalPaise,
      discountPaise: order.discountPaise,
      shippingPaise: order.shippingPaise,
      taxPaise: order.taxPaise,
      totalPaise: order.totalPaise,
      walletAppliedPaise: order.walletAppliedPaise,
      items: order.items,
      paymentProvider: payment?.provider ?? null,
      paymentStatus: payment?.status ?? null,
      shipmentProvider: shipment?.provider ?? null,
      awb: shipment?.awb ?? null,
      trackingUrl: shipment?.trackingUrl ?? null,
      location: location ?? null,
      shippedAt: shipment?.shippedAt ?? null,
      deliveredAt: shipment?.deliveredAt ?? null,
      whatsappOptIn,
    };
  }

  private async recordAudit(
    orderId: string,
    eventType: string,
    eventKey: string,
    metadata: Record<string, unknown>,
  ): Promise<boolean> {
    try {
      await this.prisma.orderAuditEvent.create({
        data: {
          orderId,
          eventType,
          actorType: "SYSTEM",
          actorId: "TRACKING_NOTIFIER",
          entityType: "NOTIFICATION",
          entityId: orderId,
          eventKey,
          source: "ORDER_TRACKING_NOTIFICATIONS",
          metadata: encodeJson(metadata),
        },
      });
      return true;
    } catch (error: any) {
      if (String(error?.code ?? "") === "P2002") return false;
      throw error;
    }
  }

  async processCandidate(candidate: TrackingCandidate, channel: NotificationChannel, now = new Date()) {
    const { orderId, stage } = candidate;
    const prefix = `notify:${orderId}:${stage}:${channel}`;
    const providerNeeded = channel === "EMAIL" ? "RESEND" : channel === "SMS" ? "MSG91_SMS" : "MSG91";
    if (!this.senderConfigured(providerNeeded, stage)) {
      return { status: "WAITING_CONFIG" as const };
    }

    const history = await this.prisma.orderAuditEvent.findMany({
      where: { orderId, eventKey: { startsWith: `${prefix}:` } },
      orderBy: { createdAt: "asc" },
      select: { eventKey: true, metadata: true, createdAt: true },
    });

    if (history.some((row) => row.eventKey === `${prefix}:sent` || row.eventKey === `${prefix}:final`)) {
      return { status: "ALREADY_FINAL" as const };
    }

    const attempts = history.filter((row) => row.eventKey?.startsWith(`${prefix}:attempt:`));
    const retries = history.filter((row) => row.eventKey?.startsWith(`${prefix}:retry:`));

    if (attempts.length > retries.length) {
      const lastAttempt = attempts[attempts.length - 1];
      const elapsed = now.getTime() - new Date(lastAttempt.createdAt).getTime();
      if (channel !== "EMAIL") {
        await this.recordAudit(orderId, "TRACKING_NOTIFICATION_FINAL", `${prefix}:final`, {
          stage,
          channel,
          status: "UNKNOWN",
          error: "WORKER_CRASH_OR_IN_FLIGHT",
        });
        return { status: "UNKNOWN" as const };
      }
      if (elapsed < CRASH_STALE_MS) {
        return { status: "IN_FLIGHT" as const };
      }
    }

    if (retries.length > 0) {
      const lastRetryMeta = decodeJson(retries[retries.length - 1].metadata) as { dueAt?: string } | null;
      const dueMs = lastRetryMeta?.dueAt ? Date.parse(lastRetryMeta.dueAt) : 0;
      if (Number.isFinite(dueMs) && dueMs > now.getTime()) {
        return { status: "NOT_DUE" as const };
      }
    }

    if (attempts.length >= MAX_ATTEMPTS) {
      await this.recordAudit(orderId, "TRACKING_NOTIFICATION_FINAL", `${prefix}:final`, {
        stage,
        channel,
        status: "FAILED",
        error: "RETRY_LIMIT_REACHED",
      });
      return { status: "FAILED" as const };
    }

    if (attempts.length > 0 && now.getTime() - new Date(attempts[0].createdAt).getTime() >= IDEMPOTENCY_WINDOW_MS) {
      await this.recordAudit(orderId, "TRACKING_NOTIFICATION_FINAL", `${prefix}:final`, {
        stage,
        channel,
        status: "UNKNOWN",
        error: "IDEMPOTENCY_WINDOW_EXPIRED",
      });
      return { status: "UNKNOWN" as const };
    }

    const order = await this.loadOrder(orderId, candidate.location);
    if (!order || !isStageEligibleForOrder(stage, order)) {
      await this.recordAudit(orderId, "TRACKING_NOTIFICATION_FINAL", `${prefix}:final`, {
        stage,
        channel,
        status: "SKIPPED",
        error: "ORDER_NO_LONGER_ELIGIBLE",
      });
      return { status: "SKIPPED" as const };
    }

    if (channel === "WHATSAPP" && !order.whatsappOptIn) {
      await this.recordAudit(orderId, "TRACKING_NOTIFICATION_FINAL", `${prefix}:final`, {
        stage,
        channel,
        status: "SKIPPED",
        error: "WHATSAPP_CONSENT_NOT_PRESENT",
      });
      return { status: "SKIPPED" as const };
    }

    if (!trackingRecipient(order, channel)) {
      await this.recordAudit(orderId, "TRACKING_NOTIFICATION_FINAL", `${prefix}:final`, {
        stage,
        channel,
        status: "SKIPPED",
        error: "RECIPIENT_MISSING_OR_INVALID",
      });
      return { status: "SKIPPED" as const };
    }

    const prepared = this.prepare(order, stage, channel);
    if (!prepared) {
      return { status: "WAITING_CONFIG" as const };
    }

    const nextAttempt = attempts.length + 1;
    const claimed = await this.recordAudit(orderId, "TRACKING_NOTIFICATION_CLAIM", `${prefix}:attempt:${nextAttempt}`, {
      stage,
      channel,
      attempt: nextAttempt,
      provider: prepared.provider,
    });
    if (!claimed) {
      return { status: "CONTENTION" as const };
    }

    const result = await this.sendPrepared(orderId, stage, prepared);
    if (result.status === "SENT") {
      await this.recordAudit(orderId, "TRACKING_NOTIFICATION_SENT", `${prefix}:sent`, {
        stage,
        channel,
        provider: prepared.provider,
        messageId: result.messageId ?? null,
      });
      return { status: "SENT" as const };
    }

    if (result.status === "RETRY" && channel === "EMAIL" && nextAttempt < MAX_ATTEMPTS) {
      const delaySec = Math.min(3600, 60 * 2 ** (nextAttempt - 1));
      const dueAt = new Date(now.getTime() + delaySec * 1000).toISOString();
      await this.recordAudit(orderId, "TRACKING_NOTIFICATION_RETRY", `${prefix}:retry:${nextAttempt}`, {
        stage,
        channel,
        provider: prepared.provider,
        attempt: nextAttempt,
        error: result.error,
        dueAt,
      });
      return { status: "RETRY" as const };
    }

    await this.recordAudit(orderId, "TRACKING_NOTIFICATION_FINAL", `${prefix}:final`, {
      stage,
      channel,
      provider: prepared.provider,
      status: result.status,
      error: result.error ?? "DELIVERY_UNCERTAIN",
    });
    return { status: result.status };
  }

  async runOnce() {
    const config = trackingNotificationConfig();
    if (!config.enabled || !config.startAt || this.running) {
      return { skipped: true, processed: 0 };
    }
    this.running = true;
    let processed = 0;
    try {
      for (const channel of config.channels) {
        const candidates = await this.discoverCandidates(channel, config.startAt);
        for (const candidate of candidates.slice(0, 10)) {
          await this.processCandidate(candidate, channel);
          processed++;
        }
      }
      return { skipped: false, processed };
    } catch (error) {
      this.logger.warn(`Tracking notification worker error: ${error instanceof Error ? error.message : "unknown"}`);
      return { skipped: false, processed };
    } finally {
      this.running = false;
    }
  }

  status() {
    const config = trackingNotificationConfig();
    return {
      enabled: config.enabled,
      startAt: config.startAt?.toISOString() ?? null,
      channels: config.channels,
      providerCredentials: {
        email: this.senderConfigured("RESEND"),
        whatsapp: this.senderConfigured("MSG91"),
        sms: this.senderConfigured("MSG91_SMS"),
      },
      stagesConfigured: {
        email: this.senderConfigured("RESEND"),
        sms: (["COD_CONFIRMED", "ORDER_PACKED", "ORDER_SHIPPED", "OUT_FOR_DELIVERY", "ORDER_DELIVERED"] as TrackingStage[])
          .filter((stage) => this.senderConfigured("MSG91_SMS", stage)),
        whatsapp: (["COD_CONFIRMED", "ORDER_PACKED", "ORDER_SHIPPED", "OUT_FOR_DELIVERY", "ORDER_DELIVERED"] as TrackingStage[])
          .filter((stage) => this.senderConfigured("MSG91", stage)),
      },
    };
  }
}
