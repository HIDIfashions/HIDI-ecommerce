import { Injectable } from "@nestjs/common";
import type { SendResult } from "../order-notifications/order-notification.sender.js";
import { cartReminderMessage, reminderRecipient, type CartReminderChannel, type CartReminderContext } from "./cart-reminder-message.js";

export type PreparedCartReminder = {
  provider: "RESEND" | "MSG91_SMS";
  body: Record<string, unknown>;
};

@Injectable()
export class CartReminderSender {
  configured(provider: string): boolean {
    if (provider === "RESEND") {
      const from = (process.env.CART_REMINDER_FROM_EMAIL || process.env.ORDER_FROM_EMAIL || "").trim();
      return Boolean(process.env.RESEND_API_KEY?.trim() && from && !/[\r\n]/.test(from));
    }
    if (provider === "MSG91_SMS") {
      const template = process.env.MSG91_CART_REMINDER_SMS_TEMPLATE_ID?.trim() || "";
      const authkey = (process.env.MSG91_SMS_AUTHKEY || process.env.MSG91_AUTHKEY || "").trim();
      return Boolean(
        authkey
        && process.env.CART_REMINDER_SMS_PROVIDER_VERIFIED === "true"
        && /^[a-f0-9]{24}$/i.test(template),
      );
    }
    return false;
  }

  prepare(ctx: CartReminderContext, channel: CartReminderChannel): PreparedCartReminder | null {
    const to = reminderRecipient(ctx, channel);
    if (!to || !ctx.items.length) return null;
    if (ctx.items.some((item) => !item.productActive || !item.variantActive || item.available < item.quantity)) {
      return null;
    }
    const message = cartReminderMessage(ctx);
    if (channel === "EMAIL") {
      const from = (process.env.CART_REMINDER_FROM_EMAIL || process.env.ORDER_FROM_EMAIL || "").trim();
      if (!from || /[\r\n]/.test(from) || !this.configured("RESEND")) return null;
      return {
        provider: "RESEND",
        body: { from, to: [to], subject: message.subject, text: message.text, html: message.html },
      };
    }
    const template = process.env.MSG91_CART_REMINDER_SMS_TEMPLATE_ID?.trim();
    if (!template || !this.configured("MSG91_SMS")) return null;
    return {
      provider: "MSG91_SMS",
      body: {
        template_id: template,
        short_url: "0",
        recipients: [{ mobiles: to, ...message.smsVariables }],
      },
    };
  }

  async send(id: string, prepared: PreparedCartReminder): Promise<SendResult> {
    const email = prepared.provider === "RESEND";
    const authkey = (process.env.MSG91_SMS_AUTHKEY || process.env.MSG91_AUTHKEY || "").trim();
    try {
      const response = await fetch(
        email ? "https://api.resend.com/emails" : "https://control.msg91.com/api/v5/flow",
        {
          method: "POST",
          signal: AbortSignal.timeout(15000),
          redirect: "error",
          headers: email
            ? {
                Authorization: `Bearer ${process.env.RESEND_API_KEY?.trim() || ""}`,
                "Content-Type": "application/json",
                "Idempotency-Key": `hidi-cart-reminder/${id}`,
              }
            : { authkey, "Content-Type": "application/json" },
          body: JSON.stringify(prepared.body),
        },
      );
      // Never persist or log provider error text, recipient details or credentials.
      const body = (await response.json().catch(() => null)) as any;
      if (response.ok) {
        const messageId = email ? body?.id : body?.request_id || body?.message;
        const accepted = email || ((body?.status === "success" || body?.type === "success") && body?.hasError !== true);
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
}
