import assert from "node:assert/strict";
import { test } from "node:test";
import { AdminInventoryService } from "../apps/api/src/admin/admin-inventory.service.js";
const MAX = 12 * 1024 * 1024;
function fixture() {
  const writes: any[] = [];
  const db: any = {
    productVariant: { findUnique: async () => ({ id: "fixture_variant", productId: "fixture_product", product: { status: "ACTIVE", slug: "fixture" } }) },
    product: { findUnique: async () => ({ status: "ACTIVE", slug: "fixture" }) },
    $queryRaw: async () => [{ id: "fixture_product" }],
    adminMediaUploadTicket: { deleteMany: async () => ({}), create: async (args: any) => { writes.push(args.data); } },
  };
  db.$transaction = async (fn: any) => fn(db);
  return { service: new AdminInventoryService(db), writes };
}
test("photo tickets accept 5, 8, 10 and exactly 12 MB for all retained formats", async () => {
  const { service, writes } = fixture();
  for (const mimeType of ["image/jpeg", "image/png", "image/webp", "image/avif"]) {
    for (const sizeBytes of [5, 8, 10, 12].map(n => n * 1024 * 1024)) {
      const result = await service.createVariantImageUploadTicket("fixture_variant", { mimeType, sizeBytes });
      assert.equal(typeof result.token, "string");
      assert.equal(writes.at(-1).maxBytes, sizeBytes);
      assert.equal(writes.at(-1).mimeType, mimeType);
    }
  }
  assert.equal(writes.length, 16);
});
test("oversize, empty and malformed sizes are denied before any upload ticket write", async () => {
  const { service, writes } = fixture();
  for (const sizeBytes of [MAX + 1, 13 * 1024 * 1024, 0, -1, NaN, Infinity, 1.5]) {
    await assert.rejects(() => service.createVariantImageUploadTicket("fixture_variant", { mimeType: "image/jpeg", sizeBytes }), /no larger than 12 MB/);
  }
  assert.equal(writes.length, 0);
});
test("product video tickets accept MP4, WebM and MOV up to 250 MB and deny larger videos", async () => {
  const { service, writes } = fixture();
  const VIDEO_MAX = 250 * 1024 * 1024;
  for (const mimeType of ["video/mp4", "video/webm", "video/quicktime"]) {
    const result = await service.createVariantImageUploadTicket("fixture_variant", { mimeType, sizeBytes: VIDEO_MAX });
    assert.equal(typeof result.token, "string");
    assert.equal(writes.at(-1).mimeType, mimeType);
    await assert.rejects(() => service.createVariantImageUploadTicket("fixture_variant", { mimeType, sizeBytes: VIDEO_MAX + 1 }), /no larger than 250 MB/);
  }
  assert.equal(writes.length, 3);
});
test("larger uploads keep the existing format restriction", async () => {
  const { service, writes } = fixture();
  for (const mimeType of ["image/gif", "application/pdf", "image/svg+xml", ""]) {
    await assert.rejects(() => service.createVariantImageUploadTicket("fixture_variant", { mimeType, sizeBytes: MAX }), /JPEG, PNG, WebP or AVIF/);
  }
  assert.equal(writes.length, 0);
});
test("product video tickets accept MP4, WebM and MOV up to 250 MB and deny larger videos", async () => {
  const { service, writes } = fixture();
  const VIDEO_MAX = 250 * 1024 * 1024;
  for (const mimeType of ["video/mp4", "video/webm", "video/quicktime"]) {
    const result = await service.createVariantImageUploadTicket("fixture_variant", { mimeType, sizeBytes: VIDEO_MAX });
    assert.equal(typeof result.token, "string");
    assert.equal(writes.at(-1).mimeType, mimeType);
    await assert.rejects(() => service.createVariantImageUploadTicket("fixture_variant", { mimeType, sizeBytes: VIDEO_MAX + 1 }), /no larger than 250 MB/);
  }
  assert.equal(writes.length, 3);
});

