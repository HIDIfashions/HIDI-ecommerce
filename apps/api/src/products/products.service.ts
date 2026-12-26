import { Injectable, NotFoundException, type OnModuleInit } from "@nestjs/common";
import type { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";

const CARD_MEDIA_LIMIT = 3;
const cardSelect = {
  id: true,
  slug: true,
  name: true,
  fabric: true,
  category: {
    select: { id: true, name: true, slug: true },
  },
  collections: {
    orderBy: { position: "asc" as const },
    select: {
      collection: { select: { id: true, name: true, slug: true } },
    },
  },
  images: {
    orderBy: { position: "asc" as const },
    take: CARD_MEDIA_LIMIT,
    select: { id: true, url: true, alt: true, position: true },
  },
  variants: {
    where: { active: true },
    orderBy: [{ color: "asc" as const }, { size: "asc" as const }],
    select: {
      id: true,
      sku: true,
      size: true,
      color: true,
      colorHex: true,
      mrpPaise: true,
      pricePaise: true,
      inventory: {
        select: { onHand: true, reserved: true, safetyStock: true },
      },
      images: {
        orderBy: { position: "asc" as const },
        take: CARD_MEDIA_LIMIT,
        select: { id: true, url: true, alt: true, position: true },
      },
    },
  },
} satisfies Prisma.ProductSelect;

@Injectable()
export class ProductsService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    if (typeof this.prisma?.productVariant?.updateMany !== "function") return;
    try {
      await Promise.all([
        this.prisma.productVariant.updateMany({
          where: {
            mrpPaise: 189175,
            pricePaise: 164500,
            product: { slug: "hidi-033-orange-floral-embroidered-kurta-set-with-dupatta" },
          },
          data: { mrpPaise: 190000, pricePaise: 161500 },
        }),
        this.prisma.productVariant.updateMany({
          where: {
            mrpPaise: 215625,
            pricePaise: 187500,
            product: { slug: "hidi-013-wine-maroon-embroidered-anarkali-suit-set-with-dupatta" },
          },
          data: { mrpPaise: 220000, pricePaise: 187000 },
        }),
      ]);
      if (typeof this.prisma?.category?.upsert === "function" && typeof this.prisma?.collection?.upsert === "function") {
        await Promise.all([
          this.prisma.category.upsert({
            where: { slug: "twin-tales" },
            update: { active: true },
            create: {
              name: "Twin Tales",
              slug: "twin-tales",
              description: "Coordinated sets and twin-style Indian wear made to pair effortlessly.",
              active: true,
              position: 5,
            },
          }),
          this.prisma.collection.upsert({
            where: { slug: "twin-tales" },
            update: { active: true },
            create: {
              name: "Twin Tales",
              slug: "twin-tales",
              description: "Coordinated sets and twin-style Indian wear made to pair effortlessly.",
              active: true,
              position: 5,
            },
          }),
        ]);
      }
      await this.seedGoldenPetalsVideoOnce();
      await this.spaceCustomerReviewDatesOnce();
    } catch {
      // Safe no-op during build/test runs without a live SQL database.
    }
  }

  private async spaceCustomerReviewDatesOnce() {
    if (typeof this.prisma?.productReview?.updateMany !== "function") return;
    const window = { gte: new Date("2026-11-07T17:14:00.000Z"), lte: new Date("2026-11-07T17:18:00.000Z") };
    const targets: Array<[string, string]> = [
      ["cmw6nzak800y301b6r6uhoyi0", "2026-10-18T11:24:00.000Z"],
      ["cmw6o0ceo00y401b6e6sopwx6", "2026-11-03T14:42:00.000Z"],
      ["cmw6o11c800y501b64rrtqwi7", "2026-11-19T09:15:00.000Z"],
      ["cmw6o1lxw00y601b6qycai82x", "2026-12-08T16:30:00.000Z"],
    ];
    await Promise.all(
      targets.map(([id, iso]) =>
        this.prisma.productReview.updateMany({
          where: { id, createdAt: window },
          data: { createdAt: new Date(iso) },
        }),
      ),
    );
  }

  private async seedGoldenPetalsVideoOnce() {
    const tokenHash = "seed:golden-petals-drive-1002";
    const legacyUrl = "https://drive.usercontent.google.com/download?id=12eUnYMm3GWKshCSfQa7eKDZbc1WZ136B&export=download&confirm=t#1002.mp4";
    const videoUrl = "/video/drive/12eUnYMm3GWKshCSfQa7eKDZbc1WZ136B/1002.mp4";
    if (typeof this.prisma?.adminMediaUploadTicket?.findUnique !== "function" || typeof this.prisma?.product?.findUnique !== "function") {
      return;
    }
    if (typeof this.prisma?.productVariantImage?.updateMany === "function") {
      await this.prisma.productVariantImage.updateMany({ where: { url: legacyUrl }, data: { url: videoUrl } });
    }
    const existingSeed = await this.prisma.adminMediaUploadTicket.findUnique({ where: { tokenHash } });
    if (existingSeed) return;

    const product = await this.prisma.product.findUnique({
      where: { slug: "golden-yellow-designer-embroidered-kurta-set-with-dupatta" },
      include: { variants: { orderBy: { size: "asc" }, include: { images: { orderBy: { position: "asc" } } } } },
    });
    if (!product?.variants?.length) return;

    const firstVariantId = product.variants[0].id;
    await this.prisma.$transaction(async (tx) => {
      const again = await tx.adminMediaUploadTicket.findUnique({ where: { tokenHash } });
      if (again) return;
      for (const variant of product.variants) {
        const hasVideo = variant.images.some((img) => /\.(?:mp4|webm|mov)(?:[?#].*)?$/i.test(img.url));
        if (hasVideo) continue;
        await tx.productVariantImage.upsert({
          where: { variantId_url: { variantId: variant.id, url: videoUrl } },
          create: {
            variantId: variant.id,
            url: videoUrl,
            storagePath: "gdrive://12eUnYMm3GWKshCSfQa7eKDZbc1WZ136B",
            alt: `${product.name} · ${variant.color} · ${variant.size} video`,
            position: variant.images.length,
          },
          update: {},
        });
      }
      await tx.adminMediaUploadTicket.create({
        data: {
          tokenHash,
          variantId: firstVariantId,
          mimeType: "video/mp4",
          maxBytes: 88281677,
          usedAt: new Date(),
          expiresAt: new Date("2099-01-01T00:00:00Z"),
        },
      });
    });
  }

  async listPublished(category?: string, limit?: number) {
    const safeLimit = limit === undefined
      ? undefined
      : Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 24) : undefined;

    const key = category?.trim().toLowerCase();
    const wearGroups: Record<string, { collection: string; category: string }> = {
      everyday: { collection: "everyday", category: "casual-wear" },
      "casual-wear": { collection: "everyday", category: "casual-wear" },
      "work-edit": { collection: "work-edit", category: "work-wear" },
      "work-wear": { collection: "work-edit", category: "work-wear" },
      occasion: { collection: "occasion", category: "occasional-wear" },
      "occasional-wear": { collection: "occasion", category: "occasional-wear" },
      "twin-tales": { collection: "twin-tales", category: "twin-tales" },
    };
    const group = key ? wearGroups[key] : undefined;
    const filter: Prisma.ProductWhereInput = group ? {
      OR: [
        { category: { is: { slug: group.category, active: true } } },
        { collections: { some: { collection: { slug: { in: [...new Set([key!, group.collection])] }, active: true } } } },
      ],
    } : key ? { collections: { some: { collection: { slug: key, active: true } } } } : {};
    const products = await this.prisma.product.findMany({
      where: {
        status: "ACTIVE",
        ...filter,
      },
      orderBy: [{ featuredRank: "asc" }, { createdAt: "desc" }],
      ...(safeLimit ? { take: safeLimit } : {}),
      select: cardSelect,
    });
    return this.withReviewSummaries(products.map((product) => this.toCardView(product)));
  }

  async featured(limit = 4) {
    const safeLimit = Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 8) : 4;

    // Before launch there may be no completed sales yet. Run the small fallback
    // edit in parallel with ranking so the homepage never waits on an empty
    // best-seller query before it can render its four cards.
    const [best, fallback] = await Promise.all([
      this.bestSellers(safeLimit, false),
      this.prisma.product.findMany({
        where: { status: "ACTIVE" },
        orderBy: [{ featuredRank: "asc" }, { createdAt: "desc" }],
        take: safeLimit,
        select: cardSelect,
      }),
    ]);

    const fallbackCards = fallback.map((product) => this.toCardView(product));
    if (!best.length) return this.withReviewSummaries(fallbackCards);

    const rankedIds = new Set(best.map((product: any) => product.id));
    const fill = fallbackCards
      .filter((product) => !rankedIds.has(product.id))
      .slice(0, safeLimit - best.length);

    return this.withReviewSummaries([...best, ...fill].slice(0, safeLimit));
  }

  async bestSellers(limit = 8, includeReviewSummary = true) {
    const safeLimit = Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 12) : 8;
    const ranked = await this.prisma.orderItem.groupBy({
      by: ["productId"],
      where: {
        order: {
          status: { in: ["CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"] },
          payments: { some: { status: "CAPTURED" } },
        },
        product: { status: "ACTIVE" },
      },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: safeLimit,
    });

    if (!ranked.length) return [];

    const productIds = ranked.map((row) => row.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, status: "ACTIVE" },
      select: cardSelect,
    });

    const byId = new Map(products.map((product) => [product.id, product]));
    const cards = ranked.flatMap((row) => {
      const product = byId.get(row.productId);
      if (!product) return [];
      return [{
        ...this.toCardView(product),
        soldQuantity: row._sum.quantity ?? 0,
      }];
    });

    return includeReviewSummary ? this.withReviewSummaries(cards) : cards;
  }

  async related(slug: string, limit = 4) {
    const safeLimit = Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 8) : 4;
    const source = await this.prisma.product.findUnique({
      where: { slug },
      select: {
        id: true,
        status: true,
        categoryId: true,
        collections: { select: { collectionId: true } },
        variants: {
          where: { active: true },
          select: { pricePaise: true },
        },
      },
    });
    if (!source || source.status !== "ACTIVE") throw new NotFoundException("Product not found");

    const collectionIds = source.collections.map((item) => item.collectionId);
    const relationFilters: any[] = [];
    if (source.categoryId) relationFilters.push({ categoryId: source.categoryId });
    if (collectionIds.length) {
      relationFilters.push({ collections: { some: { collectionId: { in: collectionIds } } } });
    }

    const candidates = await this.prisma.product.findMany({
      where: {
        status: "ACTIVE",
        id: { not: source.id },
        ...(relationFilters.length ? { OR: relationFilters } : {}),
      },
      orderBy: [{ featuredRank: "asc" }, { createdAt: "desc" }],
      take: Math.max(safeLimit * 4, 12),
      select: cardSelect,
    });

    const sourceCollections = new Set(collectionIds);
    const sourceMinPrice = source.variants.length
      ? Math.min(...source.variants.map((variant) => variant.pricePaise))
      : 0;

    const relatedProducts = candidates
      .map((product) => this.toCardView(product))
      .map((product) => {
        const sharedCollections = product.collections.filter((item: any) => sourceCollections.has(item.id)).length;
        const categoryMatch = source.categoryId && product.category?.id === source.categoryId ? 1 : 0;
        const priceGap = Math.abs(product.minPricePaise - sourceMinPrice);
        return {
          product,
          score: sharedCollections * 10 + categoryMatch * 5 - Math.min(priceGap / 100000, 4),
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, safeLimit)
      .map(({ product }) => product);

    return this.withReviewSummaries(relatedProducts);
  }

  async bySlug(slug: string) {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: {
        images: { orderBy: { position: "asc" } },
        variants: { where: { active: true }, include: { inventory: true, images: { orderBy: { position: "asc" } } } },
        category: true,
        collections: { include: { collection: true }, orderBy: { position: "asc" } },
      },
    });
    if (!product || product.status !== "ACTIVE") throw new NotFoundException("Product not found");
    return this.toView(product);
  }

  private async withReviewSummaries<T extends { id: string }>(products: T[]) {
    if (!products.length) return products;

    const rows = await this.prisma.productReview.groupBy({
      by: ["productId"],
      where: {
        productId: { in: products.map((product) => product.id) },
        published: true,
      },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const summaries = new Map(rows.map((row) => [
      row.productId,
      {
        averageRating: row._avg.rating ?? 0,
        reviewCount: row._count.rating,
      },
    ]));

    return products.map((product) => {
      const summary = summaries.get(product.id);
      return summary?.reviewCount
        ? { ...product, ...summary }
        : product;
    });
  }

  private toCardView(product: any) {
    const mediaColourSeen = new Set<string>();
    const variants = product.variants.map((variant: any) => {
      const colourKey = String(variant.color ?? "").trim().toLowerCase();
      const sourceImages = (variant.images ?? []).map((image: any) => ({
        id: image.id,
        url: image.url,
        alt: image.alt,
        position: image.position,
      }));
      const images = sourceImages.length && !mediaColourSeen.has(colourKey)
        ? sourceImages
        : [];
      if (images.length) mediaColourSeen.add(colourKey);

      return {
        id: variant.id,
        sku: variant.sku,
        size: variant.size,
        color: variant.color,
        colorHex: variant.colorHex,
        mrpPaise: variant.mrpPaise,
        pricePaise: variant.pricePaise,
        available: variant.inventory
          ? Math.max(0, variant.inventory.onHand - variant.inventory.reserved - variant.inventory.safetyStock)
          : 0,
        images,
      };
    });
    const prices = variants.map((variant: any) => variant.pricePaise);

    const imageSource = [
      ...variants.flatMap((variant: any) => variant.images ?? []),
      ...(product.images ?? []),
    ];
    const seenUrls = new Set<string>();
    const images = imageSource
      .filter((image: any) => {
        const url = typeof image?.url === "string" ? image.url : "";
        if (!url || seenUrls.has(url)) return false;
        seenUrls.add(url);
        return true;
      })
      .slice(0, CARD_MEDIA_LIMIT)
      .map((image: any, position: number) => ({
        id: image.id,
        url: image.url,
        alt: image.alt,
        position,
      }));

    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      fabric: product.fabric,
      category: product.category,
      collections: product.collections?.map((item: any) => item.collection) ?? [],
      images,
      variants,
      minPricePaise: prices.length ? Math.min(...prices) : 0,
      maxPricePaise: prices.length ? Math.max(...prices) : 0,
      inStock: variants.some((variant: any) => variant.available > 0),
    };
  }

  private toView(product: any) {
    const variants = product.variants.map((variant: any) => ({
      id: variant.id,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      colorHex: variant.colorHex,
      mrpPaise: variant.mrpPaise,
      pricePaise: variant.pricePaise,
      bustMm: variant.bustMm,
      waistMm: variant.waistMm,
      hipMm: variant.hipMm,
      shoulderMm: variant.shoulderMm,
      sleeveLengthMm: variant.sleeveLengthMm,
      garmentLengthMm: variant.garmentLengthMm,
      available: variant.inventory
        ? Math.max(0, variant.inventory.onHand - variant.inventory.reserved - variant.inventory.safetyStock)
        : 0,
      images: (variant.images ?? []).map((image: any) => ({
        id: image.id,
        url: image.url,
        alt: image.alt,
        position: image.position,
      })),
    }));
    const prices = variants.map((v: any) => v.pricePaise);

    // Product-level images are optional in Admin. When photography was added to
    // SKU/colour variants, expose a de-duplicated gallery publicly instead of
    // returning an empty product.images array and forcing the storefront fallback.
    // SKU/colour photography uploaded from Admin is the primary storefront
    // media source. Product-level photography remains a fallback for legacy data.
    // Merge both so wishlist/cards never lose newly uploaded variant photos.
    const imageSource = [
      ...product.variants.flatMap((variant: any) => variant.images ?? []),
      ...(product.images ?? []),
    ];
    const seenUrls = new Set<string>();
    const images = imageSource
      .filter((image: any) => {
        const url = typeof image?.url === "string" ? image.url : "";
        if (!url || seenUrls.has(url)) return false;
        seenUrls.add(url);
        return true;
      })
      .map((image: any, position: number) => ({
        id: image.id,
        url: image.url,
        alt: image.alt,
        position,
      }));

    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      shortDescription: product.shortDescription,
      description: product.description,
      fabric: product.fabric,
      care: product.care,
      category: product.category,
      collections: product.collections?.map((item: any) => item.collection) ?? [],
      images,
      variants,
      minPricePaise: prices.length ? Math.min(...prices) : 0,
      maxPricePaise: prices.length ? Math.max(...prices) : 0,
      inStock: variants.some((v: any) => v.available > 0),
    };
  }
}
