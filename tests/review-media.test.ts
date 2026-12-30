import assert from "node:assert/strict";
import { test } from "node:test";
import { ReviewsService } from "../apps/api/src/reviews/reviews.service.js";

test("ReviewsService persists valid customer review photos/videos and strips invalid URLs", async () => {
  const auditEvents: any[] = [];
  const createdReviews: any[] = [];

  const prisma: any = {
    reviewFollowUp: {
      findUnique: async () => ({
        id: "fu-1",
        channel: "EMAIL",
        completedAt: null,
        order: {
          id: "ord-1",
          orderNumber: "HIDI-1001",
          status: "DELIVERED",
          items: [{ id: "oi-1", productId: "prod-1", review: null }],
        },
      }),
      update: async () => ({}),
    },
    productReview: {
      create: async ({ data }: any) => {
        const row = { id: "rev-1", createdAt: new Date("2026-12-30T10:00:00Z"), ...data };
        createdReviews.push(row);
        return row;
      },
      count: async () => 1,
      findMany: async () => [
        {
          id: "rev-1",
          rating: 5,
          title: "Fits nicely",
          body: "Very comfortable cotton fabric.",
          reviewerName: "Ananya",
          verifiedPurchase: true,
          createdAt: new Date("2026-12-30T10:00:00Z"),
        },
      ],
      aggregate: async () => ({ _avg: { rating: 5 }, _count: { rating: 1 } }),
      groupBy: async () => [{ rating: 5, _count: { rating: 1 } }],
    },
    orderAuditEvent: {
      create: async ({ data }: any) => {
        auditEvents.push(data);
        return data;
      },
      findMany: async ({ where }: any) =>
        auditEvents.filter(
          (e) => e.eventType === where.eventType && where.entityId.in.includes(e.entityId),
        ),
    },
  };

  const svc = new ReviewsService(prisma);
  const submitted = await svc.submit("tok-1", {
    orderItemId: "oi-1",
    rating: 5,
    title: "Fits nicely",
    body: "Very comfortable cotton fabric.",
    reviewerName: "Ananya",
    media: [
      { url: "https://media.hidiindia.com/products/reviews/inv-1/photo.webp", type: "image" },
      { url: "/media/products/reviews/acct-2/clip.mp4", type: "video" },
      { url: "https://evil.example.com/bad.jpg", type: "image" },
      { url: "javascript:alert(1)", type: "image" },
    ],
  });

  assert.equal(submitted.media.length, 2);
  assert.deepEqual(submitted.media, [
    { url: "https://media.hidiindia.com/products/reviews/inv-1/photo.webp", type: "image" },
    { url: "/media/products/reviews/acct-2/clip.mp4", type: "video" },
  ]);
  assert.equal(auditEvents.length, 1);
  assert.equal(auditEvents[0].eventType, "REVIEW_MEDIA_ATTACHED");
  assert.equal(auditEvents[0].eventKey, "review-media:rev-1");

  const listed = await svc.productReviews("prod-1");
  assert.equal(listed.reviews[0].media.length, 2);
  assert.equal(listed.reviews[0].media[1].type, "video");
});
