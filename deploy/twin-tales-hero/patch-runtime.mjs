import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const RESPONSIVE_HERO_CSS =
  '<style data-hidi-hero-image-fit>' +
  '.hero-media:has(img.hero-live-media[data-hero-image-fit="contain"]){background:#f7f3ed}' +
  '.hero--campaign:has(img.hero-live-media[data-hero-image-fit="contain"]:not([style*="visibility: hidden"])){height:auto;min-height:0}' +
  '.hero--campaign:has(img.hero-live-media[data-hero-image-fit="contain"]:not([style*="visibility: hidden"])) .hero-media{position:relative;inset:auto;width:100%;height:auto}' +
  '.hero--campaign:has(img.hero-live-media[data-hero-image-fit="contain"]:not([style*="visibility: hidden"])) picture{display:block !important;width:100%}' +
  '.hero--campaign:has(img.hero-live-media[data-hero-image-fit="contain"]:not([style*="visibility: hidden"])) img.hero-live-media[data-hero-image-fit="contain"]{position:relative !important;inset:auto !important;display:block;width:100% !important;height:auto !important;max-height:min(100svh,920px);object-fit:contain}' +
  '.hero--campaign:has(img.hero-live-media[data-hero-image-fit="contain"]) .hero-shade{display:none}' +
  '.hero--campaign:has(img.hero-live-media[data-hero-image-fit="contain"]) .campaign-shop-button{background:#591e22;color:#fff8ef;border-color:#591e22}' +
  '@media (max-width:760px){.hero--campaign:has(img.hero-live-media[data-hero-image-fit="contain"]:not([style*="visibility: hidden"])) .campaign-hero-action{left:14px;right:auto;bottom:10px;transform:none}.hero--campaign:has(img.hero-live-media[data-hero-image-fit="contain"]:not([style*="visibility: hidden"])) .campaign-shop-button{min-height:36px;padding:7px 14px;font-size:.72rem}.hero--campaign:has(img.hero-live-media[data-hero-image-fit="contain"]:not([style*="visibility: hidden"])) .media-sequence-controls{bottom:10px;right:10px;transform:scale(.78);transform-origin:bottom right}}' +
  '</style>';

export function patchHeroFitStyle(html) {
  const existing = /<style data-hidi-hero-image-fit>[\s\S]*?<\/style>/;
  if (existing.test(html)) {
    return html.replace(existing, RESPONSIVE_HERO_CSS);
  }
  if (!html.includes("</head>")) {
    throw new Error("Expected </head> in landing index.html");
  }
  return html.replace("</head>", `${RESPONSIVE_HERO_CSS}</head>`);
}

export function patchLandingBundle(source) {
  let code = source;

  // 1. Register /collections/twin-tales in collectionPaths so openCollection("twin-tales") routes cleanly.
  if (!code.includes('"twin-tales":"/collections/twin-tales"')) {
    const routeAnchor = '"ananyas-pick":"/collections/ananyas-pick"}';
    if (!code.includes(routeAnchor)) {
      throw new Error("Expected ananyas-pick route anchor in landing bundle");
    }
    code = code.replace(
      routeAnchor,
      '"ananyas-pick":"/collections/ananyas-pick","twin-tales":"/collections/twin-tales"}',
    );
  }

  // 2. Add Twin Tales to "The world of HIDI." slide-out Menu drawer (campaign-panel-nav).
  if (!code.includes('href:"/collections/twin-tales",children:["Twin Tales')) {
    const navRe =
      /(className:"campaign-panel-nav","aria-label":"Explore HIDI",children:\[[\s\S]*?)([A-Za-z_$][\w$]*)\.jsxs\("a",\{href:"\/collections\/ananyas-pick",children:\["Ananya(?:\u2019|\\u2019)s Closet ",([A-Za-z_$][\w$]*\.jsx\([^)]+\))\]\}\)\]\}\)/;
    const navMatch = code.match(navRe);
    if (!navMatch) {
      throw new Error("Expected campaign-panel-nav anchor in landing bundle");
    }
    const [, prefix, jsxIdent, arrowExpr] = navMatch;
    code = code.replace(
      navRe,
      `${prefix}${jsxIdent}.jsxs("a",{href:"/collections/ananyas-pick",children:["Ananya\u2019s Closet ",${arrowExpr}]}),${jsxIdent}.jsxs("a",{href:"/collections/twin-tales",children:["Twin Tales ",${arrowExpr}]})]})`,
    );
  }

  // 3. Add Twin Tales to homepage footer Collections column.
  if (!code.includes('HidiSeoLinkProps("/collections/twin-tales"')) {
    const footerRe =
      /(children:"Collections"\}\),[\s\S]*?)([A-Za-z_$][\w$]*)\.jsx\("a",\{\.\.\.HidiSeoLinkProps\("\/collections\/ananyas-pick",\(\)=>([A-Za-z_$][\w$]*)\("ananyas-pick"\)\),children:"Ananya(?:\u2019|\\u2019)s Closet"\}\)\]\}\)/;
    const footerMatch = code.match(footerRe);
    if (!footerMatch) {
      throw new Error("Expected Collections footer anchor in landing bundle");
    }
    const [, prefix, jsxIdent, navFn] = footerMatch;
    code = code.replace(
      footerRe,
      `${prefix}${jsxIdent}.jsx("a",{...HidiSeoLinkProps("/collections/ananyas-pick",()=>${navFn}("ananyas-pick")),children:"Ananya\u2019s Closet"}),${jsxIdent}.jsx("a",{...HidiSeoLinkProps("/collections/twin-tales",()=>${navFn}("twin-tales")),children:"Twin Tales"})]})`,
    );
  }

  return code;
}

export function patchLandingHtml(html, oldBundlePath, newBundlePath) {
  let out = patchHeroFitStyle(html);
  if (oldBundlePath && newBundlePath && oldBundlePath !== newBundlePath) {
    out = out.replaceAll(oldBundlePath, newBundlePath);
  }
  return out;
}

export function patchRuntime(baseDir, overlayDir) {
  const base = resolve(baseDir);
  const overlay = resolve(overlayDir);
  const htmlPath = join(base, "dist/index.html");
  const html = readFileSync(htmlPath, "utf8");
  const scriptMatch = html.match(/<script type="module" crossorigin src="(\/assets\/index-[A-Za-z0-9_-]+\.js)"><\/script>/);
  if (!scriptMatch) {
    throw new Error("Expected module entry script in dist/index.html");
  }
  const oldBundlePath = scriptMatch[1];
  const bundleBytes = readFileSync(join(base, "dist", oldBundlePath.slice(1)), "utf8");
  const patchedBundle = patchLandingBundle(bundleBytes);
  const digest = createHash("sha256").update(patchedBundle).digest("hex").slice(0, 16);
  const newBundlePath = `/assets/index-${digest}.js`;
  const patchedHtml = patchLandingHtml(html, oldBundlePath, newBundlePath);

  const files = {
    "dist/index.html": patchedHtml,
    [`dist${newBundlePath}`]: patchedBundle,
  };
  for (const [rel, content] of Object.entries(files)) {
    const dest = join(overlay, rel);
    mkdirSync(resolve(dest, ".."), { recursive: true });
    writeFileSync(dest, content, "utf8");
  }
  return {
    passed: true,
    oldBundlePath,
    newBundlePath,
    allowedFiles: Object.keys(files).sort(),
  };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` || (process.argv[1] && process.argv[1].endsWith("patch-runtime.mjs") && process.argv[2] && process.argv[3])) {
  if (process.argv[2] && process.argv[3]) {
    console.log(JSON.stringify(patchRuntime(process.argv[2], process.argv[3]), null, 2));
  }
}
