import { Injectable, Logger, Optional, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { NOTIFIABLE_STATES, recipient, type NotificationChannel } from "./order-message.js";
import { OrderNotificationStore, type NotificationJob } from "./order-notification.store.js";
import { OrderNotificationSender, type PreparedNotification } from "./order-notification.sender.js";
import { OrderTrackingNotificationService, trackingNotificationConfig } from "./order-tracking-notification.service.js";
export function notificationConfig() {
  const enabled = process.env.ORDER_NOTIFICATIONS_ENABLED === "true";
  const value = process.env.ORDER_NOTIFICATIONS_START_AT || "";
  const startAt = new Date(value);
  const valid = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value) && Number.isFinite(startAt.getTime());
  const smsValue = process.env.ORDER_SMS_START_AT || "";
  const smsStartAt = new Date(smsValue);
  const smsValid = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(smsValue)
    && Number.isFinite(smsStartAt.getTime());
  const channels: NotificationChannel[] = [];
  if (process.env.ORDER_EMAIL_ENABLED !== "false") channels.push("EMAIL");
  if (process.env.ORDER_WHATSAPP_ENABLED === "true") channels.push("WHATSAPP");
  if (process.env.ORDER_SMS_ENABLED === "true" && smsValid) channels.push("SMS");
  return { enabled: enabled && valid && channels.length > 0, startAt: valid ? startAt : null,
    smsStartAt: smsValid ? smsStartAt : null, channels };
}
@Injectable()
export class OrderNotificationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrderNotificationService.name);
  private running = false;
  private stopped = false;
  private timer?: ReturnType<typeof setInterval>;
  constructor(
    private readonly store: OrderNotificationStore,
    private readonly sender: OrderNotificationSender,
    @Optional() private readonly tracking?: OrderTrackingNotificationService,
  ) {}
  onModuleInit() {
    if (!notificationConfig().enabled && !trackingNotificationConfig().enabled) return;
    this.timer = setInterval(() => void this.runOnce().catch(() => {
      this.logger.warn("Order notification worker paused after a database error; payment processing is unaffected");
    }), 10000);
    this.timer.unref();
  }
  onModuleDestroy() { this.stopped = true; if (this.timer) clearInterval(this.timer); }
  async runOnce() {
    const config = notificationConfig();
    const trackingEnabled = trackingNotificationConfig().enabled;
    if ((!config.enabled || !config.startAt) && !trackingEnabled) return { skipped: true };
    if (this.running || this.stopped) return { skipped: true };
    this.running = true;
    let processed = 0;
    try {
      if (config.enabled && config.startAt) {
        for (const channel of config.channels) {
          const cutoff = channel === "SMS" && config.smsStartAt && config.smsStartAt > config.startAt
            ? config.smsStartAt : config.startAt;
          await this.store.enqueue(channel, cutoff);
        }
        await this.store.recover();
        for (let i = 0; i < 5 && !this.stopped; i++) {
          const job = await this.store.claim(randomUUID());
          if (!job) break;
          // A paused channel must not submit even if its old queue has pending rows.
          if (!config.channels.includes(job.channel)) {
            await this.store.finish(job, "WAITING_CONFIG", "CHANNEL_DISABLED", null, 300); continue;
          }
          await this.process(job); processed++;
        }
      }
      if (trackingEnabled && this.tracking && !this.stopped) {
        const trackingResult = await this.tracking.runOnce();
        processed += trackingResult.processed ?? 0;
      }
      return config.enabled && config.startAt ? { processed } : { skipped: true, trackingProcessed: processed };
    } finally { this.running = false; }
  }
  private async process(job: NotificationJob) {
    if (job.channel === "SMS" && process.env.ORDER_SMS_PROVIDER_VERIFIED !== "true") {
      await this.store.finish(job, "WAITING_CONFIG", "SMS_PROVIDER_NOT_VERIFIED", null, 300); return;
    }
    const order = await this.store.order(job.orderId);
    if (!order || !NOTIFIABLE_STATES.includes(order.status) || order.currency !== "INR") {
      await this.store.finish(job, "SKIPPED", "ORDER_NO_LONGER_ELIGIBLE"); return;
    }
    if (job.channel === "WHATSAPP" && !order.whatsappOptIn) {
      await this.store.finish(job, "SKIPPED", "WHATSAPP_CONSENT_NOT_PRESENT"); return;
    }
    if (!job.payload && !recipient(order, job.channel)) {
      await this.store.finish(job, "SKIPPED", "RECIPIENT_MISSING_OR_INVALID"); return;
    }
    if (job.firstAttemptAt && Date.now() - job.firstAttemptAt.getTime() >= 23 * 3600000) {
      // Never submit again once provider deduplication protection may have expired.
      await this.store.finish(job, "UNKNOWN", "IDEMPOTENCY_WINDOW_EXPIRED"); return;
    }
    if (job.attempts >= 6) { await this.store.finish(job, "FAILED", "RETRY_LIMIT_REACHED"); return; }
    let prepared: PreparedNotification | null;
    try {
      prepared = job.payload ? JSON.parse(job.payload) : this.sender.prepare(order, job.channel);
    } catch { await this.store.finish(job, "FAILED", "PAYLOAD_INVALID"); return; }
    if (!prepared || !this.sender.configured(prepared.provider)) {
      await this.store.finish(job, "WAITING_CONFIG", "PROVIDER_NOT_CONFIGURED", null, 300); return;
    }
    if (job.channel === "WHATSAPP") {
      const to = (prepared.body.payload as any)?.template?.to_and_components?.[0]?.to;
      if (!Array.isArray(to) || to.length !== 1 || to[0] !== recipient(order, "WHATSAPP")) {
        await this.store.finish(job, "SKIPPED", "WHATSAPP_RECIPIENT_CHANGED"); return;
      }
    }
    if (job.channel === "SMS") {
      const recipients = prepared.body.recipients as Array<{ mobiles?: string }> | undefined;
      if (prepared.provider !== "MSG91_SMS" || !Array.isArray(recipients) || recipients.length !== 1
        || recipients[0]?.mobiles !== recipient(order, "SMS")) {
        await this.store.finish(job, "SKIPPED", "SMS_RECIPIENT_CHANGED"); return;
      }
    }
    const payload = job.payload || JSON.stringify(prepared);
    if (!await this.store.beginSend(job, prepared.provider, payload)) return;
    const result = await this.sender.send(job.id, prepared);
    const delay = Math.min(3600, 60 * 2 ** job.attempts);
    await this.store.finish(job, result.status, result.error, result.messageId ?? null, result.status === "RETRY" ? delay : 0);
  }
  async status() {
    const config = notificationConfig();
    const schemaReady = await this.store.schemaReady();
    return { enabled: config.enabled, schemaReady, startAt: config.startAt?.toISOString() ?? null,
      smsStartAt: config.smsStartAt?.toISOString() ?? null, channels: config.channels,
      providerCredentials: { email: this.sender.configured("RESEND"), whatsapp: this.sender.configured("MSG91"), sms: this.sender.configured("MSG91_SMS") },
      counts: schemaReady ? await this.store.summary() : [],
      tracking: this.tracking ? this.tracking.status() : null };
  }
}
