import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { DelhiverySyncService } from "../apps/api/src/delhivery/delhivery-sync.service.js";
import { outForDeliveryEvidence } from "../apps/api/src/delhivery/tracking-evidence.js";
import { AccountService } from "../apps/api/src/account/account.service.js";
import { trackingMessage, safeTrackingUrl, type TrackingOrder } from "../apps/api/src/order-notifications/order-tracking-message.js";
import { OrderTrackingNotificationService, trackingNotificationConfig } from "../apps/api/src/order-notifications/order-tracking-notification.service.js";
import { OrderNotificationService } from "../apps/api/src/order-notifications/order-notification.service.js";

const savedEnv = { ...process.env };
const savedFetch = globalThis.fetch;

beforeEach(() => {
  process.env.ORDER_NOTIFICATIONS_ENABLED = "true";
  process.env.ORDER_NOTIFICATIONS_START_AT = "2026-10-10T09:00:00Z";
  delete process.env.ORDER_TRACKING_NOTIFICATIONS_ENABLED;
  delete process.env.ORDER_TRACKING_START_AT;
  delete process.env.ORDER_TRACKING_EMAIL_ENABLED;
  process.env.RESEND_API_KEY = "test-resend-key";
  process.env.ORDER_FROM_EMAIL = "HIDI <orders@hidiindia.com>";
  process.env.ORDER_SMS_ENABLED = "false";
  process.env.ORDER_WHATSAPP_ENABLED = "false";
});

afterEach(() => {
  process.env = { ...savedEnv };
  globalThis.fetch = savedFetch;
});

const baseOrder: TrackingOrder = {
  id: "order-track-1",
  orderNumber: "HIDI-20261230-555",
  status: "SHIPPED",
  currency: "INR",
  customerEmail: "chandu@example.com",
  customerPhone: "9876543210",
  shippingAddress: JSON.stringify({
    firstName: "Chandu",
    lastName: "JC",
    line1: "Navachandana Kirana General Store",
    city: "Hyderabad",
    state: "Telangana",
    postalCode: "500090",
  }),
  subtotalPaise: 599250,
  discountPaise: 0,
  shippingPaise: 0,
  taxPaise: 0,
  totalPaise: 599250,
  walletAppliedPaise: 0,
  items: [
    { id: "item-1", productName: "Rust Orange Floral Kurta Set", size: "L", color: "Rust Orange", quantity: 2, totalPaise: 399500 },
  ],
  paymentProvider: "COD",
  paymentStatus: "CREATED",
  shipmentProvider: "DELHIVERY",
  awb: "123456789012",
  trackingUrl: "https://www.delhivery.com/tracking?uniqueIdentifier=123456789012",
  location: "Hyderabad Hub",
  whatsappOptIn: false,
};

function mockPrismaForTracking(orderOverride: any = baseOrder) {
  const auditEvents: any[] = [];
  const prisma: any = {
    $queryRaw: async () => [],
    order: {
      findUnique: async ({ where }: any) => {
        if (!orderOverride || where.id !== orderOverride.id) return null;
        return {
          ...orderOverride,
          payments: orderOverride.paymentProvider
            ? [{ provider: orderOverride.paymentProvider, status: orderOverride.paymentStatus }]
            : [],
          shipments: orderOverride.awb || orderOverride.shipmentProvider
            ? [{
                provider: orderOverride.shipmentProvider,
                awb: orderOverride.awb,
                trackingUrl: orderOverride.trackingUrl,
                shippedAt: orderOverride.shippedAt ?? null,
                deliveredAt: orderOverride.deliveredAt ?? null,
              }]
            : [],
          user: orderOverride.whatsappOptIn
            ? {
                retentionProfile: {
                  whatsappOptIn: true,
                  verifiedPhone: "+919876543210",
                  phoneVerifiedAt: new Date("2026-12-01T00:00:00Z"),
                  consentVersion: "hidi-retention-v1",
                },
              }
            : null,
        };
      },
    },
    orderAuditEvent: {
      findMany: async ({ where }: any) => {
        const prefix = where?.eventKey?.startsWith ?? "";
        return auditEvents.filter((row) => row.orderId === where.orderId && String(row.eventKey || "").startsWith(prefix));
      },
      create: async ({ data }: any) => {
        if (data.eventKey && auditEvents.some((e) => e.eventKey === data.eventKey)) {
          const err: any = new Error("Duplicate eventKey");
          err.code = "P2002";
          throw err;
        }
        const row = { id: `evt-${auditEvents.length + 1}`, createdAt: new Date(), ...data };
        auditEvents.push(row);
        return row;
      },
    },
  };
  return { prisma, auditEvents };
}

test("trackingNotificationConfig uses safe default UTC floor and respects opt-out flags", () => {
  const cfg = trackingNotificationConfig();
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.startAt?.toISOString(), "2026-12-30T00:00:00.000Z");
  assert.deepEqual(cfg.channels, ["EMAIL"]);

  process.env.ORDER_TRACKING_START_AT = "2027-01-05T08:00:00Z";
  assert.equal(trackingNotificationConfig().startAt?.toISOString(), "2027-01-05T08:00:00.000Z");

  process.env.ORDER_TRACKING_START_AT = "not-iso";
  assert.equal(trackingNotificationConfig().enabled, false);

  delete process.env.ORDER_TRACKING_START_AT;
  process.env.ORDER_TRACKING_NOTIFICATIONS_ENABLED = "false";
  assert.equal(trackingNotificationConfig().enabled, false);
});

test("trackingMessage formats COD confirmed, shipped, out-for-delivery, delivered and escapes unsafe values", () => {
  const shipped = trackingMessage(baseOrder, "ORDER_SHIPPED");
  assert.match(shipped.subject, /HIDI-20261230-555 has shipped/);
  assert.match(shipped.text, /DELHIVERY/);
  assert.match(shipped.text, /123456789012/);
  assert.match(shipped.text, /https:\/\/hidiindia\.com\/track\?order=HIDI-20261230-555/);
  assert.match(shipped.text, /Amount due on delivery \(COD\): INR 5992\.50/);

  const cod = trackingMessage({ ...baseOrder, status: "CONFIRMED" }, "COD_CONFIRMED");
  assert.match(cod.subject, /confirmed \(Cash on Delivery\)/);

  const ofd = trackingMessage(baseOrder, "OUT_FOR_DELIVERY");
  assert.match(ofd.text, /Hyderabad Hub/);

  const xss = trackingMessage(
    {
      ...baseOrder,
      orderNumber: "HIDI-1\r\nBcc:evil@example.com",
      trackingUrl: "javascript:alert(1)",
      shippingAddress: { firstName: "<script>bad</script>" },
    },
    "ORDER_SHIPPED",
  );
  assert.equal(/[\r\n]/.test(xss.subject), false);
  assert.equal(xss.html.includes("<script>bad"), false);
  assert.equal(xss.html.includes("javascript:"), false);
  assert.equal(safeTrackingUrl("javascript:alert(1)"), null);
});

test("OrderTrackingNotificationService sends email once, prevents duplicates, and handles Resend retry backoff", async () => {
  const { prisma, auditEvents } = mockPrismaForTracking();
  let calls = 0;
  let lastHeaders: any = null;
  globalThis.fetch = (async (_url: any, init: any) => {
    calls++;
    lastHeaders = init.headers;
    if (calls === 1) {
      return new Response(JSON.stringify({ message: "rate limited" }), { status: 429 });
    }
    return new Response(JSON.stringify({ id: "resend-track-1" }), { status: 200 });
  }) as typeof fetch;

  const service = new OrderTrackingNotificationService(prisma);
  const t0 = new Date("2026-12-30T10:00:00Z");
  const r1 = await service.processCandidate({ orderId: baseOrder.id, stage: "ORDER_SHIPPED" }, "EMAIL", t0);
  assert.equal(r1.status, "RETRY");
  assert.equal(lastHeaders["Idempotency-Key"], "hidi-tracking-order-shipped/order-track-1");

  const rTooSoon = await service.processCandidate(
    { orderId: baseOrder.id, stage: "ORDER_SHIPPED" },
    "EMAIL",
    new Date("2026-12-30T10:00:20Z"),
  );
  assert.equal(rTooSoon.status, "NOT_DUE");
  assert.equal(calls, 1);

  const r2 = await service.processCandidate(
    { orderId: baseOrder.id, stage: "ORDER_SHIPPED" },
    "EMAIL",
    new Date("2026-12-30T10:02:00Z"),
  );
  assert.equal(r2.status, "SENT");
  assert.equal(calls, 2);
  assert.ok(auditEvents.some((e) => e.eventKey === `notify:${baseOrder.id}:ORDER_SHIPPED:EMAIL:sent`));

  const rDup = await service.processCandidate(
    { orderId: baseOrder.id, stage: "ORDER_SHIPPED" },
    "EMAIL",
    new Date("2026-12-30T10:05:00Z"),
  );
  assert.equal(rDup.status, "ALREADY_FINAL");
  assert.equal(calls, 2);
});

test("SMS tracking uses stage Flow template, never auto-retries UNKNOWN, and WhatsApp checks consent", async () => {
  process.env.ORDER_SMS_ENABLED = "true";
  process.env.ORDER_SMS_PROVIDER_VERIFIED = "true";
  process.env.MSG91_AUTHKEY = "test-sms-key";
  process.env.MSG91_TRACKING_SHIPPED_SMS_TEMPLATE_ID = "6ad3197ba8dca687a20f1e99";

  const { prisma, auditEvents } = mockPrismaForTracking();
  let smsBody: any = null;
  globalThis.fetch = (async (_url: any, init: any) => {
    smsBody = JSON.parse(init.body);
    throw new Error("network timeout");
  }) as typeof fetch;

  const service = new OrderTrackingNotificationService(prisma);
  const res = await service.processCandidate({ orderId: baseOrder.id, stage: "ORDER_SHIPPED" }, "SMS");
  assert.equal(res.status, "UNKNOWN");
  assert.equal(smsBody.template_id, "6ad3197ba8dca687a20f1e99");
  assert.equal(smsBody.recipients[0].mobiles, "919876543210");
  assert.equal(smsBody.recipients[0].awb, "123456789012");
  assert.ok(auditEvents.some((e) => e.eventKey === `notify:${baseOrder.id}:ORDER_SHIPPED:SMS:final`));

  process.env.ORDER_WHATSAPP_ENABLED = "true";
  process.env.MSG91_WHATSAPP_INTEGRATED_NUMBER = "919999999999";
  process.env.MSG91_ORDER_TEMPLATE_NAMESPACE = "ns-1";
  process.env.MSG91_TRACKING_SHIPPED_TEMPLATE_NAME = "hidi_order_shipped";
  const waRes = await service.processCandidate({ orderId: baseOrder.id, stage: "ORDER_SHIPPED" }, "WHATSAPP");
  assert.equal(waRes.status, "SKIPPED");
});

test("outForDeliveryEvidence and DelhiverySyncService record ORDER_OUT_FOR_DELIVERY without false delivery", async () => {
  const ofdRaw = {
    ShipmentData: [{
      Shipment: {
        AWB: "123456789012",
        ReverseInTransit: false,
        Status: { Status: "Out For Delivery", StatusType: "OFD", StatusDateTime: "2026-12-30T09:15:00", StatusLocation: "Hyderabad Hub" },
      },
    }],
  };
  const evidence = outForDeliveryEvidence(ofdRaw, "123456789012");
  assert.deepEqual(evidence, { awb: "123456789012", location: "Hyderabad Hub", statusDateTime: "2026-12-30T09:15:00" });
  assert.equal(outForDeliveryEvidence({
    ShipmentData: [{ Shipment: { AWB: "123456789012", ReverseInTransit: true, Status: { Status: "Out For Delivery", StatusType: "OFD" } } }],
  }, "123456789012"), null);

  process.env.DELHIVERY_SYNC_ENABLED = "true";
  const events: any[] = [];
  const db: any = {
    $queryRaw: async () => [{ id: "ship-1", orderId: "order-1", awb: "123456789012" }],
    orderAuditEvent: {
      create: async ({ data }: any) => {
        if (events.some((e) => e.eventKey === data.eventKey)) {
          const err: any = new Error("Duplicate");
          err.code = "P2002";
          throw err;
        }
        events.push(data);
        return data;
      },
    },
  };
  const sync = new DelhiverySyncService(db, { trackingConfigured: () => true, track: async () => ({ raw: ofdRaw }) } as any);
  sync.claim = async () => true;
  await sync.runOnce();
  await sync.runOnce();
  assert.equal(events.length, 1);
  assert.equal(events[0].eventType, "ORDER_OUT_FOR_DELIVERY");
});

test("AccountService tracking exposes helpful live status message and OrderNotificationService delegates tracking", async () => {
  const { prisma } = mockPrismaForTracking();
  const trackingService = new OrderTrackingNotificationService(prisma);
  const store: any = { enqueue: async () => {}, recover: async () => {}, claim: async () => null, schemaReady: async () => true, summary: async () => [] };
  const notifService = new OrderNotificationService(store, { configured: () => true } as any, trackingService);
  const status: any = await notifService.status();
  assert.equal(status.tracking.enabled, true);

  const accountDb: any = {
    order: { findUnique: async () => ({
      ...baseOrder,
      createdAt: new Date("2026-12-30T08:00:00Z"),
      updatedAt: new Date("2026-12-30T09:00:00Z"),
      shipments: [{ provider: "DELHIVERY", awb: "123456789012", status: "SHIPPED", shippedAt: new Date(), deliveredAt: null }],
      items: [{ productName: "Kurta", color: "Rust", size: "L", quantity: 1, returnRequests: [] }],
    }) },
    orderAuditEvent: { findMany: async () => [] },
  };
  const account = new AccountService(accountDb, {} as any, {} as any, {
    track: async () => ({
      waybill: "123456789012",
      status: "Out For Delivery",
      statusType: "OFD",
      statusDateTime: "2026-12-30T09:30:00",
      statusLocation: "Hyderabad Hub",
      instructions: null,
      origin: "Hyderabad",
      destination: "Hyderabad",
      expectedDeliveryDate: null,
      pickedUpAt: null,
      scans: [{ status: "Out For Delivery", statusType: "OFD", dateTime: "2026-12-30T09:30:00", location: "Hyderabad Hub", instructions: null }],
    }),
  } as any);
  const tracked = await account.trackGuestOrder({ orderNumber: "HIDI-20261230-555", contact: "9876543210" });
  assert.equal(tracked.message, "Out For Delivery — Hyderabad Hub");
});
