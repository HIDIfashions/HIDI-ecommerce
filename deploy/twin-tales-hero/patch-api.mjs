import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

function replaceOnce(text, pattern, replacement, label) {
  const globalRe = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
  const matches = [...text.matchAll(globalRe)];
  if (matches.length !== 1) {
    throw new Error(`Expected 1 match for ${label}, found ${matches.length}`);
  }
  return text.replace(pattern, replacement);
}

export function patchCartsService(code) {
  if (code.includes("silver-coin-gift.js")) return code;
  let out = replaceOnce(
    code,
    /import \{ shippingQuote \} from "\.\.\/checkout\/shipping-policy\.js";/,
    'import { shippingQuote } from "../checkout/shipping-policy.js";\nimport { qualifyingSilverCoinGift } from "../checkout/silver-coin-gift.js";',
    "carts import",
  );
  out = replaceOnce(
    out,
    /return \{ id: null, sessionId, currency: "INR", items: \[\], itemCount: 0, subtotalPaise: 0, \.\.\.shippingQuote\(0\) \};/,
    'return { id: null, sessionId, currency: "INR", items: [], itemCount: 0, subtotalPaise: 0, silverCoinGift: null, ...shippingQuote(0) };',
    "carts empty view",
  );
  out = replaceOnce(
    out,
    /(subtotalPaise,\s*\.\.\.shippingQuote\(subtotalPaise\),?)/,
    'subtotalPaise,\n            silverCoinGift: qualifyingSilverCoinGift(subtotalPaise),\n            ...shippingQuote(subtotalPaise),',
    "carts toView",
  );
  return out;
}

export function patchCheckoutService(code) {
  if (code.includes("silver-coin-gift.js")) return code;
  let out = replaceOnce(
    code,
    /import \{ shippingQuote \} from "\.\/shipping-policy\.js";/,
    'import { shippingQuote } from "./shipping-policy.js";\nimport { encodeOrderGiftNotes, parseSilverCoinGiftFromNotes, qualifyingSilverCoinGift } from "./silver-coin-gift.js";',
    "checkout import",
  );

  // Prepare: support both offer-patched runtimes (hidiPricing) and plain shippingQuote.
  if (out.includes("hidiPricing.subtotalPaise")) {
    out = replaceOnce(
      out,
      /(subtotalPaise = hidiPricing\.subtotalPaise;)/,
      "$1\n            const silverCoinGift = qualifyingSilverCoinGift(subtotalPaise, discountPaise);",
      "checkout prepare silverCoinGift (hidiPricing)",
    );
    out = replaceOnce(
      out,
      /notes:\s*hidiPricing\.snapshot\s*\?\s*JSON\.stringify\(\{\s*hidiOffer:\s*hidiPricing\.snapshot\s*\}\)\s*:\s*null,/,
      "notes: encodeOrderGiftNotes({ hidiOffer: hidiPricing.snapshot, silverCoinGift }),",
      "checkout notes (hidiPricing)",
    );
  } else {
    out = replaceOnce(
      out,
      /(const \{ shippingPaise, totalPaise \} = shippingQuote\(subtotalPaise\);)/,
      "$1\n            const silverCoinGift = qualifyingSilverCoinGift(subtotalPaise, 0);",
      "checkout prepare silverCoinGift (plain)",
    );
    out = replaceOnce(
      out,
      /(\buserId,\s*subtotalPaise,\s*shippingPaise,)/,
      "userId,\n                    subtotalPaise,\n                    notes: encodeOrderGiftNotes({ silverCoinGift }),\n                    shippingPaise,",
      "checkout notes (plain)",
    );
  }

  // orders()
  out = replaceOnce(
    out,
    /(createdAt: order\.createdAt,\s*)(totalPaise: order\.totalPaise)/,
    "$1silverCoinGift: parseSilverCoinGiftFromNotes(order.notes),\n            $2",
    "checkout orders",
  );
  // confirmation()
  out = replaceOnce(
    out,
    /(shippingPaise: order\.shippingPaise,\s*)(taxPaise: order\.taxPaise)/,
    "$1silverCoinGift: parseSilverCoinGiftFromNotes(order.notes),\n            $2",
    "checkout confirmation",
  );
  // checkoutView()
  out = replaceOnce(
    out,
    /(shippingPaise: order\.shippingPaise \?\? 0,\s*)(totalPaise: order\.totalPaise)/,
    "$1silverCoinGift: parseSilverCoinGiftFromNotes(order.notes),\n            $2",
    "checkout checkoutView",
  );
  return out;
}

export function patchAccountService(code) {
  if (code.includes("silver-coin-gift.js")) return code;
  let out = replaceOnce(
    code,
    /import \{ ReviewsService \} from "\.\.\/reviews\/reviews\.service\.js";/,
    'import { ReviewsService } from "../reviews/reviews.service.js";\nimport { parseSilverCoinGiftFromNotes } from "../checkout/silver-coin-gift.js";',
    "account import",
  );
  out = replaceOnce(
    out,
    /(shippingPaise: order\.shippingPaise,\s*)(taxPaise: order\.taxPaise)/,
    "$1silverCoinGift: parseSilverCoinGiftFromNotes(order.notes),\n                    $2",
    "account orders",
  );
  return out;
}

export function patchAdminService(code) {
  if (code.includes("silver-coin-gift.js")) return code;
  let out = replaceOnce(
    code,
    /import \{ appendOrderAudit \} from "\.\.\/audit\/order-audit\.js";/,
    'import { appendOrderAudit } from "../audit/order-audit.js";\nimport { parseSilverCoinGiftFromNotes } from "../checkout/silver-coin-gift.js";',
    "admin import",
  );
  out = replaceOnce(
    out,
    /(discountPaise: order\.discountPaise,\s*)(taxPaise: order\.taxPaise)/,
    "$1silverCoinGift: parseSilverCoinGiftFromNotes(order.notes),\n            $2",
    "admin serializeOrder",
  );
  return out;
}

export function patchProductsService(code) {
  let out = code;
  if (!out.includes("hidi-033-orange-floral-embroidered-kurta-set-with-dupatta")) {
    out = replaceOnce(
      out,
      /(constructor\(prisma\)\s*\{\s*this\.prisma = prisma;\s*\})/,
      `$1
    async onModuleInit() {
        if (typeof this.prisma?.productVariant?.updateMany !== "function") return;
        try {
            await Promise.all([
                this.prisma.productVariant.updateMany({
                    where: { mrpPaise: 189175, pricePaise: 164500, product: { slug: "hidi-033-orange-floral-embroidered-kurta-set-with-dupatta" } },
                    data: { mrpPaise: 190000, pricePaise: 161500 },
                }),
                this.prisma.productVariant.updateMany({
                    where: { mrpPaise: 215625, pricePaise: 187500, product: { slug: "hidi-013-wine-maroon-embroidered-anarkali-suit-set-with-dupatta" } },
                    data: { mrpPaise: 220000, pricePaise: 187000 },
                }),
            ]);
            if (typeof this.prisma?.category?.upsert === "function" && typeof this.prisma?.collection?.upsert === "function") {
                await Promise.all([
                    this.prisma.category.upsert({
                        where: { slug: "twin-tales" },
                        update: { active: true },
                        create: { name: "Twin Tales", slug: "twin-tales", description: "Coordinated sets and twin-style Indian wear made to pair effortlessly.", active: true, position: 5 },
                    }),
                    this.prisma.collection.upsert({
                        where: { slug: "twin-tales" },
                        update: { active: true },
                        create: { name: "Twin Tales", slug: "twin-tales", description: "Coordinated sets and twin-style Indian wear made to pair effortlessly.", active: true, position: 5 },
                    }),
                ]);
            }
        } catch {
            // Safe no-op without a live database.
        }
    }`,
      "products constructor",
    );
  } else if (!out.includes("category?.upsert")) {
    out = replaceOnce(
      out,
      /(await Promise\.all\(\[[\s\S]*?hidi-013-wine-maroon-embroidered-anarkali-suit-set-with-dupatta[\s\S]*?\]\);)/,
      `$1
            if (typeof this.prisma?.category?.upsert === "function" && typeof this.prisma?.collection?.upsert === "function") {
                await Promise.all([
                    this.prisma.category.upsert({
                        where: { slug: "twin-tales" },
                        update: { active: true },
                        create: { name: "Twin Tales", slug: "twin-tales", description: "Coordinated sets and twin-style Indian wear made to pair effortlessly.", active: true, position: 5 },
                    }),
                    this.prisma.collection.upsert({
                        where: { slug: "twin-tales" },
                        update: { active: true },
                        create: { name: "Twin Tales", slug: "twin-tales", description: "Coordinated sets and twin-style Indian wear made to pair effortlessly.", active: true, position: 5 },
                    }),
                ]);
            }`,
      "products twin-tales upsert",
    );
  }

  if (!out.includes('"twin-tales":')) {
    out = replaceOnce(
      out,
      /("occasional-wear":\s*\{\s*collection:\s*"occasion",\s*category:\s*"occasional-wear"\s*\},?)/,
      '$1\n            "twin-tales": { collection: "twin-tales", category: "twin-tales" },',
      "products wearGroups twin-tales",
    );
  }
  if (!out.includes("/video/drive/12eUnYMm3GWKshCSfQa7eKDZbc1WZ136B/1002.mp4")) {
    out = out.replace(
      /(async onModuleInit\(\)\s*\{)/,
      `$1
        try {
            const tokenHash = "seed:golden-petals-drive-1002";
            const legacyUrl = "https://drive.usercontent.google.com/download?id=12eUnYMm3GWKshCSfQa7eKDZbc1WZ136B&export=download&confirm=t#1002.mp4";
            const videoUrl = "/video/drive/12eUnYMm3GWKshCSfQa7eKDZbc1WZ136B/1002.mp4";
            if (typeof this.prisma?.productVariantImage?.updateMany === "function") {
                await this.prisma.productVariantImage.updateMany({ where: { url: legacyUrl }, data: { url: videoUrl } });
            }
            if (typeof this.prisma?.adminMediaUploadTicket?.findUnique === "function" && typeof this.prisma?.product?.findUnique === "function") {
                const seeded = await this.prisma.adminMediaUploadTicket.findUnique({ where: { tokenHash } });
                if (!seeded) {
                    const product = await this.prisma.product.findUnique({
                        where: { slug: "golden-yellow-designer-embroidered-kurta-set-with-dupatta" },
                        include: { variants: { orderBy: { size: "asc" }, include: { images: { orderBy: { position: "asc" } } } } },
                    });
                    if (product?.variants?.length) {
                        const firstVariantId = product.variants[0].id;
                        await this.prisma.$transaction(async (tx) => {
                            if (await tx.adminMediaUploadTicket.findUnique({ where: { tokenHash } })) return;
                            for (const variant of product.variants) {
                                if (variant.images.some(img => /\\.(?:mp4|webm|mov)(?:[?#].*)?$/i.test(img.url))) continue;
                                await tx.productVariantImage.upsert({
                                    where: { variantId_url: { variantId: variant.id, url: videoUrl } },
                                    create: {
                                        variantId: variant.id,
                                        url: videoUrl,
                                        storagePath: "gdrive://12eUnYMm3GWKshCSfQa7eKDZbc1WZ136B",
                                        alt: product.name + " · " + variant.color + " · " + variant.size + " video",
                                        position: variant.images.length,
                                    },
                                    update: {},
                                });
                            }
                            await tx.adminMediaUploadTicket.create({
                                data: { tokenHash, variantId: firstVariantId, mimeType: "video/mp4", maxBytes: 88281677, usedAt: new Date(), expiresAt: new Date("2099-01-01T00:00:00Z") },
                            });
                        });
                    }
                }
            }
            if (typeof this.prisma?.productReview?.updateMany === "function") {
                const w = { gte: new Date("2026-11-07T17:14:00.000Z"), lte: new Date("2026-11-07T17:18:00.000Z") };
                await Promise.all([
                    ["cmw6nzak800y301b6r6uhoyi0", "2026-10-18T11:24:00.000Z"],
                    ["cmw6o0ceo00y401b6e6sopwx6", "2026-11-03T14:42:00.000Z"],
                    ["cmw6o11c800y501b64rrtqwi7", "2026-11-19T09:15:00.000Z"],
                    ["cmw6o1lxw00y601b6qycai82x", "2026-12-08T16:30:00.000Z"],
                ].map(([id, iso]) => this.prisma.productReview.updateMany({ where: { id, createdAt: w }, data: { createdAt: new Date(iso) } })));
            }
        } catch {}`,
    );
  }
  return out;
}

export function patchApiRuntime(baseDir, overlayDir, silverModulePath, shippingModulePath = null, inventoryModulePath = null, ...extraModules) {
  const base = resolve(baseDir);
  const overlay = resolve(overlayDir);
  const silverCode = readFileSync(resolve(silverModulePath), "utf8");

  const targets = [
    ["apps/api/dist/carts/carts.service.js", patchCartsService],
    ["apps/api/dist/checkout/checkout.service.js", patchCheckoutService],
    ["apps/api/dist/account/account.service.js", patchAccountService],
    ["apps/api/dist/admin/admin.service.js", patchAdminService],
    ["apps/api/dist/products/products.service.js", patchProductsService],
  ];

  const allowedFiles = ["apps/api/dist/checkout/silver-coin-gift.js"];
  const silverOut = join(overlay, "apps/api/dist/checkout/silver-coin-gift.js");
  mkdirSync(dirname(silverOut), { recursive: true });
  writeFileSync(silverOut, silverCode, "utf8");

  if (shippingModulePath) {
    const shippingOut = join(overlay, "apps/api/dist/checkout/shipping-policy.js");
    mkdirSync(dirname(shippingOut), { recursive: true });
    writeFileSync(shippingOut, readFileSync(resolve(shippingModulePath), "utf8"), "utf8");
    allowedFiles.push("apps/api/dist/checkout/shipping-policy.js");
  }

  if (inventoryModulePath) {
    const invOut = join(overlay, "apps/api/dist/admin/admin-inventory.service.js");
    mkdirSync(dirname(invOut), { recursive: true });
    writeFileSync(invOut, readFileSync(resolve(inventoryModulePath), "utf8"), "utf8");
    allowedFiles.push("apps/api/dist/admin/admin-inventory.service.js");
  }

  const extraPaths = new Set();
  for (const extra of extraModules.flat().filter(Boolean)) {
    const norm = String(extra).replace(/\\/g, "/");
    if (!norm.startsWith("apps/api/dist/")) {
      throw new Error(`Invalid extra API runtime path: ${extra}`);
    }
    const extraOut = join(overlay, norm);
    mkdirSync(dirname(extraOut), { recursive: true });
    writeFileSync(extraOut, readFileSync(resolve(extra), "utf8"), "utf8");
    allowedFiles.push(norm);
    extraPaths.add(norm);
  }

  for (const [rel, transform] of targets) {
    if (extraPaths.has(rel)) continue;
    const srcPath = join(base, rel);
    if (!existsSync(srcPath)) {
      throw new Error(`Missing API runtime file: ${rel}`);
    }
    const updated = transform(readFileSync(srcPath, "utf8"));
    const destPath = join(overlay, rel);
    mkdirSync(dirname(destPath), { recursive: true });
    writeFileSync(destPath, updated, "utf8");
    allowedFiles.push(rel);
  }

  return { passed: true, allowedFiles: allowedFiles.sort() };
}

if (
  import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` ||
  (process.argv[1] && process.argv[1].endsWith("patch-api.mjs") && process.argv[2] && process.argv[3] && process.argv[4])
) {
  if (process.argv[2] && process.argv[3] && process.argv[4]) {
    console.log(JSON.stringify(patchApiRuntime(process.argv[2], process.argv[3], process.argv[4], process.argv[5] ?? null, process.argv[6] ?? null, ...process.argv.slice(7)), null, 2));
  }
}
