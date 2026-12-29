import { escapeHtml, money } from "../order-notifications/order-message.js";
import { isRetentionQuietTime } from "../retention/retention-policy.js";

export type CartReminderChannel = "EMAIL" | "SMS";

export type CartReminderItem = {
  productName: string;
  size: string;
  color: string;
  quantity: number;
  unitPricePaise: number;
  available: number;
  productActive: boolean;
  variantActive: boolean;
};

export type CartReminderContext = {
  cartId: string;
  episodeKey: string;
  sessionId: string | null;
  userId: string | null;
  customerName: string | null;
  email: string | null;
  phone: string | null;
  items: CartReminderItem[];
  updatedAt: Date;
  expiresAt: Date | null;
  optedOut: boolean;
  marketingOptIn: boolean;
  weeklySentCount: number;
  purchasedSinceActivity: boolean;
};

const clean = (value: unknown) => (typeof value === "string" ? value.replace(/[\r\n\t]+/g, " ").trim() : "");

export function isCartReminderQuietTime(now: Date): boolean {
  return isRetentionQuietTime(now);
}

export function reminderRecipient(ctx: Pick<CartReminderContext, "email" | "phone">, channel: CartReminderChannel): string | null {
  if (channel === "EMAIL") {
    const value = (ctx.email ?? "").trim();
    return value.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value) ? value : null;
  }
  const digits = (ctx.phone ?? "").replace(/\D/g, "");
  const value = digits.length === 10 ? "91" + digits : digits;
  return /^91[6-9]\d{9}$/.test(value) ? value : null;
}

export function cartReminderMessage(ctx: CartReminderContext) {
  const siteUrl = (process.env.SITE_URL?.trim() || "https://hidiindia.com").replace(/\/$/, "");
  const cartUrl = `${siteUrl}/cart`;
  const preferencesUrl = `${siteUrl}/account`;
  const name = clean(ctx.customerName) || "there";
  const itemLines = ctx.items.map((item) => {
    const variant = [clean(item.size), clean(item.color)].filter(Boolean).join(" / ");
    const lineTotal = item.unitPricePaise * item.quantity;
    return `${clean(item.productName)}${variant ? ` (${variant})` : ""} x ${item.quantity} — ${money(lineTotal)}`;
  });
  const totalPaise = ctx.items.reduce((sum, item) => sum + item.unitPricePaise * item.quantity, 0);
  const totalItems = ctx.items.reduce((sum, item) => sum + item.quantity, 0);
  const primaryItem = clean(ctx.items[0]?.productName) || "your HIDI selection";
  const shortItem = primaryItem.length > 28 ? `${primaryItem.slice(0, 27)}…` : primaryItem;
  const amount = (totalPaise / 100).toFixed(2);
  const subject = `Your HIDI bag is waiting — ${primaryItem}`;
  const lines = [
    `Hi ${name},`,
    "",
    "You left items in your HIDI bag before completing your order:",
    "",
    ...itemLines,
    "",
    `Bag subtotal: ${money(totalPaise)}`,
    "",
    `Return to your bag to complete your order: ${cartUrl}`,
    "",
    `Manage reminder preferences: ${preferencesUrl}`,
    "Thank you for shopping with HIDI.",
  ];
  return {
    subject,
    text: lines.join("\n"),
    html: `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#29211c;background:#f8f4eb;margin:0;padding:24px"><main style="max-width:600px;margin:auto;background:#ffffff;padding:28px;border:1px solid #e6ddd0"><h1 style="margin:0 0 16px;color:#582528;font-family:Georgia,serif">HIDI</h1>${lines.map((line) => {
      if (line.startsWith("Return to your bag")) {
        return `<p style="margin:20px 0"><a href="${escapeHtml(cartUrl)}" style="display:inline-block;background:#582528;color:#f8f4eb;text-decoration:none;padding:12px 22px;font-weight:600">Complete Your Order</a></p>`;
      }
      return `<p style="margin:0 0 10px;line-height:1.5">${escapeHtml(line) || "&nbsp;"}</p>`;
    }).join("")}</main></body></html>`,
    smsVariables: {
      customer_name: name.slice(0, 30),
      item_name: shortItem,
      item_count: String(totalItems),
      amount,
      cart_url: cartUrl,
    },
  };
}
