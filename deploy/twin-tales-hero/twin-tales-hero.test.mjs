import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { patchLandingBundle, patchLandingHtml, patchRuntime } from "./patch-runtime.mjs";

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
  assert.match(html, /height:auto !important;max-height:min\(100svh,920px\);object-fit:contain/);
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
