const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repo = (rel) => fs.readFileSync(path.resolve(__dirname, "..", rel), "utf8");

test("Twin Tales is wired across storefront navigation, routes, sitemap, and API seed", () => {
  assert.match(repo("apps/web/components/header.tsx"), /\["Twin Tales",\s*"\/collections\/twin-tales"\]/);
  assert.match(repo("apps/web/components/site-footer.tsx"), /href="\/collections\/twin-tales">Twin Tales</);
  assert.match(repo("apps/web/components/header-search.tsx"), /href="\/collections\/twin-tales"/);
  assert.match(repo("apps/web/app/collections/[slug]/page.tsx"), /"twin-tales":\s*\{\s*title:\s*"Twin Tales"/);
  assert.match(repo("apps/web/app/sitemap.ts"), /\/collections\/twin-tales/);
  assert.match(repo("apps/api/prisma/seed.ts"), /\["Twin Tales",\s*"twin-tales"/);
});

test("uploaded hero contain images respond cleanly without fixed-height letterboxing", () => {
  const patch = repo("deploy/twin-tales-hero/patch-runtime.mjs");
  assert.match(patch, /\.hero--campaign:has\(img\.hero-live-media\[data-hero-image-fit="contain"\].+?\)\{height:auto !important;min-height:0 !important;padding-top:var\(--header-height,72px\)\}/);
  assert.match(patch, /img\.hero-live-media\[data-hero-image-fit="contain"\]\{position:relative !important;inset:auto !important;display:block;width:100% !important;height:auto !important;max-height:none !important;aspect-ratio:auto !important;object-fit:contain\}/);
  const hotfix = repo("apps/web/app/hotfix.css");
  assert.match(hotfix, /\.hero--campaign:has\(img\.hero-live-media\[data-hero-image-fit="contain"\]/);
  assert.match(hotfix, /\.hero:has\(img\[data-hero-image-fit="contain"\]\)/);
});
