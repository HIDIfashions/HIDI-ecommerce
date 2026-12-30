import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AD_VIDEOS_ADMIN_CSS,
  AD_VIDEOS_ADMIN_HTML,
  AD_VIDEOS_ADMIN_JS,
  AD_VIDEOS_SERVER_CODE,
  AD_VIDEOS_SERVER_HANDLERS,
  AD_VIDEOS_STOREFRONT_CSS,
  AD_VIDEOS_STOREFRONT_SCRIPT,
} from "./ad-videos.mjs";
import { CUSTOMER_REVIEWS_CSS, CUSTOMER_REVIEWS_SCRIPT } from "./customer-reviews.mjs";
import { OFFER_POPUP_CSS, OFFER_POPUP_SCRIPT } from "./offer-popup.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SINGLE_IMAGE_HERO_MJS = readFileSync(
  resolve(HERE, "../home-first-render/image-hero.mjs"),
  "utf8",
)
  .replace(/\r\n/g, "\n")
  .replace(
    'loading="eager" fetchpriority="high" decoding="sync"',
    'width="2560" height="1067" loading="eager" fetchpriority="high" decoding="async"',
  )
  .replace(
    "return html.replace(header,tag=>tag+hero);",
    'let out=html.replace(header,tag=>tag+hero);if(!out.includes("data-hidi-hero-preload")&&/<\\/head>/i.test(out)){out=out.replace(/<\\/head>/i,\'<link rel="preload" as="image" fetchpriority="high" data-hidi-hero-preload="true" href="\'+attr(src)+\'">$&\' );}return out;',
  );

export const RESPONSIVE_HERO_CSS =
  '<style data-hidi-hero-image-fit>' +
  'body>aside.hidi-price-announcement,[data-hidi-price-announcement],[data-hidi-price-note]{display:none !important;visibility:hidden !important;height:0 !important;min-height:0 !important;padding:0 !important;margin:0 !important;overflow:hidden !important;pointer-events:none !important}' +
  '.hidi-top-marquee{position:fixed;inset:0 0 auto 0;z-index:46;height:38px;max-width:100%;overflow:hidden;display:flex;align-items:center;padding:0 12px;background:#461416;color:#fff8ef;border-bottom:1px solid rgba(220,172,101,.28);font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:14px;font-weight:500;line-height:1.35;letter-spacing:.04em;box-sizing:border-box}' +
  '.hidi-top-marquee__viewport{flex:1 1 auto;min-width:0;overflow:hidden;display:flex;align-items:center}' +
  '.hidi-top-marquee__track{display:inline-flex;align-items:center;width:max-content;white-space:nowrap;will-change:transform;animation:hidiLandingMarquee 42s linear infinite}' +
  '.hidi-top-marquee:hover .hidi-top-marquee__track,.hidi-top-marquee:focus-within .hidi-top-marquee__track{animation-play-state:paused}' +
  '.hidi-top-marquee__group{display:inline-flex;align-items:center;flex-shrink:0;gap:28px;padding-right:28px}' +
  '.hidi-top-marquee__item{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}' +
  '.hidi-top-marquee__gem{color:#f1c36e;font-size:.875rem;line-height:1}' +
  '.hidi-top-marquee__sep{color:rgba(241,195,110,.55)}' +
  '.hidi-top-marquee__badge{color:#f1c36e;font-weight:600;letter-spacing:.05em}' +
  '@keyframes hidiLandingMarquee{0%{transform:translate3d(0,0,0)}100%{transform:translate3d(-50%,0,0)}}' +
  '@media (max-width:700px){.hidi-top-marquee{height:36px;padding:0 10px;font-size:13px;font-weight:500;letter-spacing:.02em}.hidi-top-marquee__track{animation-duration:36s}}' +
  '@media (prefers-reduced-motion:reduce){.hidi-top-marquee__track{animation:none !important}}' +
  '#site-header.campaign-header{top:38px !important}' +
  '@media (max-width:700px){#site-header.campaign-header{top:36px !important}}' +
  '.hidi-page{--header-height:88px !important}' +
  '#site-header .campaign-brand{padding-block:4px !important}' +
  '#site-header .campaign-brand,#site-header .campaign-brand img{width:146px !important;height:auto !important}' +
  '#site-header .campaign-brand img,.campaign-panel .dialog-brand img,.campaign-nav-panel .dialog-brand img,.dialog-brand .brand-logo,.footer-brand .brand-logo{filter:none !important}' +
  '.campaign-panel .dialog-brand img,.campaign-nav-panel .dialog-brand img,.dialog-brand .brand-logo{width:156px !important;height:auto !important}' +
  'html body .campaign-panel-nav a,html body .campaign-panel-nav a span,html body #site-header nav a,html body #site-header nav a span,html body .site-header .desktop-nav a,html body .site-header .desktop-nav a span{font-family:var(--font-sans,"Helvetica Neue","Segoe UI",Arial,sans-serif) !important}' +
  '.campaign-panel-nav .hidi-drawer-copy{display:grid;gap:2px}.campaign-panel-nav .hidi-drawer-title{line-height:1.2;font-weight:600}.campaign-panel-nav .hidi-drawer-sub{font-family:var(--font-sans,"Helvetica Neue","Segoe UI",Arial,sans-serif) !important;font-style:normal !important;font-size:12.5px;font-weight:400;letter-spacing:.03em;color:#f1c36e;opacity:.9;line-height:1.2}' +
  '.campaign-panel:not(.campaign-nav-panel) .dialog-brand{background:transparent !important;padding:0 !important;display:inline-flex !important;align-items:center !important}' +
  '.footer-brand .brand-logo{width:min(230px,72vw) !important;height:auto !important}' +
  '@media (max-width:1000px) and (min-width:701px){#site-header .campaign-brand,#site-header .campaign-brand img{width:130px !important}}' +
  '@media (max-width:700px){.hidi-page{--header-height:68px !important}#site-header .campaign-brand,#site-header .campaign-brand img{width:114px !important}}' +
  '@media (max-width:360px){#site-header .campaign-brand,#site-header .campaign-brand img{width:100px !important}}' +
  '.hidi-page:has(.hero--campaign img.hero-live-media:not([style*="visibility: hidden"])) .campaign-header::before{opacity:1}' +
  '.hero-media:has(img.hero-live-media){background:#f8efe0}' +
  '.hero--campaign:has(img.hero-live-media),.hero--campaign:has(.hero-media[data-hero-config-status]){height:auto !important;min-height:0 !important;padding-top:calc(var(--header-height,88px) + 38px);background:#f8efe0}' +
  '@media (max-width:700px){.hero--campaign:has(img.hero-live-media),.hero--campaign:has(.hero-media[data-hero-config-status]){padding-top:calc(var(--header-height,68px) + 36px)}}' +
  '.hero--campaign:has(img.hero-live-media) .hero-media,.hero--campaign:has(.hero-media[data-hero-config-status]) .hero-media{position:relative !important;inset:auto !important;width:100%;height:auto !important;aspect-ratio:2560/1067;min-height:0 !important}' +
  '.hero--campaign:has(.hero-media[data-hero-config-status]) .hero-media video{position:absolute !important;inset:0 !important;width:100% !important;height:100% !important;object-fit:cover !important}' +
  '.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])){height:auto !important;min-height:0 !important;padding-top:calc(var(--header-height,88px) + 38px);background:#f8efe0}' +
  '@media (max-width:700px){.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])){padding-top:calc(var(--header-height,68px) + 36px)}}' +
  '.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) .hero-media{position:relative !important;inset:auto !important;width:100%;height:auto !important;aspect-ratio:2560/1067;min-height:clamp(135px,41.68vw,600px)}' +
  '.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) picture{display:block !important;width:100% !important}' +
  '.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) img.hero-live-media{position:relative !important;inset:auto !important;display:block;width:100% !important;height:auto !important;max-height:none !important;aspect-ratio:auto !important;object-fit:contain}' +
  '.hero--campaign:has(img.hero-live-media) .hero-shade{display:none}' +
  '.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) .campaign-hero-action{left:50% !important;right:auto !important;bottom:clamp(12px,2vw,24px) !important;transform:translateX(-50%) !important;z-index:6}' +
  '.hero--campaign:not(:has(img.hero-live-media:not([style*="visibility: hidden"]))) .campaign-hero-action{left:50% !important;right:auto !important;bottom:clamp(14px,2.2vw,28px) !important;transform:translateX(-50%) !important;z-index:6}' +
  '.hero--campaign .campaign-shop-button{transition:transform .18s ease,opacity .18s ease !important}' +
  '.hero--campaign:has(img.hero-live-media) .campaign-shop-button{background:#591e22;color:#fff8ef;border:1px solid rgba(229,194,121,.45);border-radius:999px;min-width:clamp(190px,18vw,280px) !important;min-height:clamp(46px,4.4vw,64px) !important;padding:clamp(11px,1.2vw,18px) clamp(26px,2.8vw,48px) !important;font-size:clamp(.84rem,1.1vw,1.12rem) !important;font-weight:700;letter-spacing:.12em;box-shadow:0 8px 22px rgba(89,30,34,.28)}' +
  '.hero--campaign .media-sequence-controls{bottom:clamp(10px,1.8vw,22px) !important;right:clamp(88px,6.8vw,112px) !important;padding:2px 5px !important;gap:2px !important;min-height:0 !important;height:auto !important;transform:none !important}' +
  '.hero--campaign .media-sequence-controls button{width:28px !important;height:28px !important;min-width:28px !important;min-height:28px !important;padding:0 !important;border:0 !important;box-shadow:none !important}' +
  '.hero--campaign .media-sequence-controls svg{width:14px !important;height:14px !important}' +
  '.hero--campaign .media-sequence-dots{width:auto !important;height:28px !important;padding:0 3px !important;gap:4px !important;align-items:center !important;overflow:visible !important}' +
  '.hero--campaign .media-sequence-dots button{width:24px !important;min-width:24px !important;height:28px !important;min-height:28px !important;background:transparent !important;border:0 !important;box-shadow:none !important}' +
  '.hero--campaign .media-sequence-dots span{display:block !important;height:6px !important;min-height:6px !important;max-height:6px !important;border-radius:999px !important}' +
  '.hero--campaign .media-sequence-dots .is-active span{width:16px !important;height:6px !important;background:#591d20 !important}' +
  '@media (max-width:1024px) and (min-width:701px){' +
  '.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) .campaign-hero-action,.hero--campaign:not(:has(img.hero-live-media:not([style*="visibility: hidden"]))) .campaign-hero-action{bottom:clamp(8px,1.5vw,18px) !important}' +
  '.hero--campaign:has(img.hero-live-media) .campaign-shop-button{min-width:clamp(150px,20vw,204px) !important;min-height:clamp(36px,4.8vw,48px) !important;padding:clamp(8px,1.1vw,13px) clamp(20px,2.4vw,32px) !important;font-size:clamp(.76rem,1.25vw,.92rem) !important}' +
  '.hero--campaign .media-sequence-controls{bottom:clamp(8px,1.4vw,18px) !important;right:clamp(18px,3.2vw,64px) !important}' +
  '}' +
  '@media (max-width:700px){' +
  '.hero--campaign,.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])){padding-bottom:0 !important;min-height:0 !important;background:#f8efe0 !important}' +
  '.hero--campaign .hero-media,.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) .hero-media{min-height:0 !important;padding:0 !important;margin:0 !important;display:block !important}' +
  '.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) .campaign-hero-action,.hero--campaign:not(:has(img.hero-live-media:not([style*="visibility: hidden"]))) .campaign-hero-action{left:50% !important;right:auto !important;bottom:clamp(3px,1.2vw,9px) !important;transform:translateX(-50%) !important;z-index:6 !important}' +
  '.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) .campaign-shop-button,.hero--campaign:not(:has(img.hero-live-media:not([style*="visibility: hidden"]))) .campaign-shop-button{background:#591d20 !important;color:#fff8ef !important;border:1px solid rgba(229,194,121,.45) !important;min-width:clamp(88px,25vw,148px) !important;min-height:clamp(22px,5.8vw,34px) !important;height:auto !important;padding:clamp(3px,.9vw,8px) clamp(12px,3vw,22px) !important;font-size:clamp(9px,2.4vw,12px) !important;line-height:1.15 !important;font-weight:700 !important;letter-spacing:.1em !important;border-radius:999px !important;box-shadow:0 4px 12px rgba(70,20,22,.28) !important}' +
  '.hero--campaign .media-sequence-controls{bottom:clamp(3px,1.2vw,9px) !important;right:clamp(4px,1.4vw,10px) !important;padding:1px 3px !important;gap:0 !important}' +
  '.hero--campaign .media-sequence-controls button{width:18px !important;height:18px !important;min-width:18px !important;min-height:18px !important}' +
  '.hero--campaign .media-sequence-controls svg{width:9px !important;height:9px !important}' +
  '.hero--campaign .media-sequence-dots{height:18px !important;padding:0 1px !important;gap:2px !important}' +
  '.hero--campaign .media-sequence-dots button{width:14px !important;min-width:14px !important;height:18px !important;min-height:18px !important}' +
  '.hero--campaign .media-sequence-dots .is-active span{width:10px !important}' +
  '}' +
  '@media (max-width:540px){' +
  '.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) .campaign-hero-action{left:50% !important;bottom:clamp(3px,1.1vw,8px) !important;transform:translateX(-50%) !important}' +
  '.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) .campaign-shop-button{min-width:clamp(84px,25vw,128px) !important;min-height:clamp(21px,5.6vw,30px) !important;padding:clamp(3px,.8vw,6px) clamp(11px,2.8vw,18px) !important;font-size:clamp(9px,2.4vw,11px) !important}' +
  '}' +
  '@media (max-width:380px){' +
  '.hero--campaign .media-sequence-controls{padding:1px 2px !important;right:4px !important;bottom:3px !important}' +
  '.hero--campaign .media-sequence-controls button{width:17px !important;height:17px !important;min-width:17px !important;min-height:17px !important}' +
  '.hero--campaign .media-sequence-controls svg{width:8px !important;height:8px !important}' +
  '.hero--campaign .media-sequence-dots{height:17px !important;gap:1px !important}' +
  '.hero--campaign .media-sequence-dots button{width:13px !important;min-width:13px !important;height:17px !important;min-height:17px !important}' +
  '.hero--campaign .media-sequence-dots .is-active span{width:9px !important}' +
  '}' +
  '@media (max-width:280px){.hero--campaign .media-sequence-controls{display:none !important}.hero--campaign:has(img.hero-live-media:not([style*="visibility: hidden"])) .campaign-shop-button{min-width:min(150px,82vw) !important;min-height:34px !important;font-size:clamp(.56rem,4.4vw,.76rem) !important;padding:6px 14px !important}}' +
  '@media (min-width:1600px){.hero--campaign:has(img.hero-live-media) .campaign-shop-button{min-width:280px !important;min-height:66px !important;font-size:1.12rem !important}}' +
  'html,body{max-width:100%;overflow-x:clip}' +
  'body:not([data-hidi-admin]) img,body:not([data-hidi-admin]) video,body:not([data-hidi-admin]) picture,body:not([data-hidi-admin]) .hero-media,body:not([data-hidi-admin]) .hidi-ad-reel,body:not([data-hidi-admin]) .hidi-collection-card{-webkit-user-select:none !important;user-select:none !important;-webkit-touch-callout:none !important;-webkit-user-drag:none !important}' +
  ':root{--hidi-mulberry:#591d20;--hidi-mulberry-deep:#461416;--hidi-mulberry-hover:#69282a;--hidi-page-bg:#fbf6f2;--cream:#fbf6f2}' +
  '#site-header.campaign-header,#site-header.campaign-header::before{background:#591d20 !important}' +
  '#site-header.campaign-header .campaign-header-inner{max-width:100%;box-sizing:border-box}' +
  '@media (max-width:700px){' +
  '#site-header.campaign-header .campaign-header-inner{padding-inline:12px !important;gap:6px !important}' +
  '#site-header .campaign-mobile-tools,#site-header .campaign-header-right{gap:2px !important}' +
  '#site-header .campaign-icon,#site-header .campaign-menu{width:40px !important;height:40px !important;min-width:40px !important}' +
  '#site-header .campaign-desktop-tool{display:none !important}' +
  '.hero--campaign .hero-sound-toggle{top:calc(var(--header-height,68px) + 46px) !important;bottom:auto !important;left:10px !important;width:36px !important;height:36px !important;min-width:36px !important;min-height:36px !important;z-index:7 !important}' +
  '}' +
  '@media (max-width:360px){#site-header .campaign-icon,#site-header .campaign-menu{width:36px !important;height:36px !important;min-width:36px !important}#site-header .campaign-brand,#site-header .campaign-brand img{width:96px !important}}' +
  '.hero--campaign:has(.hero-media[data-hero-config-status]) .campaign-shop-button{background:#591d20;color:#fff8ef;border-color:rgba(229,194,121,.45);border-radius:999px;font-weight:700}' +
  '[data-reveal].will-reveal{opacity:1 !important;transform:none !important}' +
  '#meet-hidi.portrait-gallery{background:#f7f3ed !important;color:#591d20 !important}' +
  '#meet-hidi .portrait-gallery__frame{background:#efe7da !important;border:1px solid #dfd2c0 !important;border-radius:12px !important;box-shadow:0 14px 34px rgba(89,29,32,.08) !important}' +
  '#meet-hidi .portrait-gallery__preview{background:#fffdf9 !important;border:1px solid #d9c9b4 !important;border-radius:8px !important;opacity:.82;transition:border-color .2s ease,box-shadow .2s ease,opacity .2s ease}' +
  '#meet-hidi .portrait-gallery__preview:hover{opacity:1;border-color:#c99b52 !important}' +
  '#meet-hidi .portrait-gallery__preview[aria-pressed="true"]{border:2px solid #591d20 !important;box-shadow:0 4px 12px rgba(89,29,32,.14),0 0 0 2px rgba(201,155,82,.34) !important;opacity:1 !important}' +
  '#meet-hidi .portrait-gallery__eyebrow{color:#7c5324 !important;font-weight:600}' +
  '#meet-hidi .portrait-gallery__copy h2,#meet-hidi .portrait-gallery__story h3{color:#591d20 !important}' +
  '#meet-hidi .portrait-gallery__intro,#meet-hidi .portrait-gallery__story p,#meet-hidi .portrait-gallery__hint{color:#6e514a !important}' +
  '#meet-hidi .portrait-gallery__story{border-top:1px solid rgba(201,155,82,.42) !important}' +
  '#meet-hidi .portrait-gallery__shop{background:#591d20 !important;color:#fff8ef !important;border:1px solid rgba(229,194,121,.45) !important;border-radius:999px !important;padding:12px 26px !important;font-weight:600;box-shadow:0 8px 20px rgba(89,29,32,.22) !important;transition:background .18s ease}' +
  '#meet-hidi .portrait-gallery__shop:hover{background:#471518 !important}' +
  '#meet-hidi .portrait-gallery__preview:focus-visible,#meet-hidi .portrait-gallery__shop:focus-visible,#meet-hidi .portrait-gallery__pause:focus-visible{outline-color:#591d20 !important}' +
  '#our-promises.care-break{background:#fbf6f2 !important}' +
  '#hidi-edit.next-chapter{background:#fbf6f2 !important}' +
  '#hidi-edit .next-chapter__choices button{border-color:#591d20 !important;color:#591d20 !important;background:#fbf6f2 !important}' +
  '#hidi-edit .next-chapter__choices button[aria-pressed="true"]{background:#591d20 !important;color:#fff8ef !important}' +
  '#hidi-edit .next-chapter__link{border-bottom-color:#591d20 !important;color:#591d20 !important}' +
  '#hidi-edit .next-chapter__motion{display:inline-flex !important;align-items:center;min-height:38px;margin-top:14px;padding:6px 14px !important;border:1px solid rgba(89,29,32,.28) !important;border-radius:999px;color:#591d20 !important}' +
  'footer.site-footer,footer#footer.site-footer{--footer-clay:#591d20;--footer-clay-deep:#591d20;background:#591d20 !important;color:#fff8ef !important;border-top:4px solid #d6b06b !important}' +
  'footer.site-footer .footer-main,footer.site-footer .footer-bottom{background:#591d20 !important}' +
  'footer.site-footer .footer-bottom{border-top:1px solid rgba(241,195,110,.24) !important}' +
  '@media (max-width:640px){' +
  '#our-promises.care-break{padding-block:22px !important}' +
  '#our-promises.care-break .section-heading{margin-bottom:8px !important}' +
  '#our-promises.care-break #promises-title{font-size:26px !important;margin-bottom:6px !important}' +
  '#our-promises.care-break .promises-grid{grid-template-columns:1fr !important;margin-top:10px !important}' +
  '#our-promises.care-break .promise{padding:12px 10px !important;border-left:0 !important;border-top:1px solid rgba(89,29,32,.14) !important}' +
  '#our-promises.care-break .promise:first-child{border-top:0 !important}' +
  '#our-promises.care-break .promise>.icon{width:22px !important;height:22px !important;margin-bottom:6px !important}' +
  '#our-promises.care-break .promise h3{min-height:0 !important;font-size:15.5px !important;margin:0 0 4px !important}' +
  '#our-promises.care-break .promise p{margin:0 0 4px !important;font-size:12px !important;line-height:1.45 !important}' +
  '#our-promises.care-break .promise .small-link{min-height:30px !important;padding-block:2px !important}' +
  '#our-promises.care-break .promise-signoff{margin-top:10px !important}' +
  '[aria-label="Explore HIDI"]{padding:32px 16px !important}' +
  '}' +
  '@media (max-width:760px){footer.site-footer .footer-bottom,footer#footer .footer-bottom{padding-bottom:calc(78px + env(safe-area-inset-bottom,0px)) !important}}' +
  AD_VIDEOS_STOREFRONT_CSS +
  CUSTOMER_REVIEWS_CSS +
  OFFER_POPUP_CSS +
  '.footer-app-download,.store-icon--play,.store-icons-divider{display:none !important;visibility:hidden !important;pointer-events:none !important}' +
  '#meet-hidi,.site-footer{content-visibility:auto;contain-intrinsic-size:auto 560px}' +
  '@media (max-width:700px){[data-hidi-offer-strip]{padding:6px 12px !important;min-height:0 !important}[data-hidi-offer-strip]>*{gap:2px !important;margin-block:0 !important;padding-block:0 !important}[data-hidi-offer-strip] :is(p,h2,div,span){margin-block:0 !important;padding-block:0 !important}[data-hidi-offer-strip] .hidi-offers-primary{font-size:15px !important;line-height:1.2 !important}[data-hidi-offer-strip] .hidi-offers-secondary{font-size:12px !important;line-height:1.25 !important}[data-hidi-offer-strip] .hidi-offers-note{margin-top:1px !important;font-size:10.5px !important;line-height:1.25 !important}[data-hidi-offer-strip] button{min-height:22px !important;padding:0 !important;font-size:11.5px !important}}' +
  '@media (min-width:701px){[data-hidi-offer-strip]{padding:8px 20px !important;min-height:0 !important}[data-hidi-offer-strip]>*{gap:2px !important;margin-block:0 !important;padding-block:0 !important}[data-hidi-offer-strip] :is(p,h2,div,span){margin-block:0 !important;padding-block:0 !important}[data-hidi-offer-strip] .hidi-offers-primary{font-size:16px !important;line-height:1.2 !important}[data-hidi-offer-strip] .hidi-offers-secondary{font-size:13px !important;line-height:1.25 !important}[data-hidi-offer-strip] .hidi-offers-note{margin-top:1px !important;font-size:11px !important;line-height:1.25 !important}[data-hidi-offer-strip] button{min-height:24px !important;padding:0 !important;font-size:12px !important}}' +
  'main img,main video,.hero img,.hero video,.hidi-ad-reel,.portrait-gallery__frame,.pdp-gallery,.product-art{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-user-drag:none}' +
  '.hidi-wa-float{position:fixed;right:max(20px,env(safe-area-inset-right,0px));bottom:max(20px,env(safe-area-inset-bottom,0px));z-index:950;width:56px;height:56px;border-radius:50%;background:#25D366;color:#ffffff;display:grid;place-items:center;box-shadow:0 6px 20px rgba(0,0,0,.24);text-decoration:none;transition:transform .2s ease,background-color .2s ease,box-shadow .2s ease}' +
  '.hidi-wa-float:hover{background:#1ebe5d;transform:translateY(-2px);box-shadow:0 10px 24px rgba(0,0,0,.28)}' +
  '.hidi-wa-float:focus-visible{outline:2px solid #ffffff;outline-offset:2px}' +
  '.hidi-wa-float svg{width:30px;height:30px;display:block}' +
  '@media (max-width:700px){.hidi-wa-float{right:14px;bottom:16px;width:50px;height:50px}.hidi-wa-float svg{width:27px;height:27px}}' +
  '@media (prefers-reduced-motion:reduce){.hidi-wa-float{transition:none}}' +
  '#hidi-edit .edit-campaign>.next-chapter__photo{animation-duration:6s !important}' +
  '@keyframes hidi-next-chapter-drift{from{object-position:var(--chapter-position-desktop,84% 50%)}to{object-position:var(--chapter-drift-desktop,48% 50%)}}' +
  '@keyframes hidi-next-chapter-drift-mobile{from{object-position:var(--chapter-position-mobile,84% 50%)}to{object-position:var(--chapter-drift-mobile,48% 50%)}}' +
  '</style>';

export const HOMEPAGE_KEYWORDS_META =
  '<meta name="keywords" content="Affordable women&#39;s ethnic wear online, Online shopping for women&#39;s dresses, Trending kurti sets for women, Women&#39;s cord sets online, Latest kurti sets for women online" />';

export function patchHeroFitStyle(html) {
  let out = html;
  const existingMeta = /<meta\s+name=["']keywords["'][^>]*>\s*/i;
  if (existingMeta.test(out)) {
    out = out.replace(existingMeta, `${HOMEPAGE_KEYWORDS_META}`);
  } else if (out.includes("</head>")) {
    out = out.replace("</head>", `${HOMEPAGE_KEYWORDS_META}</head>`);
  }
  const existing = /<style data-hidi-hero-image-fit>[\s\S]*?<\/style>/;
  if (existing.test(out)) {
    return out.replace(existing, RESPONSIVE_HERO_CSS);
  }
  if (!out.includes("</head>")) {
    throw new Error("Expected </head> in landing index.html");
  }
  return out.replace("</head>", `${RESPONSIVE_HERO_CSS}</head>`);
}

export function patchSocialUrls(text) {
  return String(text || "")
    .replaceAll("https://www.facebook.com/profile.php?id=61594615364935", "https://www.facebook.com/profile.php?id=61596030657977")
    .replaceAll("https://www.youtube.com/@Hidiindia", "https://www.youtube.com/@HIDI-HigherDimension");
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

  // 2. Reorder & maintain all 5 collections in "The world of HIDI." slide-out Menu drawer (campaign-panel-nav).
  const orderedCollections = [
    ["Daily Dose", "Casual Wear", "/collections/casual-wear", "casual-wear"],
    ["Twin Tales", "Coord Sets", "/collections/twin-tales", "twin-tales"],
    ["Ananya\u2019s Closet", "", "/collections/ananyas-pick", "ananyas-pick"],
    ["Pretty Little Plans", "Ethnic Wear", "/collections/occasional-wear", "occasional-wear"],
    ["Chill Vibes", "Office Wear", "/collections/work-wear", "work-wear"],
  ];
  const navRe =
    /(className:"campaign-panel-nav","aria-label":"Explore HIDI",children:\[)[\s\S]*?([A-Za-z_$][\w$]*)\.jsxs\("a",\{href:"\/collections\/[^"]+",children:[\s\S]*?([A-Za-z_$][\w$]*\.jsx\([^)]+\))\]\}\)\]\}\)/;
  const navMatch = code.match(navRe);
  if (!navMatch) {
    throw new Error("Expected campaign-panel-nav anchor in landing bundle");
  }
  const [, navPrefix, navJsxIdent, arrowExpr] = navMatch;
  const navItems = orderedCollections
    .map(([label, sublabel, href]) => {
      const labelNode = sublabel
        ? `${navJsxIdent}.jsxs("span",{className:"hidi-drawer-copy",children:[${navJsxIdent}.jsx("span",{className:"hidi-drawer-title",children:"${label}"}),${navJsxIdent}.jsx("span",{className:"hidi-drawer-sub",children:"${sublabel}"})]})`
        : `${navJsxIdent}.jsxs("span",{className:"hidi-drawer-copy",children:[${navJsxIdent}.jsx("span",{className:"hidi-drawer-title",children:"${label}"})]})`;
      return `${navJsxIdent}.jsxs("a",{href:"${href}",children:[${labelNode}," ",${arrowExpr}]})`;
    })
    .join(",");
  code = code.replace(navRe, `${navPrefix}${navItems}]})`);

  // 3. Reorder & maintain homepage footer Collections column.
  const footerRe =
    /(children:"Collections"\}\),)[\s\S]*?([A-Za-z_$][\w$]*)\.jsx\("a",\{\.\.\.HidiSeoLinkProps\("\/collections\/[^"]+",\(\)=>([A-Za-z_$][\w$]*)\("[^"]+"\)\),children:"[^"]+"\}\)\]\}\)/;
  const footerMatch = code.match(footerRe);
  if (!footerMatch) {
    throw new Error("Expected Collections footer anchor in landing bundle");
  }
  const [, footerPrefix, footerJsxIdent, navFn] = footerMatch;
  const footerItems = orderedCollections
    .map(([label, , href, slug]) => `${footerJsxIdent}.jsx("a",{...HidiSeoLinkProps("${href}",()=>${navFn}("${slug}")),children:"${label}"})`)
    .join(",");
  code = code.replace(footerRe, `${footerPrefix}${footerItems}]})`);

  // 3b. Route homepage range carousel cards for Twin Tales & Pretty Lil Plans accurately.
  if (!code.includes('"Twin Tales":"twin-tales"')) {
    code = code.replace(
      /(function HidiRangeCardCopy\([^)]*\)\{[^}]*?)(\{"Daily Dose":"casual-wear","Chill Vibes":"work-wear","Pretty Little Plans":"occasional-wear"[^}]*)(\})/,
      '$1$2,"Twin Tales":"twin-tales","Pretty Lil Plans":"occasional-wear","Casual Wear":"casual-wear","Work Wear":"work-wear","Occasional Wear":"occasional-wear"$3',
    );
  }

  // 4. Preload below-the-fold editorial/carousel images further ahead so scrolling never flashes blank placeholders.
  if (code.includes('rootMargin:"150px"')) {
    code = code.replace('rootMargin:"150px"', 'rootMargin:"800px"');
  }

  // 5. Enforce a single responsive hero image across all viewports (no separate mobile <source> artwork).
  const deviceCreateBranch =
    'return mobileUrl ? React.createElement(HidiHeroDeviceImage,{key:props.key,React,MediaCreate,original:props,mobileUrl}) : MediaCreate(React.createElement,tag,props);';
  if (code.includes(deviceCreateBranch)) {
    code = code.replaceAll(deviceCreateBranch, "return MediaCreate(React.createElement,tag,props);");
  }
  const mobileUrlNorm = ',mobileUrl:e.type==="image"?Qe(e.mobileUrl):""';
  if (code.includes(mobileUrlNorm)) {
    code = code.replaceAll(mobileUrlNorm, ',mobileUrl:""');
  }

  // 6. Apply updated HIDI brand identity logo across header, drawer, and footer.
  code = code.replaceAll("/media-performance/assets/logo-34417d2c676e3317.png", "/brand/hidi-logo-header-compact.png?v=20261224d");
  code = code.replaceAll("./assets/images/hidi-logo.png", "/brand/hidi-logo-header-compact.png?v=20261224d");
  code = code.replaceAll("/assets/images/hidi-logo.png", "/brand/hidi-logo-header-compact.png?v=20261224d");
  code = code.replaceAll('"images/hidi-logo.png"', '"/brand/hidi-logo-header-compact.png?v=20261224d"');
  code = code.replace(/\/brand\/hidi-logo-header-compact\.png(?:\?v=[A-Za-z0-9_-]+)?/g, "/brand/hidi-logo-header-compact.png?v=20261224d");
  code = code.replaceAll('width:"265",height:"139"', 'width:"265",height:"122"');

  // 7. Disable Play Store / Get the App download options across footer, drawer, and dialog handler.
  code = code.replace(
    /[A-Za-z_$][\w$]*\.jsxs\("button",\{className:"footer-app-download"[\s\S]*?"Get the App"\}\)\]\}\)/g,
    "null",
  );
  code = code.replace(
    /[A-Za-z_$][\w$]*\.jsxs\("button",\{type:"button",onClick:[A-Za-z_$][\w$]*,children:\[[A-Za-z_$][\w$]*\.jsx\([^)]+\)," Get the HIDI app"\]\}\)/g,
    "null",
  );
  code = code.replace(
    /[A-Za-z_$][\w$]*\.jsxs\("button",\{type:"button",className:"button button--header button--small",onClick:[A-Za-z_$][\w$]*,children:\[[A-Za-z_$][\w$]*\.jsx\([^)]+\)," Get App"\]\}\)/g,
    "null",
  );
  code = code.replace(/openApp:\(\)=>[A-Za-z_$][\w$]*\(\{type:"app"\}\)/g, "openApp:()=>{}");

  // 8. Fix invalid ARIA role="group" on <article class="hidi-collection-card"> by using <div>.
  code = code.replace(/"article",\{([^}]*className:"hidi-collection-card")/g, '"div",{$1');

  // 9. Bust stale 1-year CDN/browser PNG caches on landing-media cards so visitors immediately fetch WebP.
  code = code.replace(/(\/api\/hidi\/hero-asset\/brand\/landing-media\/[^"'\s?]+\.(?:png|jpe?g))(?=["'])/gi, "$1?v=webp2");
  code = code.replaceAll("Contact@hidiindia.com", "Contact@hidifashions.com");

  // 10. Preserve clearly visible 36% photo motion pan in next-chapter if patching an older base image.
  code = code.replace(
    /return`\$\{Math\.min\(100,parseInt\(([A-Za-z_$][\w$]*),10\)\+2\)\}% \$\{([A-Za-z_$][\w$]*)\}`/g,
    (_, x, y) => `return\`\${parseInt(${x},10)>=55?Math.max(0,parseInt(${x},10)-36):Math.min(100,parseInt(${x},10)+36)}% \${${y}}\``,
  );

  // 11. Prefer fast local H.264 stream for Hero Slide 2 over external AV1 mirror to prevent mobile stutter/aborts.
  if (code.includes("if(h.av1Url&&!1!==HidiMediaVideo.av1&&")) {
    code = code.replace("if(h.av1Url&&!1!==HidiMediaVideo.av1&&", "if(!1&&h.av1Url&&!1!==HidiMediaVideo.av1&&");
  }

  code = patchSocialUrls(code);
  return code;
}

const TOP_MARQUEE_GROUP =
  '<div class="hidi-top-marquee__group">' +
  '<span class="hidi-top-marquee__item"><span class="hidi-top-marquee__gem" aria-hidden="true">✦</span><span>Flat <strong class="hidi-top-marquee__badge">15% OFF</strong> on All Storefront Styles</span><span class="hidi-top-marquee__sep" aria-hidden="true">|</span><strong class="hidi-top-marquee__badge">Auto Applied</strong></span>' +
  '<span class="hidi-top-marquee__item"><span class="hidi-top-marquee__gem" aria-hidden="true">✦</span><span>Earn 2 Reward Points on Every ₹100 Spent</span><span class="hidi-top-marquee__sep" aria-hidden="true">|</span><strong class="hidi-top-marquee__badge">1 Point = ₹1</strong></span>' +
  '<span class="hidi-top-marquee__item"><span class="hidi-top-marquee__gem" aria-hidden="true">✦</span><span>Shop above ₹5,000 &amp; earn <strong class="hidi-top-marquee__badge">2g Silver Coin</strong> <span class="hidi-top-marquee__gem" aria-hidden="true">✦</span> Shop above ₹10,000 &amp; earn <strong class="hidi-top-marquee__badge">5g Silver Coin</strong> <span class="hidi-top-marquee__gem" aria-hidden="true">✦</span> Shop above ₹15,000 &amp; earn <strong class="hidi-top-marquee__badge">10g Silver Coin</strong></span><span class="hidi-top-marquee__sep" aria-hidden="true">|</span><strong class="hidi-top-marquee__badge">Silver Coin Rewards</strong></span>' +
  '<span class="hidi-top-marquee__item"><span class="hidi-top-marquee__gem" aria-hidden="true">✦</span><span>Flat ₹250 OFF on Your First Order</span><span class="hidi-top-marquee__sep" aria-hidden="true">|</span><strong class="hidi-top-marquee__badge">Use Code: WELCOME250</strong></span>' +
  '<span class="hidi-top-marquee__item"><span class="hidi-top-marquee__gem" aria-hidden="true">✦</span><span>Free Delivery on Orders Above ₹3,000</span><span class="hidi-top-marquee__sep" aria-hidden="true">|</span><strong class="hidi-top-marquee__badge">Free Shipping ₹3,000+</strong></span>' +
  '</div>';

export const TOP_MARQUEE_HTML =
  '<aside class="hidi-top-marquee" data-hidi-top-marquee="true" role="region" aria-label="HIDI offers and shipping banner">' +
  '<div class="hidi-top-marquee__viewport"><div class="hidi-top-marquee__track">' +
  TOP_MARQUEE_GROUP +
  TOP_MARQUEE_GROUP.replace('<div class="hidi-top-marquee__group">', '<div class="hidi-top-marquee__group" aria-hidden="true">') +
  '</div></div></aside>';

export const WHATSAPP_FLOAT_HTML =
  '<a href="https://wa.me/917093709353?text=Hello!%20I%E2%80%99d%20like%20to%20explore%20your%20outfits." target="_blank" rel="noopener noreferrer" aria-label="Chat with HIDI on WhatsApp" title="Chat with us on WhatsApp" class="hidi-wa-float" data-hidi-whatsapp-float="true">' +
  '<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="#ffffff" fill-rule="evenodd" clip-rule="evenodd" d="M16 3C8.82 3 3 8.82 3 16c0 2.49.7 4.82 1.92 6.8L3.4 28.6l5.95-1.56A12.93 12.93 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3Zm7.52 18.42c-.31.88-1.82 1.69-2.51 1.79-.67.1-1.52.14-2.45-.15-.57-.18-1.3-.42-2.23-.82-3.92-1.7-6.48-5.66-6.68-5.92-.2-.26-1.6-2.13-1.6-4.06 0-1.93 1.01-2.88 1.37-3.27.36-.39.79-.49 1.05-.49.26 0 .53 0 .76.01.24.01.57-.09.89.68.33.79 1.12 2.74 1.22 2.94.1.2.17.43.03.69-.14.26-.2.43-.4.66-.2.23-.42.51-.6.69-.2.2-.41.42-.18.82.23.4 1.04 1.72 2.23 2.78 1.53 1.36 2.82 1.79 3.22 1.99.4.2.63.17.86-.1.23-.26 1.01-1.18 1.28-1.58.27-.4.54-.33.9-.2.36.13 2.31 1.09 2.71 1.29.4.2.66.3.76.46.1.17.1.95-.21 1.83Z"/></svg>' +
  '</a>';

export const MEDIA_PROTECT_SCRIPT =
  '<script data-hidi-media-protect-script="true">(()=>{' +
  'if(window.__hidiMediaProtect)return;window.__hidiMediaProtect=true;' +
  'const S="img,video,picture,.hero,.hero-media,.hero-shade,.hidi-ad-reel,.hidi-collection-card,.portrait-gallery__frame,.pdp-gallery,.product-art,.hidi-home-reviews,[role=dialog]";' +
  'const protect=v=>{if(!v||v.dataset.hidiProtected==="true")return;v.dataset.hidiProtected="true";v.setAttribute("controlsList","nodownload noplaybackrate noremoteplayback");v.disablePictureInPicture=true;if("disableRemotePlayback" in v)v.disableRemotePlayback=true;v.draggable=false;};' +
  'const guard=e=>{if(location.pathname.startsWith("/admin"))return;if(e.target&&e.target.closest&&e.target.closest(S))e.preventDefault();};' +
  'const sweep=root=>{if(location.pathname.startsWith("/admin"))return;(root||document).querySelectorAll("video").forEach(protect);(root||document).querySelectorAll("img").forEach(i=>{i.draggable=false;});};' +
  'document.addEventListener("contextmenu",guard,true);' +
  'document.addEventListener("dragstart",guard,true);' +
  'document.addEventListener("selectstart",guard,true);' +
  'document.addEventListener("keydown",e=>{if(location.pathname.startsWith("/admin"))return;if((e.ctrlKey||e.metaKey)&&!e.altKey&&String(e.key||"").toLowerCase()==="s")e.preventDefault();},true);' +
  'document.addEventListener("play",e=>{if(e.target&&e.target.tagName==="VIDEO")protect(e.target);},true);' +
  'document.addEventListener("loadedmetadata",e=>{if(e.target&&e.target.tagName==="VIDEO")protect(e.target);},true);' +
  'const init=()=>{sweep(document);if(!location.pathname.startsWith("/admin")&&typeof MutationObserver!=="undefined"&&document.body){new MutationObserver(ms=>{for(const m of ms){for(const n of m.addedNodes){if(n&&n.nodeType===1){if(n.tagName==="VIDEO")protect(n);else if(n.tagName==="IMG")n.draggable=false;else if(n.querySelectorAll)sweep(n);}}}}).observe(document.body,{childList:true,subtree:true});}};' +
  'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();' +
  '})();</script>';

export const BAG_BADGE_SCRIPT =
  '<script data-hidi-bag-badge-script="true">(()=>{' +
  'if(window.__hidiBagBadgeInit)return;window.__hidiBagBadgeInit=true;' +
  'if(!document.querySelector(\'style[data-hidi-bag-badge-style="true"]\')){' +
  'const st=document.createElement("style");st.dataset.hidiBagBadgeStyle="true";' +
  'st.textContent=".campaign-icon[data-hidi-bag-host=\\"true\\"]{position:relative !important;overflow:visible !important;color:inherit;text-decoration:none}@media (max-width:700px){header .campaign-desktop-tool[data-hidi-bag-host=\\"true\\"],header .campaign-desktop-tool[data-hidi-home-wishlist=\\"true\\"]{display:none !important}}.hidi-home-count{position:absolute;top:-2px;right:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:999px;background:#e4c589;color:#481619;box-shadow:0 0 0 1px rgba(70,20,22,.56);font-size:11px;font-weight:700;line-height:18px;text-align:center;pointer-events:none;z-index:2}";' +
  'document.head.appendChild(st);}' +
  'let count=0,lastSid="",wCount=0;' +
  'const readWishlist=()=>{try{const raw=window.localStorage.getItem("hidi_wishlist");if(!raw)return 0;const arr=JSON.parse(raw);if(!Array.isArray(arr))return 0;const s=new Set();for(const x of arr){if(typeof x==="string"&&x)s.add(x);else if(x&&typeof x==="object"&&typeof x.slug==="string"&&x.slug)s.add(x.slug);}return s.size;}catch{return 0;}};' +
  'const ensureWishlist=()=>{document.querySelectorAll(\'header button.campaign-desktop-tool[aria-label^="Shopping bag"]\').forEach(bag=>{if(!bag.parentElement)return;' +
  'const prev=bag.previousElementSibling;' +
  'let link=prev&&prev.dataset&&prev.dataset.hidiHomeWishlist==="true"?prev:null;' +
  'if(!link){link=document.createElement("a");link.href="/wishlist";link.className="campaign-icon campaign-desktop-tool";link.dataset.hidiHomeWishlist="true";link.dataset.hidiBagHost="true";link.title="Wishlist";' +
  'link.innerHTML=\'<svg class="icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>\';' +
  'bag.parentElement.insertBefore(link,bag);}' +
  'const nextLabel=wCount>0?`Wishlist with ${wCount} item${wCount===1?"":"s"}`:"Wishlist";' +
  'if(link.getAttribute("aria-label")!==nextLabel)link.setAttribute("aria-label",nextLabel);' +
  'let wBadge=link.querySelector("[data-hidi-home-wishlist-count=\\"true\\"]");' +
  'if(wCount>0){if(!wBadge){wBadge=document.createElement("span");wBadge.className="hidi-home-count";wBadge.dataset.hidiHomeWishlistCount="true";wBadge.setAttribute("aria-hidden","true");link.appendChild(wBadge);}const txt=String(wCount);if(wBadge.textContent!==txt)wBadge.textContent=txt;}' +
  'else if(wBadge){wBadge.remove();}});};' +
  'const SOCIAL_HREFS={"HIDI Instagram":"https://www.instagram.com/hidiindia/","HIDI Facebook":"https://www.facebook.com/profile.php?id=61596030657977","HIDI X":"https://x.com/Hidiindia","HIDI Youtube":"https://www.youtube.com/@HIDI-HigherDimension","HIDI YouTube":"https://www.youtube.com/@HIDI-HigherDimension"};' +
  'const syncSocials=()=>{document.querySelectorAll(\'footer [aria-label="HIDI social channels"] .social-link\').forEach(el=>{const lbl=el.getAttribute("aria-label")||"";const href=SOCIAL_HREFS[lbl];if(!href)return;if(el.tagName==="A"){if(el.getAttribute("href")!==href)el.setAttribute("href",href);return;}const a=document.createElement("a");a.className="social-link";a.href=href;a.target="_blank";a.rel="noopener noreferrer";a.setAttribute("aria-label",lbl);a.title=lbl.replace(/^HIDI\\s+/,"HIDI on ");a.innerHTML=el.innerHTML;el.replaceWith(a);});};' +
  'const render=()=>{syncSocials();wCount=readWishlist();ensureWishlist();document.querySelectorAll(\'button[aria-label^="Shopping bag"]\').forEach(btn=>{' +
  'btn.dataset.hidiBagHost="true";' +
  'const nextLabel=count>0?`Shopping bag with ${count} item${count===1?"":"s"}`:"Shopping bag";' +
  'if(btn.getAttribute("aria-label")!==nextLabel)btn.setAttribute("aria-label",nextLabel);' +
  'let badge=btn.querySelector("[data-hidi-home-bag-count=\\"true\\"]");' +
  'if(count>0){if(!badge){badge=document.createElement("span");badge.className="hidi-home-count";badge.dataset.hidiHomeBagCount="true";badge.setAttribute("aria-hidden","true");btn.appendChild(badge);}const txt=String(count);if(badge.textContent!==txt)badge.textContent=txt;}' +
  'else if(badge){badge.remove();}});};' +
  'const sync=async(force=false)=>{try{const sid=window.localStorage.getItem("hidi_cart_session")||"";if(!sid){count=0;lastSid="";render();return;}' +
  'if(!force&&sid===lastSid){render();return;}lastSid=sid;' +
  'const r=await fetch(`/api/store/carts/${encodeURIComponent(sid)}`,{cache:"no-store"});if(!r.ok)return;' +
  'const d=await r.json().catch(()=>null);if(d&&typeof d.itemCount==="number"){count=d.itemCount;render();}}catch{}};' +
  'const boot=()=>{render();void sync(true);' +
  'if(document.body&&window.MutationObserver){const mo=new MutationObserver(()=>{const desktopBags=document.querySelectorAll(\'header button.campaign-desktop-tool[aria-label^="Shopping bag"]\');for(const db of desktopBags){if(!db.previousElementSibling||db.previousElementSibling.dataset?.hidiHomeWishlist!=="true"){render();return;}}' +
  'const btns=document.querySelectorAll(\'button[aria-label^="Shopping bag"]\');for(const b of btns){const has=!!b.querySelector("[data-hidi-home-bag-count=\\"true\\"]");if((count>0&&!has)||(count===0&&has)){render();break;}}});mo.observe(document.body,{childList:true,subtree:true});}};' +
  'window.addEventListener("hidi-cart-updated",e=>{if(typeof e.detail==="number"){count=e.detail;render();}else void sync(true);});' +
  'window.addEventListener("hidi-wishlist-updated",render);' +
  'window.addEventListener("storage",e=>{if(e.key===null||e.key==="hidi_cart_session")void sync(true);if(e.key===null||e.key==="hidi_wishlist")render();});' +
  'window.addEventListener("focus",()=>{render();void sync(true);});' +
  'window.addEventListener("pageshow",()=>{render();void sync(true);});' +
  'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();' +
  '})();</script>';

export function patchLandingHtml(html, oldBundlePath, newBundlePath) {
  let out = patchHeroFitStyle(html);
  out = out.replace(/<link\b[^>]*\/(?:brand\/reel-posters|media-performance\/assets\/poster-)[^>]*>\s*/gi, "");
  out = out.replace(/<link\b[^>]*rel=["']preconnect["'][^>]*zealous-bay-013205300\.1\.azurestaticapps\.net[^>]*>\s*/gi, "");
  out = out.replace(/<link\b[^>]*data-hidi-hero-preload=["']true["'][^>]*>\s*/gi, "");
  const heroPreloadMatch = out.match(/<img\b[^>]*data-hidi-first-image=["']true["'][^>]*\bsrc=["']([^"']+)["']/i);
  if (heroPreloadMatch?.[1] && out.includes("</head>")) {
    out = out.replace("</head>", `<link rel="preload" as="image" fetchpriority="high" data-hidi-hero-preload="true" href="${heroPreloadMatch[1]}" /></head>`);
  }
  out = out.replace(/<aside\b[^>]*data-hidi-top-marquee=["']true["'][\s\S]*?<\/aside>/gi, "");
  out = out.replace(/(<body\b[^>]*>)/i, `$1${TOP_MARQUEE_HTML}`);
  const nextTitle = "<title>Latest Women Indian Wear Online | HIDI India</title>";
  if (/<title>[^<]*<\/title>/i.test(out)) {
    out = out.replace(/<title>[^<]*<\/title>/i, nextTitle);
  } else if (/<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, `${nextTitle}</head>`);
  }
  out = out.replaceAll("Shipping is ₹0.00 on every order", "Free delivery above ₹3,000. Delivery charges apply on orders up to ₹3,000.");
  out = out.replaceAll("Contact@hidiindia.com", "Contact@hidifashions.com");
  out = out.replaceAll("/media-performance/assets/logo-34417d2c676e3317.png", "/brand/hidi-logo-header-compact.png?v=20261224d");
  out = out.replaceAll("./assets/images/hidi-logo.png", "/brand/hidi-logo-header-compact.png?v=20261224d");
  out = out.replaceAll("/assets/images/hidi-logo.png", "/brand/hidi-logo-header-compact.png?v=20261224d");
  out = out.replace(
    /(<img\b[^>]*?)\bsrc=["']data:image\/png;base64,[^"']+["']([^>]*?\balt=["']HIDI\s*[—-]\s*Wear the feeling["'][^>]*>)/gi,
    '$1src="/brand/hidi-logo-header-compact.png?v=20261224d"$2',
  );
  out = out.replace(/\/brand\/hidi-logo-header-compact\.png(?:\?v=[A-Za-z0-9_-]+)?/g, "/brand/hidi-logo-header-compact.png?v=20261224d");
  out = out.replaceAll('width="265" height="139"', 'width="265" height="122"');
  out = out.replaceAll("./hidi-brand-full-20260929-r4-180.png", "/brand/hidi-brand-180.png?v=20261224d");
  out = out.replace(/\/brand\/hidi-brand-180\.png(?:\?v=[A-Za-z0-9_-]+)?/g, "/brand/hidi-brand-180.png?v=20261224d");
  out = out.replace(/\/media-performance\/assets\/icon-[a-f0-9]+-(16|32|48|64)\.png/gi, "/brand/hidi-icon-$1.png?v=20261224d");
  out = out.replace(/\/brand\/hidi-icon-(16|32|48|64)\.png(?:\?v=[A-Za-z0-9_-]+)?/g, "/brand/hidi-icon-$1.png?v=20261224d");
  // Remove any baked-in mobile-only <source> or mobileUrl bootstrap fields from SSR HTML.
  out = out.replace(/<source\s+media=["']\(max-width:\s*700px\)["'][^>]*>\s*/gi, "");
  out = out.replace(/,"mobile(?:Url|AssetId|OriginalName)":"[^"]*"/g, "");
  if (oldBundlePath && newBundlePath && oldBundlePath !== newBundlePath) {
    out = out.replaceAll(oldBundlePath, newBundlePath);
  }
  out = out.replace(/<button\b[^>]*class="[^"]*footer-app-download[^"]*"[\s\S]*?<\/button>/gi, "");
  out = out.replace(/<script\b[^>]*data-hidi-ad-reels-script=["']true["'][\s\S]*?<\/script>/gi, "");
  out = out.replace(/<script\b[^>]*data-hidi-customer-reviews-script=["']true["'][\s\S]*?<\/script>/gi, "");
  out = out.replace(/<script\b[^>]*data-hidi-offer-popup-script=["']true["'][\s\S]*?<\/script>/gi, "");
  out = out.replace(/<script\b[^>]*data-hidi-media-protect-script=["']true["'][\s\S]*?<\/script>/gi, "");
  out = out.replace(/<script\b[^>]*data-hidi-bag-badge-script=["']true["'][\s\S]*?<\/script>/gi, "");
  out = out.replace(/<a\b[^>]*data-hidi-whatsapp-float=["']true["'][\s\S]*?<\/a>/gi, "");
  out = patchSocialUrls(out);
  if (!out.includes("daily-dose.webp?v=20261226\" rel") && !out.includes("data-hidi-daily-dose-preload") && /<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, '<link rel="preload" as="image" data-hidi-daily-dose-preload="true" href="/brand/reel-posters/daily-dose.webp?v=20261226"></head>');
  }
  if (/<\/body>/i.test(out)) {
    out = out.replace(/<\/body>/i, `${WHATSAPP_FLOAT_HTML}${AD_VIDEOS_STOREFRONT_SCRIPT}${CUSTOMER_REVIEWS_SCRIPT}${OFFER_POPUP_SCRIPT}${MEDIA_PROTECT_SCRIPT}${BAG_BADGE_SCRIPT}</body>`);
  }
  return out;
}

export function patchHeroMediaServer(source) {
  let code = source.replace(/\r\n/g, "\n");
  // Optimize oversized /api/hidi/hero-asset/ brand & landing PNG/JPG/WebP images on the fly to cached WebP
  const handlerCreateAnchor = "export function createHeroMediaHandler({ origin, hasStorefront }) {";
  const handlerReturnAnchor = "  return async function handleHeroMedia(request, response, pathname) {";
  if (
    !code.includes("hidiHeroAssetWebpCache") &&
    code.includes(handlerCreateAnchor) &&
    code.includes(handlerReturnAnchor)
  ) {
    const helperCode =
      "\n  const hidiHeroAssetWebpCache = new Map();\n" +
      "  let hidiHeroSharp = null;\n" +
      "  const getHidiHeroSharp = () => {\n" +
      "    if (hidiHeroSharp !== null) return hidiHeroSharp;\n" +
      "    try {\n" +
      "      const { createRequire } = process.getBuiltinModule ? process.getBuiltinModule(\"node:module\") : {};\n" +
      "      if (createRequire) {\n" +
      "        const { resolve: hidiResolve } = process.getBuiltinModule(\"node:path\");\n" +
      "        hidiHeroSharp = createRequire(hidiResolve(\"apps/web/server.js\"))(\"next/dist/server/image-optimizer.js\").getSharp(1, false);\n" +
      "      }\n" +
      "    } catch {}\n" +
      "    if (!hidiHeroSharp) hidiHeroSharp = false;\n" +
      "    return hidiHeroSharp;\n" +
      "  };\n";
    const wrapperCode =
      "  return async function handleHeroMedia(request, response, pathname) {\n" +
      "    const hidiAccept = String(request.headers?.accept || \"\");\n" +
      "    if (\n" +
      "      request.method === \"GET\" &&\n" +
      "      !request.headers?.range &&\n" +
      "      pathname.startsWith(\"/api/hidi/hero-asset/brand/\") &&\n" +
      "      /\\.(?:png|jpe?g|webp)$/i.test(pathname) &&\n" +
      "      hidiAccept.includes(\"image/webp\")\n" +
      "    ) {\n" +
      "      const cachedEntry = hidiHeroAssetWebpCache.get(pathname);\n" +
      "      if (cachedEntry) {\n" +
      "        if (request.headers?.[\"if-none-match\"] === cachedEntry.etag) {\n" +
      "          response.writeHead(304, { ETag: cachedEntry.etag, \"Cache-Control\": \"public, max-age=31536000, immutable\", Vary: \"Accept\" });\n" +
      "          response.end();\n" +
      "          return true;\n" +
      "        }\n" +
      "        response.writeHead(200, {\n" +
      "          \"Content-Type\": \"image/webp\",\n" +
      "          \"Content-Length\": cachedEntry.bytes.length,\n" +
      "          \"Cache-Control\": \"public, max-age=31536000, immutable\",\n" +
      "          ETag: cachedEntry.etag,\n" +
      "          Vary: \"Accept\",\n" +
      "          \"X-Content-Type-Options\": \"nosniff\",\n" +
      "        });\n" +
      "        response.end(cachedEntry.bytes);\n" +
      "        return true;\n" +
      "      }\n" +
      "      const sharpFn = getHidiHeroSharp();\n" +
      "      if (sharpFn) {\n" +
      "        const { PassThrough } = process.getBuiltinModule(\"node:stream\");\n" +
      "        const { createHash: hidiHash } = process.getBuiltinModule(\"node:crypto\");\n" +
      "        const cap = new PassThrough();\n" +
      "        const capHeaders = Object.create(null);\n" +
      "        const chunks = [];\n" +
      "        cap.statusCode = 200;\n" +
      "        cap.headersSent = false;\n" +
      "        cap.setHeader = (k, v) => { capHeaders[String(k).toLowerCase()] = v; };\n" +
      "        cap.getHeader = (k) => capHeaders[String(k).toLowerCase()];\n" +
      "        cap.removeHeader = (k) => { delete capHeaders[String(k).toLowerCase()]; };\n" +
      "        cap.writeHead = (code, hdrs) => { cap.statusCode = code; cap.headersSent = true; if (hdrs) for (const [k, v] of Object.entries(hdrs)) cap.setHeader(k, v); return cap; };\n" +
      "        cap.on(\"data\", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));\n" +
      "        const done = new Promise((res) => { cap.on(\"end\", res); cap.on(\"error\", res); });\n" +
      "        const handled = await handleHeroMediaInner(request, cap, pathname);\n" +
      "        if (!handled) return false;\n" +
      "        await done;\n" +
      "        const rawBuf = Buffer.concat(chunks);\n" +
      "        const rawType = String(capHeaders[\"content-type\"] || \"\");\n" +
      "        if (cap.statusCode === 200 && rawType.startsWith(\"image/\") && rawBuf.length > 80_000) {\n" +
      "          try {\n" +
      "            const maxW = pathname.includes(\"/brand/landing-media/\") ? 720 : 1440;\n" +
      "            const out = await sharpFn(rawBuf, { limitInputPixels: 100000000, sequentialRead: true }).rotate().resize({ width: maxW, withoutEnlargement: true }).webp({ quality: 76, effort: 2 }).toBuffer();\n" +
      "            if (out.length < rawBuf.length) {\n" +
      "              const etag = '\"' + hidiHash(\"sha256\").update(out).digest(\"hex\").slice(0, 24) + '\"';\n" +
      "              if (hidiHeroAssetWebpCache.size > 60) hidiHeroAssetWebpCache.clear();\n" +
      "              hidiHeroAssetWebpCache.set(pathname, { bytes: out, etag });\n" +
      "              response.writeHead(200, {\n" +
      "                \"Content-Type\": \"image/webp\",\n" +
      "                \"Content-Length\": out.length,\n" +
      "                \"Cache-Control\": \"public, max-age=31536000, immutable\",\n" +
      "                ETag: etag,\n" +
      "                Vary: \"Accept\",\n" +
      "                \"X-Content-Type-Options\": \"nosniff\",\n" +
      "              });\n" +
      "              response.end(out);\n" +
      "              return true;\n" +
      "            }\n" +
      "          } catch {}\n" +
      "        }\n" +
      "        response.writeHead(cap.statusCode, capHeaders);\n" +
      "        response.end(rawBuf);\n" +
      "        return true;\n" +
      "      }\n" +
      "    }\n" +
      "    return handleHeroMediaInner(request, response, pathname);\n" +
      "  };\n" +
      "  async function handleHeroMediaInner(request, response, pathname) {";
    code = code.replace(handlerCreateAnchor, handlerCreateAnchor + helperCode);
    code = code.replace(handlerReturnAnchor, wrapperCode);
  }
  const innerCallAnchor = "    return handleHeroMediaInner(request, response, pathname);";
  code = code.replace(/\/\* HIDI_VIDEO_RANGE_HOOK_START \*\/[\s\S]*?\/\* HIDI_VIDEO_RANGE_HOOK_END \*\/\n?/g, "");
  code = code.replace(/\n[ \t]*const hidiHeroVideoRangeCap = \/\\\.\(\?:mp4\|webm\|mov\)\$\/i\.test\(pathname\);[\s\S]*?return handleHeroMediaInner\(reqForVideo, response, pathname\);\n[ \t]*\}\n(?=[ \t]*return handleHeroMediaInner\(request, response, pathname\);)/g, "\n");
  if (!code.includes("hidiHeroVideoRangeCap") && code.includes(innerCallAnchor)) {
    const videoRangeHook =
      "/* HIDI_VIDEO_RANGE_HOOK_START */\n" +
      "    const hidiHeroVideoRangeCap = /\\.(?:mp4|webm|mov)$/i.test(pathname);\n" +
      "    if (hidiHeroVideoRangeCap && (request.method === \"GET\" || request.method === \"HEAD\")) {\n" +
      "      try {\n" +
      "        if (pathname.startsWith(\"/api/hidi/hero-asset/\") && !pathname.includes(\"..\")) {\n" +
      "          const hidiFs = process.getBuiltinModule ? process.getBuiltinModule(\"node:fs\") : null;\n" +
      "          const hidiPath = process.getBuiltinModule ? process.getBuiltinModule(\"node:path\") : null;\n" +
      "          if (hidiFs && hidiPath) {\n" +
      "            const subPath = pathname.slice(\"/api/hidi/hero-asset/\".length).replace(/^\\/+/, \"\");\n" +
      "            const optFile = hidiPath.resolve(\"dist/brand/optimized-hero-media\", subPath);\n" +
      "            const optRoot = hidiPath.resolve(\"dist/brand/optimized-hero-media\");\n" +
      "            if (optFile.startsWith(optRoot + hidiPath.sep) && hidiFs.existsSync(optFile)) {\n" +
      "              const st = hidiFs.statSync(optFile);\n" +
      "              const etag = '\"opt-' + st.size + '-' + Math.trunc(st.mtimeMs) + '\"';\n" +
      "              if (request.headers?.[\"if-none-match\"] === etag) {\n" +
      "                response.writeHead(304, { ETag: etag, \"Cache-Control\": \"public, max-age=31536000, immutable\" });\n" +
      "                response.end();\n" +
      "                return true;\n" +
      "              }\n" +
      "              const rawRange = String(request.headers?.range || \"\").trim();\n" +
      "              const mRange = /^bytes=(\\d*)-(\\d*)$/i.exec(rawRange);\n" +
      "              if (mRange && (mRange[1] || mRange[2])) {\n" +
      "                const total = st.size;\n" +
      "                const start = mRange[1] ? Number(mRange[1]) : Math.max(0, total - Number(mRange[2]));\n" +
      "                let end = mRange[2] && mRange[1] ? Math.min(total - 1, Number(mRange[2])) : total - 1;\n" +
      "                if (!mRange[2] || (end - start + 1) > 25165824) {\n" +
      "                  const cap = start === 0 ? 6291455 : 25165823;\n" +
      "                  end = Math.min(end, start + cap);\n" +
      "                }\n" +
      "                if (Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && start <= end && start < total) {\n" +
      "                  response.writeHead(206, {\n" +
      "                    \"Content-Type\": \"video/mp4\",\n" +
      "                    \"Content-Length\": end - start + 1,\n" +
      "                    \"Content-Range\": \"bytes \" + start + \"-\" + end + \"/\" + total,\n" +
      "                    \"Accept-Ranges\": \"bytes\",\n" +
      "                    \"Cache-Control\": \"public, max-age=31536000, immutable\",\n" +
      "                    ETag: etag,\n" +
      "                    \"X-Content-Type-Options\": \"nosniff\",\n" +
      "                  });\n" +
      "                  if (request.method === \"HEAD\") { response.end(); return true; }\n" +
      "                  hidiFs.createReadStream(optFile, { start, end }).pipe(response);\n" +
      "                  return true;\n" +
      "                }\n" +
      "              }\n" +
      "              response.writeHead(200, {\n" +
      "                \"Content-Type\": \"video/mp4\",\n" +
      "                \"Content-Length\": st.size,\n" +
      "                \"Accept-Ranges\": \"bytes\",\n" +
      "                \"Cache-Control\": \"public, max-age=31536000, immutable\",\n" +
      "                ETag: etag,\n" +
      "                \"X-Content-Type-Options\": \"nosniff\",\n" +
      "              });\n" +
      "              if (request.method === \"HEAD\") { response.end(); return true; }\n" +
      "              hidiFs.createReadStream(optFile).pipe(response);\n" +
      "              return true;\n" +
      "            }\n" +
      "          }\n" +
      "        }\n" +
      "      } catch {}\n" +
      "      const rawRange = String(request.headers?.range || \"\").trim();\n" +
      "      const openMatch = /^bytes=(\\d+)-$/i.exec(rawRange);\n" +
      "      const reqForVideo = openMatch\n" +
      "        ? Object.create(request, { headers: { value: { ...request.headers, range: \"bytes=\" + openMatch[1] + \"-\" + (Number(openMatch[1]) + (Number(openMatch[1]) === 0 ? 6291455 : 25165823)) } } })\n" +
      "        : request;\n" +
      "      return handleHeroMediaInner(reqForVideo, response, pathname);\n" +
      "    }\n" +
      "/* HIDI_VIDEO_RANGE_HOOK_END */\n";
    code = code.replace(innerCallAnchor, () => videoRangeHook + innerCallAnchor);
  }
  const publicMobileBlock =
    'desktopPosition: normalizePosition(raw.desktopPosition), mobilePosition: normalizePosition(raw.mobilePosition), fitMode: normalizeFitMode(raw.fitMode),\n' +
    '    ...(!imagesOnly && raw.type === "image" && typeof raw.mobileAssetId === "string" && raw.mobileAssetId && typeof raw.mobileUrl === "string" && raw.mobileUrl\n' +
    '      ? { mobileAssetId: raw.mobileAssetId, mobileUrl: canonicalMediaUrl(raw.mobileUrl), mobileOriginalName: typeof raw.mobileOriginalName === "string" ? raw.mobileOriginalName : "" } : {}) };';
  if (code.includes(publicMobileBlock)) {
    code = code.replaceAll(
      publicMobileBlock,
      "desktopPosition: normalizePosition(raw.desktopPosition), mobilePosition: normalizePosition(raw.mobilePosition), fitMode: normalizeFitMode(raw.fitMode) };",
    );
  }
  const reqMobileBlock =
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
  if (code.includes(reqMobileBlock)) {
    code = code.replaceAll(
      reqMobileBlock,
      "    used.add(asset.id);\n" +
        '    return { ...publicMediaItem({ ...asset, assetId: asset.id, desktopPosition: item.desktopPosition, mobilePosition: item.mobilePosition,\n' +
        '      fitMode: item.fitMode, altText: typeof item.altText === "string" ? item.altText.trim().slice(0, 220) : "" }, imagesOnly) };',
    );
  }
  // Remove any previously injected ad-videos helpers/handlers (whether marked or unmarked from initial release)
  code = code.replace(/\/\* HIDI_AD_VIDEOS_CODE_START \*\/[\s\S]*?\/\* HIDI_AD_VIDEOS_CODE_END \*\/\n?/g, "");
  code = code.replace(/\nconst AD_VIDEOS_DEFAULTS =[\s\S]*?async function saveAdVideos\([\s\S]*?\n\}\n*(?=\nfunction publicLandingConfig)/g, "\n");
  code = code.replace(/\/\* HIDI_AD_VIDEOS_HANDLERS_START \*\/[\s\S]*?\/\* HIDI_AD_VIDEOS_HANDLERS_END \*\/\n?/g, "");
  code = code.replace(/\n\s*if \(pathname === "\/api\/hidi\/landing-media-ad-videos"\)[\s\S]*?\/api\/hidi\/landing-media-ad-videos-restore"[\s\S]*?return true;\n\s*\}\n*(?=\n[ \t]*if \(pathname === "\/api\/hidi\/landing-media-range-text"\))/g, "\n");

  const serverCodeWrapped = `/* HIDI_AD_VIDEOS_CODE_START */\n${AD_VIDEOS_SERVER_CODE}\n/* HIDI_AD_VIDEOS_CODE_END */`;
  const serverHandlersWrapped = `/* HIDI_AD_VIDEOS_HANDLERS_START */\n${AD_VIDEOS_SERVER_HANDLERS}\n/* HIDI_AD_VIDEOS_HANDLERS_END */`;

  if (code.includes("function publicLandingConfig(raw, rangeText = null, adVideos = null) {")) {
    code = code.replace(
      "function publicLandingConfig(raw, rangeText = null, adVideos = null) {",
      () => `${serverCodeWrapped}\nfunction publicLandingConfig(raw, rangeText = null, adVideos = null) {`,
    );
    code = code.replace(
      /([ \t]*)if \(pathname === "\/api\/hidi\/landing-media-range-text"\) \{/,
      (_, indent) => `${serverHandlersWrapped}\n${indent}if (pathname === "/api/hidi/landing-media-range-text") {`,
    );
  } else if (code.includes("function publicLandingConfig(raw, rangeText = null) {")) {
    const serverUpdates = [
      ["function publicLandingConfig(raw, rangeText = null) {", `${serverCodeWrapped}\nfunction publicLandingConfig(raw, rangeText = null, adVideos = null) {`],
      ["rangeText: publicRangeText(rangeText),", "rangeText: publicRangeText(rangeText),\n    adVideos: publicAdVideos(adVideos),"],
      [
        "const [media,text]=await Promise.all([storageGetJson(LANDING_CURRENT_KEY),storageGetJson(RANGE_TEXT_KEY)]);\n        value = publicLandingConfig(media,text);",
        "const [media,text,adVideos]=await Promise.all([storageGetJson(LANDING_CURRENT_KEY),storageGetJson(RANGE_TEXT_KEY),storageGetJson(AD_VIDEOS_KEY)]);\n        value = publicLandingConfig(media,text,adVideos);",
      ],
      ['if (pathname === "/api/hidi/landing-media-range-text") {', `${serverHandlersWrapped}\n      if (pathname === "/api/hidi/landing-media-range-text") {`],
    ];
    for (const [anchor, replacement] of serverUpdates) {
      if (!code.includes(anchor)) {
        throw new Error(`Expected hero-media.mjs anchor: ${anchor}`);
      }
      code = code.replace(anchor, () => replacement);
    }
  }
  return code;
}

export function patchLandingAdminHtml(source) {
  let html = source.replace(/\r\n/g, "\n");
  const singleHeroSection =
    '<section id="heroDeviceImages" class="hero-device-images" hidden aria-labelledby="heroDeviceTitle">\n' +
    '  <h3 id="heroDeviceTitle">Hero banner image</h3>\n' +
    '  <p class="hint">Upload one image for this slide. It automatically adjusts and scales proportionally across mobile, tablet, and desktop screens.</p>\n' +
    '  <div class="hero-device-grid" style="grid-template-columns:1fr">\n' +
    '    <div><strong>Single responsive image</strong><p class="hint">Recommended 1920 × 1080 px · scales without distortion or cropping</p><p id="heroDesktopName" class="hero-device-name"></p><button id="heroReplaceDesktop" type="button" class="btn secondary">Replace hero image</button><input id="heroDesktopFile" type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden></div>\n' +
    '    <div hidden aria-hidden="true"><p id="heroMobileName" class="hero-device-name"></p><button id="heroReplaceMobile" type="button" hidden></button><input id="heroMobileFile" type="file" hidden><button id="heroRemoveMobile" type="button" hidden></button></div>\n' +
    '  </div>\n' +
    '  <p class="hint">Review both previews above using this single image, then <strong>Publish banner</strong>.</p>\n' +
    '</section>';
  if (html.includes('id="heroDeviceImages"')) {
    html = html.replace(/<section id="heroDeviceImages"[\s\S]*?<\/section>/, singleHeroSection);
  }
  if (html.includes("function renderHeroDeviceImages()")) {
    html = html.replace(
      "  $('heroDesktopName').textContent=item.originalName || 'Desktop image';",
      "  item.mobileAssetId=null;delete item.mobileUrl;delete item.mobileOriginalName;\n  $('heroDesktopName').textContent=item.originalName || 'Hero image';",
    );
  }
  const previewMobileLine =
    "const deviceAsset=isHero() && side===\"mobile\" && asset.type===\"image\" && asset.mobileUrl ? {...asset,url:asset.mobileUrl} : asset;";
  if (html.includes(previewMobileLine)) {
    html = html.replaceAll(previewMobileLine, "const deviceAsset=asset;");
  }
  // Strip any previously injected ad-videos CSS/HTML/JS before re-injecting current version cleanly
  html = html.replace(/\/\* HIDI_AD_VIDEOS_CSS_START \*\/[\s\S]*?\/\* HIDI_AD_VIDEOS_CSS_END \*\/\n?/g, "");
  html = html.replace(/\n\.ad-videos-card\{[\s\S]*?\.ad-video-upload-progress\{[^\n]+\}\n*(?=\n<\/style>)/g, "");
  html = html.replace(/<!-- HIDI_AD_VIDEOS_HTML_START -->[\s\S]*?<!-- HIDI_AD_VIDEOS_HTML_END -->\n?/g, "");
  html = html.replace(/<details class="card ad-videos-card" id="adVideosEditor"[\s\S]*?<\/details>\n*/g, "");
  html = html.replace(/\/\* HIDI_AD_VIDEOS_JS_START \*\/[\s\S]*?\/\* HIDI_AD_VIDEOS_JS_END \*\/\n?/g, "");
  html = html.replace(/\nconst adVideosDefaults =[\s\S]*?\$\("adVideosRestore"\)\.onclick\s*=[^\n]+;\n*(?=\nfunction updateCurrent\(current\))/g, "\n");
  html = html.replace(/[ \t]*loadAdVideos\(\)\.catch\(error=>adVideosSay\(error\.message,true\)\);\n?/g, "");

  if (html.includes("</style>")) {
    html = html.replace("</style>", () => `/* HIDI_AD_VIDEOS_CSS_START */\n${AD_VIDEOS_ADMIN_CSS}\n/* HIDI_AD_VIDEOS_CSS_END */\n</style>`);
  }
  if (html.includes('<div class="work-grid">')) {
    html = html.replace('<div class="work-grid">', () => `<!-- HIDI_AD_VIDEOS_HTML_START -->\n${AD_VIDEOS_ADMIN_HTML}\n<!-- HIDI_AD_VIDEOS_HTML_END -->\n<div class="work-grid">`);
  }
  if (html.includes("function updateCurrent(current)")) {
    html = html.replace("function updateCurrent(current)", () => `/* HIDI_AD_VIDEOS_JS_START */\n${AD_VIDEOS_ADMIN_JS}\n/* HIDI_AD_VIDEOS_JS_END */\nfunction updateCurrent(current)`);
  }
  if (html.includes("loadRangeText().catch(")) {
    html = html.replace(
      /([ \t]*)loadRangeText\(\)\.catch\(/,
      "$1loadAdVideos().catch(error=>adVideosSay(error.message,true));\n$1loadRangeText().catch(",
    );
  }
  return html;
}

export function patchPaintPerformanceHero(source) {
  let code = source.replace(/\r\n/g, "\n");
  const mobileSpread = ',...(item.type==="image"&&item.mobileUrl?{mobileAssetId:item.mobileAssetId,mobileUrl:item.mobileUrl}:{})';
  if (code.includes(mobileSpread)) {
    code = code.replaceAll(mobileSpread, "");
  }
  return code;
}

export function patchPaintPerformanceHead(source) {
  let code = source.replace(/\r\n/g, "\n");
  code = code.replace(
    /\bconst logoData=\(\(\)=>\{[\s\S]*?\}\)\(\);/,
    "const logoData=null;",
  );
  code = code.replace(
    /\bconst iconMarkup=\(\(\)=>\{[\s\S]*?\}\)\(\);/,
    "const iconMarkup=null;",
  );
  return code;
}

export function patchSeoSitemap(source) {
  let code = source.replace(/\r\n/g, "\n");
  if (!code.includes("'/collections/twin-tales'")) {
    code = code.replace(
      "'/collections/ananyas-pick'",
      "'/collections/ananyas-pick', '/collections/twin-tales'",
    );
  }
  return code;
}

export function patchSeoMetadata(source) {
  let code = source.replace(/\r\n/g, "\n");
  const newHomeMeta =
    "  '/': {title: 'Latest Women Indian Wear Online | HIDI India', description: 'Shop latest women indian wear online at HIDI India. Explore stylish kurta sets for everyday wear, office wear and special occasions.'},";
  if (!code.includes("'Latest Women Indian Wear Online | HIDI India'")) {
    code = code.replace(
      /\s*'\/':\s*\{title:\s*'HIDI India Official Store \| Women(?:\u2019|\\u2019)s Kurta Sets'[^}]*\},/,
      `\n${newHomeMeta}`,
    );
  }
  const newAboutMeta =
    `  '/about': {title: "About HIDI India | Women's Ethnic Fashion Brand", description: "Discover HIDI India, a women's ethnic fashion brand offering elegant designs, contemporary styles and comfortable Indian wear for everyday wear, work and special occasions.", keywords: "HIDI India, Women's Ethnic Occasion Wear, Elegant ethnic wear brand, Indian ethnic fashion brand, Modern ethnic fashion for women"},`;
  if (!code.includes(`"About HIDI India | Women's Ethnic Fashion Brand"`)) {
    code = code.replace(
      /\s*'\/about':\s*\{title:\s*'About HIDI & Ananya Nagalla \| HIDI India'[^}]*\},/,
      `\n${newAboutMeta}`,
    );
  }
  const collectionOverrides = [
    [
      "Shop Women's Workwear Ethnic Wear Online | HIDI",
      /\s*'\/collections\/work-wear':\s*\{title:\s*'Work Wear Kurta Sets for Women \| HIDI India'[^}]*\},/,
      `  '/collections/work-wear': {title: "Shop Women's Workwear Ethnic Wear Online | HIDI", description: "Shop women's work wear kurta sets online at HIDI India. Explore elegant printed and embroidered styles designed for comfortable, stylish everyday and office wear.", keywords: "Women's Work Wear Kurtas, Office Wear Kurtas for Women, Work Wear Kurta Sets for Women, Office Wear Kurta Sets, Buy Office Wear Kurtas Online"},`,
    ],
    [
      "Women's Casual Wear Kurta Sets Online | HIDI India",
      /\s*'\/collections\/casual-wear':\s*\{title:\s*'Casual Wear Kurta Sets for Women \| HIDI India'[^}]*\},/,
      `  '/collections/casual-wear': {title: "Women's Casual Wear Kurta Sets Online | HIDI India", description: "Shop women's casual wear online at HIDI India. Explore stylish printed kurta sets, floral designs and comfortable ethnic outfits perfect for everyday wear.", keywords: "Women's Casual Wear, Casual Wear for Women Online, Women's Casual Kurta Sets, Casual Ethnic Wear for Women, Daily Wear Kurta Sets for Women"},`,
    ],
    [
      "Women's Ethnic Occasion Wear & Anarkali Sets | HIDI",
      /\s*'\/collections\/occasional-wear':\s*\{title:\s*'Occasion Wear Kurta Sets for Women \| HIDI India'[^}]*\},/,
      `  '/collections/occasional-wear': {title: "Women's Ethnic Occasion Wear & Anarkali Sets | HIDI", description: "Shop women's occasion wear online at HIDI India. Explore elegant embroidered kurta sets, Anarkali outfits and stylish ethnic wear for festive celebrations and special occasions.", keywords: "Women's Occasion Wear, Occasion Wear for Women Online, Women's Ethnic Occasion Wear, Occasion Wear Kurta Sets, Party Wear Kurta Sets for Women"},`,
    ],
  ];
  for (const [marker, pattern, replacement] of collectionOverrides) {
    if (!code.includes(marker)) {
      code = code.replace(pattern, `\n${replacement}`);
    }
  }
  if (!code.includes("field === 'keywords' && metadata.keywords")) {
    code = code.replace(
      "  const updated = head.replace(/(<title\\b[^>]*>)[\\s\\S]*?(<\\/title>)/gi, (_, open, close) => {",
      "  let updated = head.replace(/(<title\\b[^>]*>)[\\s\\S]*?(<\\/title>)/gi, (_, open, close) => {",
    );
    code = code.replace(
      "        : ['description', 'og:description', 'twitter:description'].includes(field) ? metadata.description\n        : field === 'og:site_name' ? 'HIDI India' : null;",
      "        : ['description', 'og:description', 'twitter:description'].includes(field) ? metadata.description\n        : field === 'keywords' && metadata.keywords ? metadata.keywords\n        : field === 'og:site_name' ? 'HIDI India' : null;",
    );
    code = code.replace(
      "  return /<meta\\b[^>]*\\bproperty\\s*=\\s*([\"'])og:site_name\\1/i.test(updated)",
      "  if (metadata.keywords && !/<meta\\b[^>]*\\bname\\s*=\\s*([\"'])keywords\\1/i.test(updated)) {\n    updated += '<meta name=\"keywords\" content=\"' + escapeMetadata(metadata.keywords).replace(/'/g, '&#39;') + '\">';\n  }\n  return /<meta\\b[^>]*\\bproperty\\s*=\\s*([\"'])og:site_name\\1/i.test(updated)",
    );
  }
  if (!code.includes("if (metadata.keywords) {")) {
    code = code.replace(
      "      for (const node of document.head.querySelectorAll('meta[property=\"og:title\"],meta[name=\"twitter:title\"]')) {\n        const title = metadata.socialTitle || metadata.title;\n        if (node.content !== title) node.content = title;\n      }\n    }",
      "      for (const node of document.head.querySelectorAll('meta[property=\"og:title\"],meta[name=\"twitter:title\"]')) {\n        const title = metadata.socialTitle || metadata.title;\n        if (node.content !== title) node.content = title;\n      }\n      if (metadata.keywords) {\n        const keywordNodes = [...document.head.querySelectorAll('meta[name=\"keywords\"]')];\n        if (keywordNodes.length) {\n          for (const node of keywordNodes) {\n            if (node.content !== metadata.keywords) node.content = metadata.keywords;\n          }\n        } else if (typeof document.createElement === 'function' && typeof document.head.appendChild === 'function') {\n          const node = document.createElement('meta');\n          node.name = 'keywords'; node.content = metadata.keywords;\n          document.head.appendChild(node);\n        }\n      }\n    }",
    );
    code = code.replace(
      "meta[name=\"description\"],meta[property=\"og:title\"]",
      "meta[name=\"description\"],meta[name=\"keywords\"],meta[property=\"og:title\"]",
    );
  }
  if (!code.includes("'/collections/twin-tales':")) {
    const ananyaMeta =
      "'/collections/ananyas-pick': {title: 'Ananya\\u2019s Pick: Women\\u2019s Indian Wear | HIDI India', description: 'Discover Ananya\\u2019s Pick at HIDI, an edit of women\\u2019s Indian wear. Browse selected styles and check garment details, current prices and size information.'},";
    const ananyaLiteral =
      "'/collections/ananyas-pick': {title: 'Ananya’s Pick: Women’s Indian Wear | HIDI India', description: 'Discover Ananya’s Pick at HIDI, an edit of women’s Indian wear. Browse selected styles and check garment details, current prices and size information.'},";
    const twinEntry =
      `\n  '/collections/twin-tales': {title: "Stylish Women's Co-ord Sets & Kurta Sets | HIDI India", description: "Explore HIDI India's Twin Tales Collection featuring stylish women's co-ord sets and embroidered kurta sets. Discover elegant ethnic styles for every occasion.", keywords: "Women's co-ord sets, Stylish co-ord sets for women, Ethnic co-ord sets for women"},`;
    if (code.includes(ananyaLiteral)) {
      code = code.replace(ananyaLiteral, `${ananyaLiteral}${twinEntry}`);
    } else if (code.includes(ananyaMeta)) {
      code = code.replace(ananyaMeta, `${ananyaMeta}${twinEntry}`);
    }
  }
  if (!code.includes("Stylish Women's Co-ord Sets & Kurta Sets | HIDI India")) {
    code = code.replace(
      /\s*'\/collections\/twin-tales':\s*\{title:\s*'Twin Tales: Coordinated Kurta & Co-ord Sets \| HIDI India'[^}]*\},/,
      `\n  '/collections/twin-tales': {title: "Stylish Women's Co-ord Sets & Kurta Sets | HIDI India", description: "Explore HIDI India's Twin Tales Collection featuring stylish women's co-ord sets and embroidered kurta sets. Discover elegant ethnic styles for every occasion.", keywords: "Women's co-ord sets, Stylish co-ord sets for women, Ethnic co-ord sets for women"},`,
    );
  }
  if (!code.includes("Buy Designer kurta sets for women Online | HIDI INDIA")) {
    code = code.replace(
      /\s*'\/collections\/ananyas-pick':\s*\{title:\s*'Ananya(?:\u2019|\\u2019)s Pick: Women(?:\u2019|\\u2019)s Indian Wear \| HIDI India'[^}]*\},/,
      `\n  '/collections/ananyas-pick': {title: 'Buy Designer kurta sets for women Online | HIDI INDIA', description: 'Explore Designer kurta Sets by HIDI India, featuring elegant women’s ethnic wear, embroidered kurta sets, floral designs and stylish Anarkali outfits for every occasion.', keywords: 'Designer kurta sets for women, Embroidered kurta sets, Anarkali kurta sets online, Stylish Indian wear for women, Three piece kurta sets for women'},`,
    );
  }
  if (!code.includes("'/collections/twin-tales'")) {
    code = code.replace(
      "'/collections/ananyas-pick'",
      "'/collections/ananyas-pick','/collections/twin-tales'",
    );
  } else {
    code = code.replace(
      /(new Set\(\[[^\]]*)'\/collections\/ananyas-pick'(?!,'\/collections\/twin-tales')/,
      "$1'/collections/ananyas-pick','/collections/twin-tales'",
    );
  }
  code = code.replaceAll("Contact@hidiindia.com", "Contact@hidifashions.com");
  code = patchSocialUrls(code);
  return code;
}

export function patchTypographyHandler(source) {
  let code = source.replace(/\r\n/g, "\n");
  const target = "if (pathname.endsWith('.css')) send(req,res,200,publishedCss(state),'text/css; charset=utf-8',{'X-Hidi-Typography-Revision':String(state.revision),...(stale?{'X-Hidi-Typography-Stale':'true'}:{})});";
  const replacement = "if (pathname.endsWith('.css')) send(req,res,200,publishedCss(state),'text/css; charset=utf-8',{'Cache-Control':'public, max-age=60, stale-while-revalidate=300','X-Hidi-Typography-Revision':String(state.revision),...(stale?{'X-Hidi-Typography-Stale':'true'}:{})});";
  if (code.includes(target)) {
    code = code.replace(target, replacement);
  }
  const fontFallback = "'public, max-age=0, must-revalidate'";
  if (code.includes(fontFallback)) {
    code = code.replace(fontFallback, "pathname.endsWith('.woff2')?'public, max-age=604800, stale-while-revalidate=86400':'public, max-age=60, stale-while-revalidate=300'");
  }
  return code;
}

export function patchRuntime(baseDir, overlayDir) {
  const base = resolve(baseDir);
  const overlay = resolve(overlayDir);
  const htmlPath = join(base, "dist/index.html");
  const html = readFileSync(htmlPath, "utf8");
  const scriptMatch = html.match(
    /<script\b(?=[^>]*\btype=["']module["'])(?=[^>]*\bsrc=["'](\.?\/assets\/index-[A-Za-z0-9_-]+\.js)["'])[^>]*><\/script>/i,
  );
  if (!scriptMatch) {
    throw new Error("Expected module entry script in dist/index.html");
  }
  const oldBundlePath = scriptMatch[1];
  const oldBundleRel = oldBundlePath.replace(/^\.?\//, "");
  const bundleBytes = readFileSync(join(base, "dist", oldBundleRel), "utf8");
  const patchedBundle = patchLandingBundle(bundleBytes);
  const digest = createHash("sha256").update(patchedBundle).digest("hex").slice(0, 16);
  const newBundleRel = `assets/index-${digest}.js`;
  const newBundlePath = oldBundlePath.startsWith("./") ? `./${newBundleRel}` : `/${newBundleRel}`;
  const patchedHtml = patchLandingHtml(html, oldBundlePath, newBundlePath);

  const files = {
    "dist/index.html": patchedHtml,
    [`dist/${newBundleRel}`]: patchedBundle,
  };
  const optionalTransforms = [
    ["dist/config.js", patchSocialUrls],
    ["hero-media.mjs", patchHeroMediaServer],
    ["dist/landing-media-control.html", patchLandingAdminHtml],
    ["paint-performance/hero.mjs", patchPaintPerformanceHero],
    ["paint-performance/head.mjs", patchPaintPerformanceHead],
    ["paint-performance/image-hero.mjs", () => SINGLE_IMAGE_HERO_MJS],
    ["seo-discovery/sitemap.mjs", patchSeoSitemap],
    ["seo-discovery/metadata.mjs", patchSeoMetadata],
    ["typography/handler.mjs", patchTypographyHandler],
  ];
  for (const [rel, transformFn] of optionalTransforms) {
    const srcPath = join(base, rel);
    if (!existsSync(srcPath)) continue;
    const prev = readFileSync(srcPath, "utf8");
    const next = transformFn(prev);
    if (next !== prev) {
      files[rel] = next;
    }
  }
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
