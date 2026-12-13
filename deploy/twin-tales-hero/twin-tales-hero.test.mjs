import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { patchLandingBundle, patchLandingHtml, patchRuntime } from "./patch-runtime.mjs";
import { patchAccountService, patchAdminService, patchCartsService, patchCheckoutService, patchProductsService } from "./patch-api.mjs";

const SAMPLE_BUNDLE =
  'const paths=Object.freeze({"casual-wear":"/collections/casual-wear","work-wear":"/collections/work-wear","occasional-wear":"/collections/occasional-wear","ananyas-pick":"/collections/ananyas-pick"});' +
  'function Nav(){return H.jsxs("div",{children:[H.jsx("h2",{id:"dialog-title",className:"campaign-menu-title",children:"The world of HIDI."}),H.jsxs("nav",{className:"campaign-panel-nav","aria-label":"Explore HIDI",children:[H.jsxs("a",{href:"/collections/casual-wear",children:["Daily Dose ",H.jsx(ie,{name:"arrow"})]}),H.jsxs("a",{href:"/collections/work-wear",children:["Chill Vibes ",H.jsx(ie,{name:"arrow"})]}),H.jsxs("a",{href:"/collections/occasional-wear",children:["Pretty Little Plans ",H.jsx(ie,{name:"arrow"})]}),H.jsxs("a",{href:"/collections/ananyas-pick",children:["Ananya\\u2019s Closet ",H.jsx(ie,{name:"arrow"})]})]}),H.jsxs("div",{className:"campaign-panel-links"})]})} ' +
  'function Foot(){return H.jsxs("div",{className:"footer-column",children:[H.jsx("h3",{children:"Collections"}),H.jsx("a",{...HidiSeoLinkProps("/collections/casual-wear",()=>o("casual-wear")),children:"Daily Dose"}),H.jsx("a",{...HidiSeoLinkProps("/collections/work-wear",()=>o("work-wear")),children:"Chill Vibes"}),H.jsx("a",{...HidiSeoLinkProps("/collections/occasional-wear",()=>o("occasional-wear")),children:"Pretty Little Plans"}),H.jsx("a",{...HidiSeoLinkProps("/collections/ananyas-pick",()=>o("ananyas-pick")),children:"Ananya’s Closet"})]})}';

const SAMPLE_HTML =
  '<!doctype html><html><head><link rel="modulepreload" href="/assets/index-87b29da8ed7b268b.js"><script type="module" crossorigin src="/assets/index-87b29da8ed7b268b.js"></script><style data-hidi-hero-image-fit>.hero-media:has(img.hero-live-media[data-hero-image-fit="contain"]){background:#f7f3ed}</style></head><body></body></html>';

test("patchLandingBundle adds Twin Tales route, menu drawer link, and footer link idempotently", () => {
  const once = patchLandingBundle(SAMPLE_BUNDLE);
  assert.match(once, /"twin-tales":"\/collections\/twin-tales"\}/);
  assert.match(once, /href:"\/collections\/twin-tales",children:\["Twin Tales ",H\.jsx\(ie,\{name:"arrow"\}\)\]/);
  assert.match(once, /HidiSeoLinkProps\("\/collections\/twin-tales",\(\)=>o\("twin-tales"\)\),children:"Twin Tales"/);
  assert.equal(patchLandingBundle(once), once);
});

test("patchLandingHtml replaces hero fit CSS cleanly and updates bundle reference", () => {
  const html = patchLandingHtml(SAMPLE_HTML, "/assets/index-87b29da8ed7b268b.js", "/assets/index-deadbeef12345678.js");
  assert.match(html, /min-height:0/);
  assert.match(html, /height:auto !important;max-height:none !important;aspect-ratio:auto !important;object-fit:contain/);
  assert.match(html, /padding-top:var\(--header-height,72px\)/);
  assert.match(html, /\/assets\/index-deadbeef12345678\.js/);
  assert.equal(html.includes("87b29da8ed7b268b"), false);
});

test("patchRuntime outputs hashed bundle and updated html cleanly", () => {
  const root = mkdtempSync(join(tmpdir(), "hidi-twin-hero-"));
  try {
    const base = join(root, "base");
    const overlay = join(root, "overlay");
    mkdirSync(join(base, "dist/assets"), { recursive: true });
    writeFileSync(join(base, "dist/index.html"), SAMPLE_HTML, "utf8");
    writeFileSync(join(base, "dist/assets/index-87b29da8ed7b268b.js"), SAMPLE_BUNDLE, "utf8");

    const plan = patchRuntime(base, overlay);
    assert.equal(plan.passed, true);
    assert.equal(plan.allowedFiles.length, 2);
    const outHtml = readFileSync(join(overlay, "dist/index.html"), "utf8");
    assert(outHtml.includes(plan.newBundlePath));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const SAMPLE_CARTS_JS =
  'import { shippingQuote } from "../checkout/shipping-policy.js";\n' +
  'function f(cart, sessionId) {\n' +
  '  if (!cart) return { id: null, sessionId, currency: "INR", items: [], itemCount: 0, subtotalPaise: 0, ...shippingQuote(0) };\n' +
  '  const subtotalPaise = 1000;\n' +
  '  return { id: cart.id, subtotalPaise, ...shippingQuote(subtotalPaise) };\n' +
  '}\n';

const SAMPLE_CHECKOUT_JS =
  'import { shippingQuote } from "./shipping-policy.js";\n' +
  'async function p() {\n' +
  '  const hidiPricing = await applyChoice(tx, cart, subtotalPaise, hidiPromotion);\n' +
  '  const { shippingPaise, totalPaise, discountPaise } = hidiPricing;\n' +
  '  subtotalPaise = hidiPricing.subtotalPaise;\n' +
  '  const created = { data: { userId, subtotalPaise, discountPaise, notes: hidiPricing.snapshot ? JSON.stringify({ hidiOffer: hidiPricing.snapshot }) : null, shippingPaise, totalPaise } };\n' +
  '}\n' +
  'function o(order) { return { orderNumber: order.orderNumber, createdAt: order.createdAt, totalPaise: order.totalPaise }; }\n' +
  'function c(order) { return { subtotalPaise: order.subtotalPaise, shippingPaise: order.shippingPaise, taxPaise: order.taxPaise, totalPaise: order.totalPaise }; }\n' +
  'function v(order) { return { subtotalPaise: order.subtotalPaise, discountPaise: order.discountPaise || 0, shippingPaise: order.shippingPaise ?? 0, totalPaise: order.totalPaise }; }\n';

const SAMPLE_ACCOUNT_JS =
  'import { ReviewsService } from "../reviews/reviews.service.js";\n' +
  'const x = { subtotalPaise: order.subtotalPaise, discountPaise: order.discountPaise, shippingPaise: order.shippingPaise, taxPaise: order.taxPaise };\n';

const SAMPLE_ADMIN_JS =
  'import { appendOrderAudit } from "../audit/order-audit.js";\n' +
  'const x = { subtotalPaise: order.subtotalPaise, shippingPaise: order.shippingPaise, discountPaise: order.discountPaise, taxPaise: order.taxPaise };\n';

test("patch-api helpers inject silver-coin-gift imports and fields idempotently", () => {
  const c1 = patchCartsService(SAMPLE_CARTS_JS);
  assert.match(c1, /silverCoinGift: qualifyingSilverCoinGift\(subtotalPaise\)/);
  assert.equal(patchCartsService(c1), c1);

  const ch1 = patchCheckoutService(SAMPLE_CHECKOUT_JS);
  assert.match(ch1, /const silverCoinGift = qualifyingSilverCoinGift\(subtotalPaise, discountPaise\);/);
  assert.match(ch1, /encodeOrderGiftNotes\(\{ hidiOffer: hidiPricing\.snapshot, silverCoinGift \}\)/);
  assert.equal(ch1.match(/parseSilverCoinGiftFromNotes\(order\.notes\)/g)?.length, 3);
  assert.equal(patchCheckoutService(ch1), ch1);

  const a1 = patchAccountService(SAMPLE_ACCOUNT_JS);
  assert.match(a1, /silverCoinGift: parseSilverCoinGiftFromNotes\(order\.notes\)/);
  assert.equal(patchAccountService(a1), a1);

  const ad1 = patchAdminService(SAMPLE_ADMIN_JS);
  assert.match(ad1, /silverCoinGift: parseSilverCoinGiftFromNotes\(order\.notes\)/);
  assert.equal(patchAdminService(ad1), ad1);

  const pr1 = patchProductsService('class ProductsService { constructor(prisma) { this.prisma = prisma; } }');
  assert.match(pr1, /mrpPaise: 190000, pricePaise: 161500/);
  assert.match(pr1, /mrpPaise: 220000, pricePaise: 187000/);
  assert.equal(patchProductsService(pr1), pr1);
});

