import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { isCartReminderQuietTime, reminderRecipient, type CartReminderChannel } from "./cart-reminder-message.js";
import { CartReminderSender, type PreparedCartReminder } from "./cart-reminder.sender.js";
import { CartReminderStore, type CartReminderJob } from "./cart-reminder.store.js";

function boundedInt(raw: string | undefined, fallback: number, min: number, max: number) {
  const parsed = Number.parseInt((raw || "").trim(), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

export function cartReminderConfig() {
  const enabled = process.env.CART_REMINDER_ENABLED === "true";
  const channels: CartReminderChannel[] = [];
  if (process.env.CART_REMINDER_EMAIL_ENABLED !== "false") channels.push("EMAIL");
  if (process.env.CART_REMINDER_SMS_ENABLED === "true" && process.env.CART_REMINDER_SMS_PROVIDER_VERIFIED === "true") {
    channels.push("SMS");
  }
  return {
    enabled: enabled && channels.length > 0,
    channels,
    delayMinutes: boundedInt(process.env.CART_REMINDER_DELAY_MINUTES, 60, 5, 10080),
    maxAgeDays: boundedInt(process.env.CART_REMINDER_MAX_AGE_DAYS, 7, 1, 30),
    respectQuietHours: process.env.CART_REMINDER_QUIET_HOURS_ENABLED !== "false",
    requireOptIn: process.env.CART_REMINDER_REQUIRE_OPT_IN === "true",
  };
}

@Injectable()
export class CartReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CartReminderService.name);
  private running = false;
  private stopped = false;
  private timer?: ReturnType<typeof setInterval>;

  constructor(private readonly store: CartReminderStore, private readonly sender: CartReminderSender) {}

  onModuleInit() {
    if (!cartReminderConfig().enabled) return;
    this.timer = setInterval(() => {
      void this.runOnce().catch(() => {
        this.logger.warn("Cart reminder worker paused after a database error");
      });
    }, 60_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
  }

  async runOnce(options: { ignoreQuietHours?: boolean } = {}) {
    const config = cartReminderConfig();
    if (!config.enabled || this.running || this.stopped) return { skipped: true, reason: "DISABLED_OR_BUSY" };
    if (!await this.store.schemaReady()) return { skipped: true, reason: "SCHEMA_NOT_READY" };
    if (config.respectQuietHours && !options.ignoreQuietHours && isCartReminderQuietTime(new Date())) {
      return { skipped: true, reason: "QUIET_HOURS_IST" };
    }
    this.running = true;
    let processed = 0;
    try {
      for (const channel of config.channels) {
        await this.store.enqueue(channel, config.delayMinutes, config.maxAgeDays);
      }
      await this.store.recover();
      for (let i = 0; i < 10 && !this.stopped; i++) {
        const job = await this.store.claim(randomUUID());
        if (!job) break;
        if (!config.channels.includes(job.channel)) {
          await this.store.finish(job, "WAITING_CONFIG", "CHANNEL_DISABLED", null, 300);
          continue;
        }
        await this.process(job, config.requireOptIn);
        processed++;
      }
      return { skipped: false, processed };
    } finally {
      this.running = false;
    }
  }

  private async process(job: CartReminderJob, requireOptIn: boolean) {
    if (job.channel === "SMS" && process.env.CART_REMINDER_SMS_PROVIDER_VERIFIED !== "true") {
      await this.store.finish(job, "WAITING_CONFIG", "SMS_PROVIDER_NOT_VERIFIED", null, 300);
      return;
    }
    const ctx = await this.store.loadCartContext(job.cartId, job.episodeKey);
    if (!ctx || !ctx.items.length || (ctx.expiresAt && ctx.expiresAt <= new Date())) {
      await this.store.finish(job, "SKIPPED", "CART_EMPTY_OR_EXPIRED");
      return;
    }
    if (ctx.episodeKey !== job.episodeKey) {
      await this.store.finish(job, "SKIPPED", "CART_EPISODE_CHANGED");
      return;
    }
    if (ctx.purchasedSinceActivity) {
      await this.store.finish(job, "SKIPPED", "PURCHASED_SINCE_ACTIVITY");
      return;
    }
    if (ctx.optedOut) {
      await this.store.finish(job, "SKIPPED", "CUSTOMER_OPTED_OUT");
      return;
    }
    if (requireOptIn && !ctx.marketingOptIn) {
      await this.store.finish(job, "SKIPPED", "MARKETING_OPT_IN_REQUIRED");
      return;
    }
    if (ctx.weeklySentCount >= 2) {
      await this.store.finish(job, "SKIPPED", "WEEKLY_REMINDER_CAP");
      return;
    }
    if (ctx.items.some((item) => !item.productActive || !item.variantActive || item.available < item.quantity)) {
      await this.store.finish(job, "SKIPPED", "CART_ITEMS_UNAVAILABLE");
      return;
    }
    const to = reminderRecipient(ctx, job.channel);
    if (!to) {
      await this.store.finish(job, "SKIPPED", "RECIPIENT_MISSING_OR_INVALID");
      return;
    }
    if (job.firstAttemptAt && Date.now() - job.firstAttemptAt.getTime() >= 23 * 3_600_000) {
      await this.store.finish(job, "UNKNOWN", "IDEMPOTENCY_WINDOW_EXPIRED");
      return;
    }
    if (job.attempts >= 5) {
      await this.store.finish(job, "FAILED", "RETRY_LIMIT_REACHED");
      return;
    }

    let prepared: PreparedCartReminder | null;
    try {
      prepared = job.payload ? JSON.parse(job.payload) : this.sender.prepare(ctx, job.channel);
    } catch {
      await this.store.finish(job, "FAILED", "PAYLOAD_INVALID");
      return;
    }
    if (!prepared || !this.sender.configured(prepared.provider)) {
      await this.store.finish(job, "WAITING_CONFIG", "PROVIDER_NOT_CONFIGURED", null, 300);
      return;
    }
    if (job.channel === "EMAIL") {
      const recipients = prepared.body.to as string[] | undefined;
      if (prepared.provider !== "RESEND" || !Array.isArray(recipients) || recipients[0] !== to) {
        await this.store.finish(job, "SKIPPED", "EMAIL_RECIPIENT_CHANGED");
        return;
      }
    }
    if (job.channel === "SMS") {
      const recipients = prepared.body.recipients as Array<{ mobiles?: string }> | undefined;
      if (prepared.provider !== "MSG91_SMS" || !Array.isArray(recipients) || recipients[0]?.mobiles !== to) {
        await this.store.finish(job, "SKIPPED", "SMS_RECIPIENT_CHANGED");
        return;
      }
    }

    const payload = job.payload || JSON.stringify(prepared);
    if (!await this.store.beginSend(job, prepared.provider, payload)) return;
    const result = await this.sender.send(job.id, prepared);
    const delay = Math.min(3600, 60 * 2 ** job.attempts);
    await this.store.finish(job, result.status, result.error, result.messageId ?? null, result.status === "RETRY" ? delay : 0);
  }

  async status() {
    const config = cartReminderConfig();
    const schemaReady = await this.store.schemaReady();
    return {
      ...config,
      schemaReady,
      providerCredentials: {
        email: this.sender.configured("RESEND"),
        sms: this.sender.configured("MSG91_SMS"),
      },
      counts: schemaReady ? await this.store.summary() : [],
      recent: schemaReady ? await this.store.recent() : [],
    };
  }
}
