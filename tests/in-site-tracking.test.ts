import assert from "node:assert/strict";
import test from "node:test";
import { DelhiveryService } from "../apps/api/src/delhivery/delhivery.service.js";
import { AccountService } from "../apps/api/src/account/account.service.js";

test("DelhiveryService.track normalizes newest-first scans and route details", async () => {
  const prevToken = process.env.DELHIVERY_API_TOKEN;
  const prevFetch = globalThis.fetch;
  process.env.DELHIVERY_API_TOKEN = "test-delhivery-token";
  globalThis.fetch = (async () => new Response(JSON.stringify({
    ShipmentData: [{
      Shipment: {
        AWB: "123456789012",
        Origin: "Hyderabad",
        Destination: "Bengaluru",
        ExpectedDeliveryDate: "2026-12-31T18:00:00",
        PickUpDate: "2026-12-28T14:15:00",
        Status: {
          Status: "In Transit",
          StatusType: "UD",
          StatusDateTime: "2026-12-29T09:30:00",
          StatusLocation: "Bengaluru Hub",
          Instructions: "Received at destination hub",
        },
        Scans: [
          { ScanDetail: { Scan: "Manifested", ScanType: "UD", ScanDateTime: "2026-12-28T10:00:00", ScannedLocation: "Hyderabad", Instructions: "Order manifested" } },
          { ScanDetail: { Scan: "In Transit", ScanType: "UD", ScanDateTime: "2026-12-29T09:30:00", ScannedLocation: "Bengaluru Hub", Instructions: "Received at destination hub" } },
        ],
      },
    }],
  }), { status: 200, headers: { "Content-Type": "application/json" } })) as typeof fetch;

  try {
    const result = await new DelhiveryService().track("123456789012");
    assert.equal(result.waybill, "123456789012");
    assert.equal(result.status, "In Transit");
    assert.equal(result.origin, "Hyderabad");
    assert.equal(result.destination, "Bengaluru");
    assert.equal(result.scans.length, 2);
    assert.equal(result.scans[0].status, "In Transit");
    assert.equal(result.scans[1].status, "Manifested");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevToken === undefined) delete process.env.DELHIVERY_API_TOKEN;
    else process.env.DELHIVERY_API_TOKEN = prevToken;
  }
});

test("AccountService.trackOrder and trackGuestOrder enforce ownership/contact match and hide raw payload", async () => {
  const orderRecord = {
    id: "ord-1",
    orderNumber: "HIDI-1001",
    userId: "user-1",
    status: "SHIPPED",
    customerEmail: "buyer@example.test",
    customerPhone: "+919876543210",
    shippingAddress: JSON.stringify({ line1: "Secret Street 42", city: "Hyderabad", state: "Telangana", postalCode: "500081" }),
    createdAt: new Date("2026-12-28T08:00:00Z"),
    updatedAt: new Date("2026-12-29T08:00:00Z"),
    shipments: [{ provider: "DELHIVERY", awb: "AWB-111", status: "IN_TRANSIT", shippedAt: new Date("2026-12-28T15:00:00Z"), deliveredAt: null }],
    items: [{ productName: "Ivory Kurta", color: "Ivory", size: "M", quantity: 1, returnRequests: [] }],
  };
  const db: any = {
    walletAccount: { findUnique: async () => null },
    user: { upsert: async () => ({ id: "user-1", email: "buyer@example.test", phone: "+919876543210" }) },
    order: {
      findMany: async () => [],
      findFirst: async ({ where }: any) => where.userId === "user-1" && where.orderNumber === "HIDI-1001" ? orderRecord : null,
      findUnique: async ({ where }: any) => where.orderNumber === "HIDI-1001" ? orderRecord : null,
    },
    orderAuditEvent: { findMany: async () => [] },
  };
  const fakeDelhivery: any = {
    track: async (awb: string) => ({
      waybill: awb,
      status: "Out For Delivery",
      statusType: "OFD",
      statusDateTime: "2026-12-29T10:00:00",
      statusLocation: "Hyderabad Hub",
      instructions: "Out for delivery",
      origin: "Hyderabad",
      destination: "Hyderabad",
      expectedDeliveryDate: "2026-12-29",
      pickedUpAt: "2026-12-28T15:00:00",
      scans: [{ status: "Out For Delivery", statusType: "OFD", dateTime: "2026-12-29T10:00:00", location: "Hyderabad Hub", instructions: "Out for delivery" }],
      raw: { internalSecret: "must-not-leak" },
    }),
  };

  const service = new AccountService(db, {} as any, {} as any, fakeDelhivery);
  const auth = { id: "auth-1", email: "buyer@example.test", emailVerified: true, metadata: {}, phone: "+919876543210", phoneVerified: true };

  const tracked = await service.trackOrder(auth, "HIDI-1001");
  assert.equal(tracked.liveAvailable, true);
  assert.equal(tracked.live?.status, "Out For Delivery");
  assert.equal("raw" in (tracked as any), false);
  assert.equal(JSON.stringify(tracked).includes("Secret Street 42"), false);
  assert.equal(tracked.destinationSummary, "Hyderabad, Telangana");

  await assert.rejects(() => service.trackOrder(auth, "HIDI-1001", "AWB-OTHER"), /Tracking reference not found/);
  await assert.rejects(() => service.trackGuestOrder({ orderNumber: "HIDI-1001", contact: "wrong@example.test" }), /couldn’t find an order/);

  const guestTracked = await service.trackGuestOrder({ orderNumber: "HIDI-1001", contact: "9876543210" });
  assert.equal(guestTracked.awb, "AWB-111");
  assert.equal(guestTracked.live?.scans.length, 1);
  assert.equal(JSON.stringify(guestTracked).includes("Secret Street 42"), false);
});
