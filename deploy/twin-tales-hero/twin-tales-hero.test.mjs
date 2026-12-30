import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  patchHeroMediaServer,
  patchLandingAdminHtml,
  patchLandingBundle,
  patchLandingHtml,
  patchPaintPerformanceHead,
  patchPaintPerformanceHero,
  patchRuntime,
  patchSeoMetadata,
  patchSeoSitemap,
  patchTypographyHandler,
} from "./patch-runtime.mjs";
import { patchAccountService, patchAdminService, patchCartsService, patchCheckoutService, patchProductsService } from "./patch-api.mjs";

const SAMPLE_BUNDLE =
  'function HidiHeroDeviceCreate(React,MediaCreate,tag,props,mobileUrl){return mobileUrl ? React.createElement(HidiHeroDeviceImage,{key:props.key,React,MediaCreate,original:props,mobileUrl}) : MediaCreate(React.createElement,tag,props);}\n' +
  'const paths=Object.freeze({"casual-wear":"/collections/casual-wear","work-wear":"/collections/work-wear","occasional-wear":"/collections/occasional-wear","ananyas-pick":"/collections/ananyas-pick"});' +
  'function HidiRangeCardCopy(e,o){const p=HidiPublicRangeText(o).cards[e.mediaSlot].title,h={"Daily Dose":"casual-wear","Chill Vibes":"work-wear","Pretty Little Plans":"occasional-wear","Ananya’s Closet":"ananyas-pick"}[p]||e.collectionId||e.id;return{...e,name:p,collectionId:h}}' +
  'const slide={type:e.type,url:Qe(e.url),mobileUrl:e.type==="image"?Qe(e.mobileUrl):""};' +
  'function Nav(){return H.jsxs("div",{children:[H.jsx("h2",{id:"dialog-title",className:"campaign-menu-title",children:"The world of HIDI."}),H.jsxs("nav",{className:"campaign-panel-nav","aria-label":"Explore HIDI",children:[H.jsxs("a",{href:"/collections/casual-wear",children:["Daily Dose ",H.jsx(ie,{name:"arrow"})]}),H.jsxs("a",{href:"/collections/work-wear",children:["Chill Vibes ",H.jsx(ie,{name:"arrow"})]}),H.jsxs("a",{href:"/collections/occasional-wear",children:["Pretty Little Plans ",H.jsx(ie,{name:"arrow"})]}),H.jsxs("a",{href:"/collections/ananyas-pick",children:["Ananya\\u2019s Closet ",H.jsx(ie,{name:"arrow"})]})]}),H.jsxs("div",{className:"campaign-panel-links",children:[H.jsxs("button",{type:"button",onClick:o,children:[H.jsx(ie,{name:"phone"})," Get the HIDI app"]})]})]})} ' +
  'function Foot(){return H.jsxs("div",{className:"footer-column",children:[H.jsx("h3",{children:"Collections"}),H.jsx("a",{...HidiSeoLinkProps("/collections/casual-wear",()=>o("casual-wear")),children:"Daily Dose"}),H.jsx("a",{...HidiSeoLinkProps("/collections/work-wear",()=>o("work-wear")),children:"Chill Vibes"}),H.jsx("a",{...HidiSeoLinkProps("/collections/occasional-wear",()=>o("occasional-wear")),children:"Pretty Little Plans"}),H.jsx("a",{...HidiSeoLinkProps("/collections/ananyas-pick",()=>o("ananyas-pick")),children:"Ananya’s Closet"})]})} ' +
  'function FootBrand(){return H.jsxs("div",{children:[H.jsxs("button",{className:"footer-app-download",type:"button",onClick:p,"aria-label":"Get the HIDI app for Android or iPhone","aria-haspopup":"dialog","aria-controls":"hidi-dialog",children:[H.jsx(Bf,{}),H.jsx("span",{className:"footer-app-download-label",children:"Get the App"})]})]})} const act={openApp:()=>h({type:"app"})}; ' +
  'const rangeImg="/api/hidi/hero-asset/brand/landing-media/media/20261106/sample.png"; ' +
  'function RangeCard(){return H.jsxs("article",{className:"hidi-collection-card","data-card":0,role:"group","aria-roledescription":"slide"});}';

const SAMPLE_HTML =
  '<!doctype html><html><head><title>HIDI India Official Store | Women’s Kurta Sets</title><link rel="preload" as="image" type="image/avif" href="/media-performance/assets/poster-4c9e2457ea942de7.avif"><link rel="preconnect" href="https://zealous-bay-013205300.1.azurestaticapps.net" crossorigin><link rel="icon" type="image/png" sizes="32x32" href="/media-performance/assets/icon-21736103e57d5b3d-32.png" /><link rel="modulepreload" href="/assets/index-87b29da8ed7b268b.js"><script type="module" crossorigin src="/assets/index-87b29da8ed7b268b.js"></script><style data-hidi-hero-image-fit>.hero-media:has(img.hero-live-media[data-hero-image-fit="contain"]){background:#f7f3ed}</style></head><body><img fetchpriority="high" decoding="async" src="data:image/png;base64,AAAA" width="265" height="139" alt="HIDI — Wear the feeling"><button class="footer-app-download" type="button">Get the App</button><picture style="display:contents"><source media="(max-width: 700px)" srcset="/api/hidi/hero-asset/mobile.webp"><img data-hidi-first-image="true" class="hero-live-media" src="/api/hidi/hero-asset/desk.webp"></picture><script>window.__HidiHeroInitial={"type":"image","url":"/api/hidi/hero-asset/desk.webp","mobileUrl":"/api/hidi/hero-asset/mobile.webp"};</script></body></html>';

test("patchLandingBundle adds Twin Tales route, menu drawer link, and footer link idempotently and removes mobile swap", () => {
  const once = patchLandingBundle(SAMPLE_BUNDLE);
  assert.match(once, /"twin-tales":"\/collections\/twin-tales"\}/);
  assert.match(once, /"Twin Tales":"twin-tales"/);
  assert(once.includes('href:"/collections/casual-wear",children:[H.jsxs("span",{className:"hidi-drawer-copy",children:[H.jsx("span",{className:"hidi-drawer-title",children:"Daily Dose"}),H.jsx("span",{className:"hidi-drawer-sub",children:"Casual Wear"})]})," ",H.jsx(ie,{name:"arrow"})]}),H.jsxs("a",{href:"/collections/twin-tales",children:[H.jsxs("span",{className:"hidi-drawer-copy",children:[H.jsx("span",{className:"hidi-drawer-title",children:"Twin Tales"}),H.jsx("span",{className:"hidi-drawer-sub",children:"Coord Sets"})]})," ",H.jsx(ie,{name:"arrow"})]}),H.jsxs("a",{href:"/collections/ananyas-pick",children:[H.jsxs("span",{className:"hidi-drawer-copy",children:[H.jsx("span",{className:"hidi-drawer-title",children:"Ananya’s Closet"})]})," ",H.jsx(ie,{name:"arrow"})]}),H.jsxs("a",{href:"/collections/occasional-wear",children:[H.jsxs("span",{className:"hidi-drawer-copy",children:[H.jsx("span",{className:"hidi-drawer-title",children:"Pretty Little Plans"}),H.jsx("span",{className:"hidi-drawer-sub",children:"Ethnic Wear"})]})," ",H.jsx(ie,{name:"arrow"})]}),H.jsxs("a",{href:"/collections/work-wear",children:[H.jsxs("span",{className:"hidi-drawer-copy",children:[H.jsx("span",{className:"hidi-drawer-title",children:"Chill Vibes"}),H.jsx("span",{className:"hidi-drawer-sub",children:"Office Wear"})]})," ",H.jsx(ie,{name:"arrow"})]})'));
  assert(once.includes('children:"Collections"}),H.jsx("a",{...HidiSeoLinkProps("/collections/casual-wear",()=>o("casual-wear")),children:"Daily Dose"}),H.jsx("a",{...HidiSeoLinkProps("/collections/twin-tales",()=>o("twin-tales")),children:"Twin Tales"}),H.jsx("a",{...HidiSeoLinkProps("/collections/ananyas-pick",()=>o("ananyas-pick")),children:"Ananya’s Closet"}),H.jsx("a",{...HidiSeoLinkProps("/collections/occasional-wear",()=>o("occasional-wear")),children:"Pretty Little Plans"}),H.jsx("a",{...HidiSeoLinkProps("/collections/work-wear",()=>o("work-wear")),children:"Chill Vibes"})]}'));
  assert.equal(once.includes("footer-app-download"), false);
  assert.equal(once.includes("Get the HIDI app"), false);
  assert.match(once, /openApp:\(\)=>\{\}/);
  assert.equal(once.includes("HidiHeroDeviceImage"), false);
  assert.match(once, /,mobileUrl:""/);
  assert.match(once, /"div",\{className:"hidi-collection-card"/);
  assert.equal(once.includes('"article",{className:"hidi-collection-card"'), false);
  assert.match(once, /sample\.png\?v=webp2"/);
  assert.equal(patchLandingBundle(once), once);
});

test("patchLandingHtml replaces hero fit CSS cleanly, removes mobile sources, and updates bundle reference", () => {
  const html = patchLandingHtml(SAMPLE_HTML, "/assets/index-87b29da8ed7b268b.js", "/assets/index-deadbeef12345678.js");
  assert.match(html, /min-height:0/);
  assert.match(html, /height:auto !important;max-height:none !important;aspect-ratio:auto !important;object-fit:contain/);
  assert.match(html, /padding-top:calc\(var\(--header-height,88px\) \+ 38px\)/);
  assert.match(html, /data-hidi-top-marquee="true"/);
  assert.match(html, /Flat <strong class="hidi-top-marquee__badge">15% OFF<\/strong> on All Storefront Styles/);
  assert.match(html, /Free Delivery on Orders Above ₹3,000/);
  assert.match(html, /<strong class="hidi-top-marquee__badge">2g Silver Coin<\/strong> <span class="hidi-top-marquee__gem" aria-hidden="true">✦<\/span> Shop above ₹10,000 &amp; earn <strong class="hidi-top-marquee__badge">5g Silver Coin<\/strong>/);
  assert.match(html, /data-hidi-ad-reels-script="true"/);
  assert.match(html, /Your Style, <em>Your Story\.<\/em>/);
  assert.match(html, /DAILY DOSE[\s\S]*TWIN TALES[\s\S]*ANANYA(?:’|\\u2019)S CLOSET[\s\S]*PRETTY LITTLE PLANS[\s\S]*CHILL VIBES/);
  assert.equal(html.includes("myra-peach"), false);
  assert.equal(html.includes("01-main.png"), false);
  assert.match(html, /\/brand\/reel-posters\/daily-dose\.webp\?v=20261226/);
  assert.match(html, /hidi-ad-reel__poster/);
  assert.match(html, /\.hidi-ad-reel\{[^}]*background:#f3eae0/);
  assert.match(html, /\.hidi-ad-reels\{/);
  assert.match(html, /\.hidi-home-reviews\{/);
  assert.match(html, /Upload photo \/ video review/);
  assert.match(html, /hidi-review-card__mediaItem/);
  assert.match(html, /data-hidi-customer-reviews-script="true"/);
  assert.match(html, /\.hidi-wa-float\{/);
  assert.match(html, /data-hidi-whatsapp-float="true"/);
  assert.match(html, /\.hidi-offer-modal\{/);
  assert.match(html, /\.hidi-offer-modal__clock\{/);
  assert.match(html, /\.hidi-offer-modal__coupon\{/);
  assert.match(html, /hidi-offer-modal__ok/);
  assert.match(html, /DURATION_MS=20000/);
  assert.match(html, /\.hidi-top-marquee\{[^}]*font-size:14px/);
  assert.match(html, /@media \(max-width:700px\)\{\.hidi-top-marquee\{[^}]*font-size:13px/);
  assert.match(html, /LIMITED-TIME OFFERS/);
  assert.match(html, /15% <small>off<\/small>/);
  assert.match(html, /2g &middot; 5g &middot; 10g <small>Silver<\/small>/);
  assert.match(html, /hidi-offer-modal__unitLabel/);
  assert.match(html, /data-hidi-offer-popup-script="true"/);
  assert.match(html, /data-hidi-media-protect-script="true"/);
  assert.match(html, /controlsList","nodownload noplaybackrate"/);
  assert.match(html, /right:clamp\(88px,6\.8vw,112px\) !important/);
  assert.match(html, /aspect-ratio:2560\/1067/);
  assert.match(html, /\.campaign-shop-button\{transition:transform \.18s ease,opacity \.18s ease !important\}/);
  assert.match(html, /color:#7c5324 !important/);
  assert.match(html, /data-hidi-hero-preload="true" href="\/api\/hidi\/hero-asset\/desk\.webp"/);
  assert.match(html, /data-hidi-daily-dose-preload="true" href="\/brand\/reel-posters\/daily-dose\.webp\?v=20261226"/);
  assert.equal(html.includes("poster-4c9e2457ea942de7"), false);
  assert.equal(html.includes("zealous-bay-013205300"), false);
  assert.equal(html.includes("mask-image:"), false);
  assert.equal(html.includes("getImageData"), false);
  assert.match(html, /track\.kind="captions"/);
  assert.equal(html.includes('<button class="footer-app-download"'), false);
  assert.match(html, /WELCOME250/);
  assert.match(html, /data-hidi-price-announcement[^\n]*display:none !important/);
  assert.match(html, /\.media-sequence-controls button\{width:28px !important/);
  assert.match(html, /@media \(max-width:540px\)\{\.hero--campaign:has\(img\.hero-live-media:not\(\[style\*="visibility: hidden"\]\)\) \.campaign-hero-action\{left:50% !important/);
  assert.match(html, /\.hero--campaign:not\(:has\(img\.hero-live-media:not\(\[style\*="visibility: hidden"\]\)\)\) \.campaign-hero-action\{left:50% !important/);
  assert.match(html, /\/assets\/index-deadbeef12345678\.js/);
  assert.match(html, /<title>Latest Women Indian Wear Online \| HIDI India<\/title>/);
  assert.match(html, /<meta name="keywords" content="[^"]*Trending kurti sets for women[^"]*Latest kurti sets for women online"/);
  assert.match(html, /#meet-hidi\.portrait-gallery\{background:#f7f3ed !important;color:#591d20 !important\}/);
  assert.match(html, /Hello!%20I%E2%80%99d%20like%20to%20explore%20your%20outfits\./);
  assert.match(html, /header \.campaign-desktop-tool\[data-hidi-bag-host=\\"true\\"\]/);
  assert.match(html, /#site-header \.campaign-desktop-tool\{display:none !important\}/);
  assert.match(html, /\.hero--campaign \.hero-sound-toggle\{top:calc\(var\(--header-height,68px\) \+ 46px\) !important/);
  assert.match(html, /#our-promises\.care-break \.promises-grid\{grid-template-columns:1fr !important/);
  assert.match(html, /footer\.site-footer,footer#footer\.site-footer\{--footer-clay:#591d20;--footer-clay-deep:#591d20;background:#591d20 !important/);
  assert.match(html, /vid\.preload="auto"/);
  assert.match(html, /entry\.isIntersecting/);
  assert.match(html, /startVideo\(vid\)/);
  assert.match(html, /HIDI Facebook":"https:\/\/www\.facebook\.com\/profile\.php\?id=61596030657977/);
  assert.match(html, /HIDI Youtube":"https:\/\/www\.youtube\.com\/@HIDI-HigherDimension/);
  assert.match(html, /\/brand\/hidi-logo-header-compact\.png\?v=20261224d/);
  assert.match(html, /\/brand\/hidi-icon-32\.png\?v=20261224d/);
  assert.match(html, /data-hidi-bag-badge-script="true"/);
  const upgraded = patchLandingHtml(
    html.replaceAll("?v=20261224d", "?v=20261224b"),
    "/assets/index-deadbeef12345678.js",
    "/assets/index-deadbeef12345678.js",
  );
  assert.equal(upgraded.includes("?v=20261224b"), false);
  assert.match(upgraded, /\/brand\/hidi-logo-header-compact\.png\?v=20261224d/);
  assert.match(html, /width="265" height="122"/);
  assert.equal(html.includes("data:image/png;base64,"), false);
  assert.equal(html.includes("logo-34417d2c676e3317.png"), false);
  assert.equal(patchLandingHtml(html, "/assets/index-deadbeef12345678.js", "/assets/index-deadbeef12345678.js"), html);
  for (const [, body] of html.matchAll(/<script\b[^>]*data-hidi-[^>]*>([\s\S]*?)<\/script>/gi)) {
    new Function(body);
  }
  assert.equal(html.includes("87b29da8ed7b268b"), false);
  assert.equal(html.includes('<source media="(max-width: 700px)"'), false);
  assert.equal(html.includes("mobileUrl"), false);
});

test("patchHeroMediaServer, patchLandingAdminHtml, and patchPaintPerformanceHero enforce single hero upload", () => {
  const serverSrc =
    'desktopPosition: normalizePosition(raw.desktopPosition), mobilePosition: normalizePosition(raw.mobilePosition), fitMode: normalizeFitMode(raw.fitMode),\n' +
    '    ...(!imagesOnly && raw.type === "image" && typeof raw.mobileAssetId === "string" && raw.mobileAssetId && typeof raw.mobileUrl === "string" && raw.mobileUrl\n' +
    '      ? { mobileAssetId: raw.mobileAssetId, mobileUrl: canonicalMediaUrl(raw.mobileUrl), mobileOriginalName: typeof raw.mobileOriginalName === "string" ? raw.mobileOriginalName : "" } : {}) };\n' +
    '    used.add(asset.id);\n' +
    '    let mobile = {};\n' +
    '    if (item.mobileAssetId != null && item.mobileAssetId !== "") {\n' +
    '      if (imagesOnly || asset.type !== "image" || typeof item.mobileAssetId !== "string") throw new Error("Choose media of type image for mobile hero artwork");\n' +
    '      const match = library.assets.find(row => row.id === item.mobileAssetId && row.type === "image");\n' +
    '      if (!match) throw new Error("Choose media from the hero image library for mobile artwork");\n' +
    '      mobile = { mobileAssetId: match.id, mobileUrl: match.url, mobileOriginalName: match.originalName };\n' +
    '    }\n' +
    '    return { ...publicMediaItem({ ...asset, ...mobile, assetId: asset.id, desktopPosition: item.desktopPosition, mobilePosition: item.mobilePosition,\n' +
    '      fitMode: item.fitMode, altText: typeof item.altText === "string" ? item.altText.trim().slice(0, 220) : "" }, imagesOnly) };';
  const serverOut = patchHeroMediaServer(serverSrc);
  assert.equal(serverOut.includes("mobileUrl"), false);
  assert.equal(serverOut.includes("mobileAssetId"), false);
  assert.equal(patchHeroMediaServer(serverOut), serverOut);

  const adminSrc =
    '<style>body{margin:0}</style>' +
    '<div class="work-grid"></div>' +
    '<section id="heroDeviceImages" class="hero-device-images"><h3>Desktop &amp; mobile images</h3><button id="heroReplaceMobile"></button></section>' +
    "<script>function updateCurrent(current){}\nfunction renderHeroDeviceImages() {\n  $('heroDesktopName').textContent=item.originalName || 'Desktop image';\n}\n" +
    'const deviceAsset=isHero() && side==="mobile" && asset.type==="image" && asset.mobileUrl ? {...asset,url:asset.mobileUrl} : asset;\n' +
    'loadRangeText().catch(()=>{});</script>';
  const adminOut = patchLandingAdminHtml(adminSrc);
  assert.match(adminOut, /Single responsive image/);
  assert.match(adminOut, /Replace hero image/);
  assert.match(adminOut, /<div hidden aria-hidden="true">.*heroReplaceMobile/);
  assert.match(adminOut, /const deviceAsset=asset;/);
  assert.match(adminOut, /id="adVideosEditor"/);
  assert.match(adminOut, /\/api\/hidi\/landing-media-ad-videos-/);
  assert.equal(patchLandingAdminHtml(adminOut), adminOut);

  const landingServerSrc =
    'export function createHeroMediaHandler({ origin, hasStorefront }) {\n' +
    'function publicLandingConfig(raw, rangeText = null) {\n' +
    '  return {\n' +
    '    ananya: null,\n' +
    '    rangeText: publicRangeText(rangeText),\n' +
    '  };\n' +
    '}\n' +
    'const [media,text]=await Promise.all([storageGetJson(LANDING_CURRENT_KEY),storageGetJson(RANGE_TEXT_KEY)]);\n' +
    '        value = publicLandingConfig(media,text);\n' +
    '  return async function handleHeroMedia(request, response, pathname) {\n' +
    'if (pathname === "/api/hidi/landing-media-range-text") { return true; }\n' +
    '  };\n' +
    '}\n';
  const landingServerOut = patchHeroMediaServer(landingServerSrc);
  assert.match(landingServerOut, /hidiHeroAssetWebpCache/);
  assert.match(landingServerOut, /handleHeroMediaInner/);
  assert.match(landingServerOut, /hidiResolve\("apps\/web\/server\.js"\)/);
  assert.match(landingServerOut, /AD_VIDEOS_KEY/);
  assert.match(landingServerOut, /adVideos: publicAdVideos\(adVideos\)/);
  assert.match(landingServerOut, /\/api\/hidi\/landing-media-ad-videos-publish/);
  assert.match(landingServerOut, /\/collections\/twin-tales/);
  assert.match(landingServerOut, /\/collections\/occasional-wear/);
  assert.equal(patchHeroMediaServer(landingServerOut), landingServerOut);

  const legacyRangeServer =
    'export function createHeroMediaHandler({ origin, hasStorefront }) {\n' +
    '  return async function handleHeroMedia(request, response, pathname) {\n' +
    '    const hidiHeroVideoRangeCap = /\\.(?:mp4|webm|mov)$/i.test(pathname);\n' +
    '    if (hidiHeroVideoRangeCap && request.method === "GET") {\n' +
    '      const rawRange = String(request.headers?.range || "").trim();\n' +
    '      const openMatch = /^bytes=(\\d+)-$/i.exec(rawRange);\n' +
    '      const reqForVideo = openMatch\n' +
    '        ? Object.create(request, { headers: { value: { ...request.headers, range: "bytes=" + openMatch[1] + "-" + (Number(openMatch[1]) + 2097151) } } })\n' +
    '        : request;\n' +
    '      return handleHeroMediaInner(reqForVideo, response, pathname);\n' +
    '    }\n' +
    '    return handleHeroMediaInner(request, response, pathname);\n' +
    '  };\n' +
    '}\n';
  const upgradedRangeServer = patchHeroMediaServer(legacyRangeServer);
  assert.equal(upgradedRangeServer.includes("2097151"), false);
  assert.match(upgradedRangeServer, /dist\/brand\/optimized-hero-media/);
  assert.match(upgradedRangeServer, /6291455/);
  assert.equal(patchHeroMediaServer(upgradedRangeServer), upgradedRangeServer);

  // Also test upgrading an unmarked 3-card server/admin payload to 5 cards cleanly
  const legacy3Server =
    '\nconst AD_VIDEOS_DEFAULTS = {"version":1,"items":[{"id":"ad-video-1"},{"id":"ad-video-2"},{"id":"ad-video-3"}]};\nconst AD_VIDEOS_KEY = "k";\nasync function saveAdVideos(next) {}\n' +
    'function publicLandingConfig(raw, rangeText = null, adVideos = null) { return { adVideos: publicAdVideos(adVideos) }; }\n' +
    '      if (pathname === "/api/hidi/landing-media-ad-videos") { return true; }\n      if (["/api/hidi/landing-media-ad-videos-restore"].includes(pathname)) { return true; }\n' +
    '      if (pathname === "/api/hidi/landing-media-range-text") { return true; }\n';
  const upgradedServer = patchHeroMediaServer(legacy3Server);
  assert.match(upgradedServer, /ad-video-5/);
  assert.match(upgradedServer, /raw\.items\.length !== 5/);
  assert.equal(upgradedServer.includes('items:[{"id":"ad-video-1"}'), false);
  assert.equal(patchHeroMediaServer(upgradedServer), upgradedServer);

  const legacy3Admin =
    '<style>body{margin:0}\n.ad-videos-card{color:red}\n.ad-video-upload-progress{font-size:11px}\n</style>' +
    '<details class="card ad-videos-card" id="adVideosEditor" open>old</details>' +
    '<div class="work-grid"></div>' +
    '<script>\nconst adVideosDefaults = {"items":[]};\n$("adVideosRestore").onclick = () => {};\nfunction updateCurrent(current){}\nloadAdVideos().catch(error=>adVideosSay(error.message,true));\nloadRangeText().catch(()=>{});</script>';
  const upgradedAdmin = patchLandingAdminHtml(legacy3Admin);
  assert.match(upgradedAdmin, /5 Category Reels/);
  assert.match(upgradedAdmin, /ad-video-import-row/);
  assert.match(upgradedAdmin, /Paste Google Drive link/);
  assert.match(upgradedAdmin, /detectAdUploadMime/);
  assert.match(upgradedAdmin, /landing-media-ad-videos-import/);
  assert.equal(upgradedAdmin.includes('const adVideosDefaults = {"items":[]}'), false);
  assert.equal(patchLandingAdminHtml(upgradedAdmin), upgradedAdmin);

  const perfOut = patchPaintPerformanceHero(
    'const publicItem=item=>({type:item.type,url:item.url,assetId:item.assetId,desktopPosition:position(item.desktopPosition),mobilePosition:position(item.mobilePosition),...(item.type==="image"&&item.mobileUrl?{mobileAssetId:item.mobileAssetId,mobileUrl:item.mobileUrl}:{})});',
  );
  assert.equal(perfOut.includes("mobileUrl"), false);

  const headOut = patchPaintPerformanceHead(
    'const iconMarkup=(()=>{return "<link>";})();\nconst logoData=(()=>{return "data:image/png;base64,old";})();',
  );
  assert.equal(headOut.includes("const iconMarkup=null;"), true);
  assert.equal(headOut.includes("const logoData=null;"), true);
  assert.equal(patchPaintPerformanceHead(headOut), headOut);
});

test("patchRuntime outputs hashed bundle and single-image runtime files cleanly", () => {
  const root = mkdtempSync(join(tmpdir(), "hidi-twin-hero-"));
  try {
    const base = join(root, "base");
    const overlay = join(root, "overlay");
    mkdirSync(join(base, "dist/assets"), { recursive: true });
    mkdirSync(join(base, "paint-performance"), { recursive: true });
    writeFileSync(join(base, "dist/index.html"), SAMPLE_HTML, "utf8");
    writeFileSync(join(base, "dist/config.js"), 'window.HIDI_CONFIG={socials:{instagram:"https://www.instagram.com/hidiindia/",facebook:"https://www.facebook.com/profile.php?id=61594615364935",youtube:"https://www.youtube.com/@Hidiindia"}};', "utf8");
    writeFileSync(join(base, "dist/assets/index-87b29da8ed7b268b.js"), SAMPLE_BUNDLE, "utf8");
    writeFileSync(join(base, "paint-performance/image-hero.mjs"), "// old responsive", "utf8");

    const plan = patchRuntime(base, overlay);
    assert.equal(plan.passed, true);
    assert.equal(plan.allowedFiles.length, 4);
    const outCfg = readFileSync(join(overlay, "dist/config.js"), "utf8");
    assert.match(outCfg, /facebook\.com\/profile\.php\?id=61596030657977/);
    assert.match(outCfg, /youtube\.com\/@HIDI-HigherDimension/);
    const outHtml = readFileSync(join(overlay, "dist/index.html"), "utf8");
    assert(outHtml.includes(plan.newBundlePath));
    const imageHero = readFileSync(join(overlay, "paint-performance/image-hero.mjs"), "utf8");
    assert.equal(imageHero.includes("<source"), false);
    assert.match(imageHero, /width="2560" height="1067"/);

    // Also verify relative ./assets/ entry script paths and unordered attributes.
    const relHtml = SAMPLE_HTML
      .replace('/assets/index-87b29da8ed7b268b.js', './assets/index-87b29da8ed7b268b.js')
      .replace('<script type="module" crossorigin src="/assets/index-87b29da8ed7b268b.js"></script>', '<script src="./assets/index-87b29da8ed7b268b.js" type="module"></script>');
    writeFileSync(join(base, "dist/index.html"), relHtml, "utf8");
    const relPlan = patchRuntime(base, overlay);
    assert.equal(relPlan.passed, true);
    assert.match(relPlan.newBundlePath, /^\.\/assets\/index-/);
    assert(readFileSync(join(overlay, "dist/index.html"), "utf8").includes(relPlan.newBundlePath));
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

  const sampleProductsJs =
    'class ProductsService {\n' +
    '  constructor(prisma) { this.prisma = prisma; }\n' +
    '  async listPublished(category) {\n' +
    '    const wearGroups = {\n' +
    '      "occasional-wear": { collection: "occasion", category: "occasional-wear" },\n' +
    '    };\n' +
    '  }\n' +
    '}';
  const pr1 = patchProductsService(sampleProductsJs);
  assert.match(pr1, /mrpPaise: 190000, pricePaise: 161500/);
  assert.match(pr1, /mrpPaise: 220000, pricePaise: 187000/);
  assert.match(pr1, /slug: "twin-tales"/);
  assert.match(pr1, /seed:golden-petals-drive-1002/);
  assert.match(pr1, /"twin-tales": \{ collection: "twin-tales", category: "twin-tales" \}/);
  assert.equal(patchProductsService(pr1), pr1);

  const legacyPatchedProductsJs =
    'class ProductsService {\n' +
    '  constructor(prisma) { this.prisma = prisma; }\n' +
    '  async onModuleInit() {\n' +
    '    if (typeof this.prisma?.productVariant?.updateMany !== "function") return;\n' +
    '    try {\n' +
    '      await Promise.all([\n' +
    '        this.prisma.productVariant.updateMany({ where: { mrpPaise: 189175, pricePaise: 164500, product: { slug: "hidi-033-orange-floral-embroidered-kurta-set-with-dupatta" } }, data: { mrpPaise: 190000, pricePaise: 161500 } }),\n' +
    '        this.prisma.productVariant.updateMany({ where: { mrpPaise: 215625, pricePaise: 187500, product: { slug: "hidi-013-wine-maroon-embroidered-anarkali-suit-set-with-dupatta" } }, data: { mrpPaise: 220000, pricePaise: 187000 } }),\n' +
    '      ]);\n' +
    '    } catch {}\n' +
    '  }\n' +
    '  async listPublished(category) {\n' +
    '    const wearGroups = {\n' +
    '      "occasional-wear": { collection: "occasion", category: "occasional-wear" },\n' +
    '    };\n' +
    '  }\n' +
    '}';
  const pr2 = patchProductsService(legacyPatchedProductsJs);
  assert.match(pr2, /category\?\.upsert/);
  assert.match(pr2, /"twin-tales": \{ collection: "twin-tales", category: "twin-tales" \}/);
  assert.equal(patchProductsService(pr2), pr2);
});

test("patchSeoSitemap and patchSeoMetadata add /collections/twin-tales idempotently", () => {
  const smSrc = "const routes = ['/', '/collections/ananyas-pick', '/about'];";
  const smOut = patchSeoSitemap(smSrc);
  assert.match(smOut, /'\/collections\/twin-tales'/);
  assert.equal(patchSeoSitemap(smOut), smOut);

  const mdSrc =
    "export const routeSearchMetadata = {\n" +
    "  '/': {title: 'HIDI India Official Store | Women’s Kurta Sets', description: 'Shop the official HIDI India store.'},\n" +
    "  '/collections/work-wear': {title: 'Work Wear Kurta Sets for Women | HIDI India', description: 'Explore HIDI’s Work Wear edit.'},\n" +
    "  '/collections/casual-wear': {title: 'Casual Wear Kurta Sets for Women | HIDI India', description: 'Browse HIDI’s Casual Wear edit.'},\n" +
    "  '/collections/occasional-wear': {title: 'Occasion Wear Kurta Sets for Women | HIDI India', description: 'Explore HIDI’s Occasional Wear edit.'},\n" +
    "  '/collections/ananyas-pick': {title: 'Ananya’s Pick: Women’s Indian Wear | HIDI India', description: 'Discover Ananya’s Pick at HIDI, an edit of women’s Indian wear. Browse selected styles and check garment details, current prices and size information.'},\n" +
    "  '/about': {title: 'About HIDI & Ananya Nagalla | HIDI India', description: 'Introduced by actress Ananya Nagalla, HIDI offers women’s Indian wear for work, everyday dressing and occasions. Discover HIDI India.'},\n" +
    "};\n" +
    "const publicRoutes = new Set(['/','/collections/ananyas-pick','/about']);";
  const mdOut = patchSeoMetadata(mdSrc);
  assert.match(mdOut, /'\/': \{title: 'Latest Women Indian Wear Online \| HIDI India'/);
  assert.match(mdOut, /'\/about': \{title: "About HIDI India \| Women's Ethnic Fashion Brand"/);
  assert.match(mdOut, /'\/collections\/work-wear': \{title: "Shop Women's Workwear Ethnic Wear Online \| HIDI"/);
  assert.match(mdOut, /'\/collections\/casual-wear': \{title: "Women's Casual Wear Kurta Sets Online \| HIDI India"/);
  assert.match(mdOut, /'\/collections\/occasional-wear': \{title: "Women's Ethnic Occasion Wear & Anarkali Sets \| HIDI"/);
  assert.match(mdOut, /'\/collections\/ananyas-pick': \{title: 'Buy Designer kurta sets for women Online \| HIDI INDIA'/);
  assert.match(mdOut, /keywords: "HIDI India, Women's Ethnic Occasion Wear, Elegant ethnic wear brand, Indian ethnic fashion brand, Modern ethnic fashion for women"/);
  assert.match(mdOut, /'\/collections\/twin-tales': \{title: "Stylish Women's Co-ord Sets & Kurta Sets \| HIDI India"/);
  assert.match(mdOut, /keywords: "Women's co-ord sets, Stylish co-ord sets for women, Ethnic co-ord sets for women"/);
  assert.match(mdOut, /'\/collections\/ananyas-pick','\/collections\/twin-tales'/);
  assert.equal(patchSeoMetadata(mdOut), mdOut);

  const typoSrc = "send(req,res,200,asset.body,asset.type,{'Cache-Control':version===asset.hash?'public, max-age=31536000, immutable':'public, max-age=0, must-revalidate',ETag:'\"'+asset.hash+'\"'});\nif (pathname.endsWith('.css')) send(req,res,200,publishedCss(state),'text/css; charset=utf-8',{'X-Hidi-Typography-Revision':String(state.revision),...(stale?{'X-Hidi-Typography-Stale':'true'}:{})});";
  const typoOut = patchTypographyHandler(typoSrc);
  assert.match(typoOut, /'Cache-Control':'public, max-age=60, stale-while-revalidate=300'/);
  assert.match(typoOut, /pathname\.endsWith\('\.woff2'\)\?'public, max-age=604800, stale-while-revalidate=86400'/);
  assert.equal(patchTypographyHandler(typoOut), typoOut);
});

