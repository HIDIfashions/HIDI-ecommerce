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

test("uploaded single hero images scale proportionally across viewports without fixed-height letterboxing", () => {
  const patch = repo("deploy/twin-tales-hero/patch-runtime.mjs");
  assert.match(patch, /\.hero--campaign:has\(img\.hero-live-media:not\(\[style\*="visibility: hidden"\]\)\)\{height:auto !important;min-height:0 !important;padding-top:calc\(var\(--header-height,88px\) \+ 38px\);background:#f8efe0\}/);
  assert.match(patch, /data-hidi-top-marquee="true"/);
  assert.match(patch, /img\.hero-live-media\{position:relative !important;inset:auto !important;display:block;width:100% !important;height:auto !important;max-height:none !important;aspect-ratio:auto !important;object-fit:contain\}/);
  const hotfix = repo("apps/web/app/hotfix.css");
  assert.match(hotfix, /\.hero--campaign:has\(img\.hero-live-media\[data-hero-image-fit="contain"\]/);
  assert.match(hotfix, /\.hero:has\(img\[data-hero-image-fit="contain"\]\)/);
  const globals = repo("apps/web/app/globals.css");
  assert.match(globals, /\.mobile-nav-links a\[aria-current="page"\]/);
  assert.match(globals, /outline-offset:\s*-3px/);
  assert.doesNotMatch(globals, /\.mobile-nav-links a\[aria-current="page"\]\s*\{\s*text-decoration:\s*underline/);
  const surfaces = repo("apps/web/app/storefront-surfaces.css");
  assert.match(surfaces, /#main-content \.button-light\s*\{[^}]*color:\s*var\(--hidi-mulberry-clay/);
});
