import assert from "node:assert/strict";
import test from "node:test";
import { cartReminderMessage, reminderRecipient, type CartReminderContext } from "../apps/api/src/cart-reminders/cart-reminder-message.js";
import { CartReminderSender } from "../apps/api/src/cart-reminders/cart-reminder.sender.js";
import { CartReminderService } from "../apps/api/src/cart-reminders/cart-reminder.service.js";
import { CartsService } from "../apps/api/src/carts/carts.service.js";

function sampleContext(overrides: Partial<CartReminderContext> = {}): CartReminderContext {
  return {
    cartId: "cart-1",
    episodeKey: "cart:cart-1:1798500000",
    sessionId: "sess-12345678",
    userId: "user-1",
    customerName: "Ananya",
    email: "ananya@example.test",
    phone: "9876543210",
    items: [
      {
        productName: "Ivory Embroidered Kurta",
        size: "M",
        color: "Ivory",
        quantity: 1,
        unitPricePaise: 249900,
        available: 4,
        productActive: true,
        variantActive: true,
      },
    ],
    updatedAt: new Date("2026-12-29T06:00:00Z"),
    expiresAt: new Date("2027-01-20T06:00:00Z"),
    optedOut: false,
    marketingOptIn: true,
    weeklySentCount: 0,
    purchasedSinceActivity: false,
    ...overrides,
  };
}

function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return Promise.resolve(fn()).finally(() => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
}

test("reminderRecipient validates email and normalizes Indian mobile numbers", () => {
  assert.equal(reminderRecipient({ email: " buyer@hidiindia.com ", phone: null }, "EMAIL"), "buyer@hidiindia.com");
  assert.equal(reminderRecipient({ email: "bad\n@example.com", phone: null }, "EMAIL"), null);
  assert.equal(reminderRecipient({ email: null, phone: "9876543210" }, "SMS"), "919876543210");
  assert.equal(reminderRecipient({ email: null, phone: "+91 98765 43210" }, "SMS"), "919876543210");
  assert.equal(reminderRecipient({ email: null, phone: "12345" }, "SMS"), null);
});

test("CartReminderSender prepares Resend email and MSG91 Flow SMS payloads", async () => {
  await withEnv({
    RESEND_API_KEY: "re_test_key",
    ORDER_FROM_EMAIL: "HIDI <care@hidiindia.com>",
    MSG91_AUTHKEY: "msg91-key",
    CART_REMINDER_SMS_PROVIDER_VERIFIED: "true",
    MSG91_CART_REMINDER_SMS_TEMPLATE_ID: "6ad3197ba8dca687a20f1e99",
    SITE_URL: "https://hidiindia.com",
  }, () => {
    const sender = new CartReminderSender();
    assert.equal(sender.configured("RESEND"), true);
    assert.equal(sender.configured("MSG91_SMS"), true);

    const ctx = sampleContext();
    const email = sender.prepare(ctx, "EMAIL");
    assert.equal(email?.provider, "RESEND");
    assert.deepEqual(email?.body.to, ["ananya@example.test"]);
    assert.match(String(email?.body.text), /https:\/\/hidiindia\.com\/cart/);

    const sms = sender.prepare(ctx, "SMS");
    assert.equal(sms?.provider, "MSG91_SMS");
    assert.equal(sms?.body.template_id, "6ad3197ba8dca687a20f1e99");
    assert.equal(sms?.body.short_url, "0");
    assert.deepEqual(sms?.body.recipients, [{
      mobiles: "919876543210",
      customer_name: "Ananya",
      item_name: "Ivory Embroidered Kurta",
      item_count: "1",
      amount: "2499.00",
      cart_url: "https://hidiindia.com/cart",
    }]);

    const msg = cartReminderMessage(ctx);
    assert.ok(msg.html.includes("Complete Your Order"));
  });
});

test("CartReminderSender rejects unverified SMS or invalid template IDs", async () => {
  await withEnv({
    MSG91_AUTHKEY: "msg91-key",
    CART_REMINDER_SMS_PROVIDER_VERIFIED: "false",
    MSG91_CART_REMINDER_SMS_TEMPLATE_ID: "6ad3197ba8dca687a20f1e99",
  }, () => {
    const sender = new CartReminderSender();
    assert.equal(sender.configured("MSG91_SMS"), false);
    assert.equal(sender.prepare(sampleContext(), "SMS"), null);
  });
});

test("CartReminderService suppresses completed purchases, opt-outs, and out-of-stock bags, and sends eligible reminders", async () => {
  await withEnv({
    CART_REMINDER_ENABLED: "true",
    CART_REMINDER_EMAIL_ENABLED: "true",
    CART_REMINDER_SMS_ENABLED: "true",
    CART_REMINDER_SMS_PROVIDER_VERIFIED: "true",
    CART_REMINDER_QUIET_HOURS_ENABLED: "false",
    RESEND_API_KEY: "re_test_key",
    ORDER_FROM_EMAIL: "HIDI <care@hidiindia.com>",
    MSG91_AUTHKEY: "msg91-key",
    MSG91_CART_REMINDER_SMS_TEMPLATE_ID: "6ad3197ba8dca687a20f1e99",
  }, async () => {
    const contexts = [
      sampleContext({ purchasedSinceActivity: true }),
      sampleContext({ optedOut: true }),
      sampleContext({ items: [{ ...sampleContext().items[0], available: 0 }] }),
      sampleContext(),
    ];
    const jobs = [
      { id: "job-1", cartId: "cart-1", episodeKey: "cart:cart-1:1798500000", channel: "EMAIL" as const, provider: null, payload: null, attempts: 0, firstAttemptAt: null, leaseOwner: "o1" },
      { id: "job-2", cartId: "cart-1", episodeKey: "cart:cart-1:1798500000", channel: "EMAIL" as const, provider: null, payload: null, attempts: 0, firstAttemptAt: null, leaseOwner: "o1" },
      { id: "job-3", cartId: "cart-1", episodeKey: "cart:cart-1:1798500000", channel: "SMS" as const, provider: null, payload: null, attempts: 0, firstAttemptAt: null, leaseOwner: "o1" },
      { id: "job-4", cartId: "cart-1", episodeKey: "cart:cart-1:1798500000", channel: "SMS" as const, provider: null, payload: null, attempts: 0, firstAttemptAt: null, leaseOwner: "o1" },
    ];
    const finishes: Array<{ id: string; status: string; error: string | null }> = [];
    const store: any = {
      schemaReady: async () => true,
      enqueue: async () => undefined,
      recover: async () => undefined,
      claim: async () => jobs.shift() ?? null,
      loadCartContext: async () => contexts.shift() ?? null,
      beginSend: async () => true,
      finish: async (job: any, status: string, error: string | null) => { finishes.push({ id: job.id, status, error }); },
    };
    const sender = new CartReminderSender();
    sender.send = async () => ({ status: "SENT", error: null, messageId: "msg-123" });

    const service = new CartReminderService(store, sender);
    const result = await service.runOnce({ ignoreQuietHours: true });
    assert.deepEqual(result, { skipped: false, processed: 4 });
    assert.deepEqual(finishes, [
      { id: "job-1", status: "SKIPPED", error: "PURCHASED_SINCE_ACTIVITY" },
      { id: "job-2", status: "SKIPPED", error: "CUSTOMER_OPTED_OUT" },
      { id: "job-3", status: "SKIPPED", error: "CART_ITEMS_UNAVAILABLE" },
      { id: "job-4", status: "SENT", error: null },
    ]);
  });
});

test("CartsService.bindUser attaches verified user without overwriting an existing owner", async () => {
  const updates: any[] = [];
  const db: any = {
    user: { upsert: async () => ({ id: "user-9" }) },
    cart: { updateMany: async (input: any) => { updates.push(input); return { count: 1 }; } },
  };
  const service = new CartsService(db);
  const auth = { id: "auth-1", email: "user@example.test", emailVerified: true, metadata: {}, phone: "+919876543210", phoneVerified: true };

  assert.equal(await service.bindUser("cart-1", null, auth), "user-9");
  assert.deepEqual(updates[0], { where: { id: "cart-1", userId: null }, data: { userId: "user-9" } });
  assert.equal(await service.bindUser("cart-1", "existing-user", auth), "existing-user");
  assert.equal(updates.length, 1);
});
