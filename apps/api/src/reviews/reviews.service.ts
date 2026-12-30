import { decodeJson, encodeJson } from "../prisma/json.js";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";

export type ReviewMediaItem = {
  url: string;
  type: "image" | "video";
};

function sanitizeReviewMedia(input: unknown): ReviewMediaItem[] {
  if (!Array.isArray(input) || input.length === 0) return [];
  const out: ReviewMediaItem[] = [];
  const seen = new Set<string>();
  for (const raw of input.slice(0, 4)) {
    if (!raw || typeof raw !== "object") continue;
    const entry = raw as { url?: unknown; type?: unknown };
    const url = typeof entry.url === "string" ? entry.url.trim() : "";
    if (!url || url.length > 500 || /[\r\n\s<>"']/.test(url)) continue;
    if (!(url.startsWith("https://") || url.startsWith("/media/"))) continue;
    if (!/\/products\/reviews\/[a-z0-9_-]+\/[a-z0-9_.-]+\.(?:jpg|jpeg|png|webp|avif|mp4|webm|mov)(?:\?[^#]*)?$/i.test(url)) {
      continue;
    }
    if (seen.has(url)) continue;
    seen.add(url);
    const isVideo =
      entry.type === "video" ||
      /\.(?:mp4|webm|mov)(?:[?#]|$)/i.test(url);
    out.push({ url, type: isVideo ? "video" : "image" });
  }
  return out;
}

@Injectable()
export class ReviewsService {
  private readonly featuredCache = new Map<number, { data: unknown; expiresAt: number }>();

  constructor(private readonly prisma: PrismaService) {}

  async reviewMediaMap(reviewIds: string[]): Promise<Map<string, ReviewMediaItem[]>> {
    const out = new Map<string, ReviewMediaItem[]>();
    const ids = [...new Set(reviewIds.filter(Boolean))];
    if (!ids.length) return out;
    const finder = (this.prisma as { orderAuditEvent?: { findMany?: Function } }).orderAuditEvent?.findMany;
    if (typeof finder !== "function") return out;
    try {
      const rows = await (this.prisma as any).orderAuditEvent.findMany({
        where: {
          eventType: "REVIEW_MEDIA_ATTACHED",
          entityId: { in: ids },
        },
        select: { entityId: true, metadata: true },
        orderBy: { createdAt: "desc" },
      });
      for (const row of rows ?? []) {
        if (!row?.entityId || out.has(row.entityId)) continue;
        const parsed = decodeJson(row.metadata) as { media?: unknown } | null;
        const media = sanitizeReviewMedia(parsed?.media);
        if (media.length) out.set(row.entityId, media);
      }
    } catch {
      return out;
    }
    return out;
  }

  private async attachReviewMedia(orderId: string, reviewId: string, actorId: string | null, media: ReviewMediaItem[]) {
    if (!media.length) return;
    const creator = (this.prisma as { orderAuditEvent?: { create?: Function } }).orderAuditEvent?.create;
    if (typeof creator !== "function") return;
    await (this.prisma as any).orderAuditEvent.create({
      data: {
        orderId,
        eventType: "REVIEW_MEDIA_ATTACHED",
        actorType: "CUSTOMER",
        actorId: actorId ?? "INVITATION",
        entityType: "PRODUCT_REVIEW",
        entityId: reviewId,
        eventKey: `review-media:${reviewId}`,
        source: "CUSTOMER_REVIEW_UPLOAD",
        metadata: encodeJson({ media }),
      },
    });
  }

  async invitation(token: string) {
    const followUp = await this.prisma.reviewFollowUp.findUnique({
      where: { reviewToken: token },
      include: {
        order: {
          include: {
            items: {
              include: {
                product: {
                  select: {
                    slug: true,
                    images: {
                      orderBy: { position: "asc" },
                      take: 1,
                    },
                  },
                },
                review: true,
              },
              orderBy: { id: "asc" },
            },
          },
        },
      },
    });

    if (!followUp || followUp.channel !== "EMAIL") {
      throw new NotFoundException("Review invitation not found");
    }
    if (followUp.order.status !== "DELIVERED") {
      throw new BadRequestException("This order is not eligible for review yet");
    }

    const address = (decodeJson(followUp.order.shippingAddress) ?? {}) as Record<string, unknown>;
    const reviewerName = [address.firstName, address.lastName]
      .filter((value) => typeof value === "string" && value.trim())
      .join(" ")
      .trim();

    const mediaMap = await this.reviewMediaMap(
      followUp.order.items.map((item) => item.review?.id).filter((id): id is string => Boolean(id)),
    );

    return {
      orderNumber: followUp.order.orderNumber,
      reviewerName: reviewerName || "HIDI Customer",
      completedAt: followUp.completedAt,
      items: followUp.order.items.map((item) => ({
        orderItemId: item.id,
        productId: item.productId,
        productName: item.productName,
        productSlug: item.product.slug,
        imageUrl: item.product.images[0]?.url ?? null,
        size: item.size,
        color: item.color,
        quantity: item.quantity,
        reviewed: Boolean(item.review),
        review: item.review
          ? {
              rating: item.review.rating,
              title: item.review.title,
              body: item.review.body,
              media: mediaMap.get(item.review.id) ?? [],
              createdAt: item.review.createdAt,
            }
          : null,
      })),
    };
  }

  async submit(
    token: string,
    input: {
      orderItemId?: string;
      rating?: number;
      title?: string;
      body?: string;
      reviewerName?: string;
      media?: unknown;
    },
  ) {
    const followUp = await this.prisma.reviewFollowUp.findUnique({
      where: { reviewToken: token },
      include: {
        order: {
          include: {
            items: {
              include: {
                review: true,
              },
            },
          },
        },
      },
    });

    if (!followUp || followUp.channel !== "EMAIL") {
      throw new NotFoundException("Review invitation not found");
    }
    if (followUp.order.status !== "DELIVERED") {
      throw new BadRequestException("This order is not eligible for review yet");
    }

    const orderItemId = String(input.orderItemId ?? "").trim();
    const item = followUp.order.items.find((candidate) => candidate.id === orderItemId);
    if (!item) throw new BadRequestException("This product is not part of the reviewed order");
    if (item.review) throw new BadRequestException("This product has already been reviewed");

    const rating = Number(input.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException("Rating must be between 1 and 5");
    }

    const body = String(input.body ?? "").trim();
    if (body.length < 10 || body.length > 2000) {
      throw new BadRequestException("Review must be between 10 and 2000 characters");
    }

    const title = String(input.title ?? "").trim().slice(0, 120) || null;
    const reviewerName = String(input.reviewerName ?? "").trim().slice(0, 80) || "HIDI Customer";
    const media = sanitizeReviewMedia(input.media);

    const review = await this.prisma.productReview.create({
      data: {
        productId: item.productId,
        orderId: followUp.order.id,
        orderItemId: item.id,
        rating,
        title,
        body,
        reviewerName,
        verifiedPurchase: true,
        published: true,
      },
    });
    await this.attachReviewMedia(followUp.order.id, review.id, null, media);

    const reviewedCount = await this.prisma.productReview.count({
      where: { orderId: followUp.order.id },
    });

    if (reviewedCount >= followUp.order.items.length) {
      await this.prisma.reviewFollowUp.update({
        where: { id: followUp.id },
        data: { completedAt: new Date() },
      });
    }
    this.featuredCache.clear();

    return {
      id: review.id,
      rating: review.rating,
      title: review.title,
      body: review.body,
      reviewerName: review.reviewerName,
      verifiedPurchase: review.verifiedPurchase,
      media,
      createdAt: review.createdAt,
    };
  }

  async submitAccountReview(
    userId: string,
    orderNumber: string,
    orderItemId: string,
    input: {
      rating?: unknown;
      title?: unknown;
      body?: unknown;
      media?: unknown;
    },
  ) {
    const item = await this.prisma.orderItem.findFirst({
      where: {
        id: orderItemId,
        order: { orderNumber, userId },
      },
      include: {
        review: true,
        order: {
          select: {
            id: true,
            status: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });

    if (!item) throw new NotFoundException("Order item not found");
    if (item.order.status !== "DELIVERED") {
      throw new BadRequestException("Reviews are available after delivery");
    }
    if (item.review) throw new BadRequestException("This product has already been reviewed");

    const rating = Number(input.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException("Rating must be between 1 and 5");
    }

    const body = String(input.body ?? "").trim();
    if (body.length < 10 || body.length > 2000) {
      throw new BadRequestException("Review must be between 10 and 2000 characters");
    }

    const title = String(input.title ?? "").trim().slice(0, 120) || null;
    const media = sanitizeReviewMedia(input.media);
    const reviewerName = [
      item.order.user?.firstName,
      item.order.user?.lastName,
    ].filter((value): value is string => Boolean(value?.trim())).join(" ").trim() || "HIDI Customer";

    const review = await this.prisma.productReview.create({
      data: {
        productId: item.productId,
        orderId: item.order.id,
        orderItemId: item.id,
        rating,
        title,
        body,
        reviewerName,
        verifiedPurchase: true,
        published: true,
      },
    });
    await this.attachReviewMedia(item.order.id, review.id, userId, media);

    const [reviewedCount, orderItemCount] = await Promise.all([
      this.prisma.productReview.count({ where: { orderId: item.order.id } }),
      this.prisma.orderItem.count({ where: { orderId: item.order.id } }),
    ]);

    if (reviewedCount >= orderItemCount) {
      await this.prisma.reviewFollowUp.updateMany({
        where: { orderId: item.order.id },
        data: { completedAt: new Date() },
      });
    }
    this.featuredCache.clear();

    return {
      id: review.id,
      rating: review.rating,
      title: review.title,
      body: review.body,
      reviewerName: review.reviewerName,
      verifiedPurchase: review.verifiedPurchase,
      media,
      createdAt: review.createdAt,
    };
  }

  async productReviews(productId: string) {
    const [reviews, aggregate, verifiedReviewCount, distributionRows] = await Promise.all([
      this.prisma.productReview.findMany({
        where: { productId, published: true },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          rating: true,
          title: true,
          body: true,
          reviewerName: true,
          verifiedPurchase: true,
          createdAt: true,
        },
      }),
      this.prisma.productReview.aggregate({
        where: { productId, published: true },
        _avg: { rating: true },
        _count: { rating: true },
      }),
      this.prisma.productReview.count({
        where: { productId, published: true, verifiedPurchase: true },
      }),
      this.prisma.productReview.groupBy({
        by: ["rating"],
        where: { productId, published: true },
        _count: { rating: true },
      }),
    ]);

    const ratingDistribution: Record<1 | 2 | 3 | 4 | 5, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };
    for (const row of distributionRows) {
      if (row.rating >= 1 && row.rating <= 5) {
        ratingDistribution[row.rating as 1 | 2 | 3 | 4 | 5] = row._count.rating;
      }
    }

    const mediaMap = await this.reviewMediaMap(reviews.map((row) => row.id));

    return {
      averageRating: aggregate._avg.rating ?? 0,
      reviewCount: aggregate._count.rating,
      verifiedReviewCount,
      ratingDistribution,
      reviews: reviews.map((row) => ({
        ...row,
        media: mediaMap.get(row.id) ?? [],
      })),
    };
  }

  async featuredReviews(limit = 8) {
    const safeLimit = Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 16) : 8;
    const cached = this.featuredCache.get(safeLimit);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data as {
        averageRating: number;
        reviewCount: number;
        verifiedReviewCount: number;
        reviews: Array<{
          id: string;
          rating: number;
          title: string | null;
          body: string;
          reviewerName: string;
          verifiedPurchase: boolean;
          media: ReviewMediaItem[];
          createdAt: Date;
          product: { id: string; slug: string; name: string; imageUrl: string | null; imageAlt: string };
        }>;
      };
    }
    const where = { published: true, product: { is: { status: "ACTIVE" } } } as const;
    const [rows, aggregate, verifiedReviewCount] = await Promise.all([
      this.prisma.productReview.findMany({
        where,
        orderBy: [{ verifiedPurchase: "desc" }, { createdAt: "desc" }],
        take: safeLimit,
        select: {
          id: true,
          rating: true,
          title: true,
          body: true,
          reviewerName: true,
          verifiedPurchase: true,
          createdAt: true,
          product: {
            select: {
              id: true,
              slug: true,
              name: true,
              images: {
                orderBy: { position: "asc" },
                take: 4,
                select: { url: true, alt: true },
              },
              variants: {
                where: { active: true },
                take: 1,
                select: {
                  images: {
                    orderBy: { position: "asc" },
                    take: 4,
                    select: { url: true, alt: true },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.productReview.aggregate({
        where,
        _avg: { rating: true },
        _count: { rating: true },
      }),
      this.prisma.productReview.count({
        where: { ...where, verifiedPurchase: true },
      }),
    ]);

    const featuredMediaMap = await this.reviewMediaMap(rows.map((row) => row.id));

    const result = {
      averageRating: aggregate._avg.rating ?? 0,
      reviewCount: aggregate._count.rating,
      verifiedReviewCount,
      reviews: rows.map((row) => {
        const media = [...row.product.images, ...(row.product.variants?.[0]?.images ?? [])];
        const photo = media.find((img) => !/\.(?:mp4|webm|mov)(?:[?#].*)?$/i.test(img.url));
        return {
          id: row.id,
          rating: row.rating,
          title: row.title,
          body: row.body,
          reviewerName: row.reviewerName,
          verifiedPurchase: row.verifiedPurchase,
          media: featuredMediaMap.get(row.id) ?? [],
          createdAt: row.createdAt,
          product: {
            id: row.product.id,
            slug: row.product.slug,
            name: row.product.name,
            imageUrl: photo?.url ?? null,
            imageAlt: photo?.alt ?? row.product.name,
          },
        };
      }),
    };
    if (this.featuredCache.size > 16) this.featuredCache.clear();
    this.featuredCache.set(safeLimit, { data: result, expiresAt: Date.now() + 30_000 });
    return result;
  }
}

