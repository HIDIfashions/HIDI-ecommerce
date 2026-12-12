import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { resolve } from "node:path";
import { patchLandingBundle, patchLandingHtml } from "../deploy/twin-tales-hero/patch-runtime.mjs";

const LIVE_ORIGIN = "https://hidiindia.com";
const PORT = Number(process.env.PORT || 3000);
const WEB_PORT = Number(process.env.NEXT_PORT || 3001);
const ROOT = resolve(process.cwd());
const NEXT_SERVER = resolve(ROOT, "apps/web/.next/standalone/apps/web/server.js");

if (!existsSync(NEXT_SERVER)) {
  console.error("Missing Next standalone build. Run `corepack pnpm --filter @hidi/web build` first.");
  process.exit(1);
}

const localCheckoutJs = readFileSync(resolve(ROOT, "deploy/checkout-offers/checkout.js"), "utf8");

function qualifyingSilverCoinGift(subtotalPaise) {
  const s = Math.max(0, Math.round(Number(subtotalPaise) || 0));
  if (s >= 1_500_000) return { code: "SILVER_10G", grams: 10, label: "10g Silver Coin", minSubtotalPaise: 1_500_000, automatic: true };
  if (s >= 1_000_000) return { code: "SILVER_5G", grams: 5, label: "5g Silver Coin", minSubtotalPaise: 1_000_000, automatic: true };
  if (s >= 500_000) return { code: "SILVER_2G", grams: 2, label: "2g Silver Coin", minSubtotalPaise: 500_000, automatic: true };
  return null;
}

const nextEnv = {
  ...process.env,
  PORT: String(WEB_PORT),
  HOSTNAME: "127.0.0.1",
  API_URL: process.env.API_URL || `${LIVE_ORIGIN}/api/store`,
};

const nextChild = spawn(process.execPath, [NEXT_SERVER], {
  cwd: ROOT,
  env: nextEnv,
  stdio: ["ignore", "pipe", "pipe"],
});

nextChild.stdout.on("data", (chunk) => process.stdout.write(`[web] ${chunk}`));
nextChild.stderr.on("data", (chunk) => process.stderr.write(`[web] ${chunk}`));

const landingCache = new Map();
let patchedBundlePath = null;
let patchedBundleCode = null;
let patchedHomeHtml = null;

async function ensurePatchedHome() {
  if (patchedHomeHtml && patchedBundleCode && patchedBundlePath) {
    return { html: patchedHomeHtml, bundlePath: patchedBundlePath, bundleCode: patchedBundleCode };
  }
  const htmlRes = await fetch(`${LIVE_ORIGIN}/`, { headers: { "Accept-Encoding": "identity" } });
  const rawHtml = await htmlRes.text();
  const match = rawHtml.match(/<script type="module" crossorigin src="(\/assets\/index-[A-Za-z0-9_-]+\.js)"><\/script>/);
  if (!match) throw new Error("Could not find entry script in live hidiindia.com HTML");
  const origScriptPath = match[1];
  const jsRes = await fetch(`${LIVE_ORIGIN}${origScriptPath}`, { headers: { "Accept-Encoding": "identity" } });
  const rawJs = await jsRes.text();

  patchedBundlePath = "/assets/index-local-twintales-hero.js";
  patchedBundleCode = patchLandingBundle(rawJs);
  patchedHomeHtml = patchLandingHtml(rawHtml, origScriptPath, patchedBundlePath)
    .replaceAll('"https://zealous-bay-013205300.1.azurestaticapps.net"', '""')
    .replaceAll("https://hidi-performance-posters.pages.dev", "")
    .replaceAll("https://zealous-bay-013205300.1.azurestaticapps.net", "");
  return { html: patchedHomeHtml, bundlePath: patchedBundlePath, bundleCode: patchedBundleCode };
}

function isLiveLandingAsset(pathname) {
  return (
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/media-performance/") ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/video/") ||
    pathname.startsWith("/typography/") ||
    pathname.startsWith("/pricing-assets/") ||
    pathname.startsWith("/offers-assets/") ||
    pathname.startsWith("/privacy-policy-assets/") ||
    pathname.startsWith("/admin-tools-assets/") ||
    pathname.startsWith("/performance/") ||
    pathname.startsWith("/api/hidi/") ||
    pathname.startsWith("/header-burgundy-") ||
    pathname.startsWith("/compact-header-") ||
    pathname.startsWith("/storefront-refinements-") ||
    pathname.startsWith("/homepage-responsive-") ||
    pathname.startsWith("/app-coming-soon-") ||
    pathname === "/hidi-analytics.js" ||
    pathname === "/site.webmanifest" ||
    pathname === "/hidi-brand-full-20260929-r4-180.png"
  );
}

async function handleLiveFetch(req, res, url) {
  if (url.pathname === "/") {
    const { html } = await ensurePatchedHome();
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(html);
    return;
  }
  await ensurePatchedHome();
  if (url.pathname === patchedBundlePath) {
    res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" });
    res.end(patchedBundleCode);
    return;
  }
  if (url.pathname === "/offers-assets/checkout.js") {
    res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" });
    res.end(localCheckoutJs);
    return;
  }

  const key = req.method === "GET" ? url.pathname + url.search : null;
  if (key && landingCache.has(key)) {
    const cached = landingCache.get(key);
    res.writeHead(cached.status, cached.headers);
    res.end(cached.body);
    return;
  }

  const upstream = await fetch(`${LIVE_ORIGIN}${url.pathname}${url.search}`, {
    method: req.method,
    headers: { Accept: req.headers.accept || "*/*" },
  });
  const body = Buffer.from(await upstream.arrayBuffer());
  const headers = {
    "Content-Type": upstream.headers.get("content-type") || "application/octet-stream",
    "Cache-Control": "no-store",
  };
  if (key && upstream.ok && body.length < 5_000_000 && !url.pathname.startsWith("/api/hidi/")) {
    landingCache.set(key, { status: upstream.status, headers, body });
  }
  res.writeHead(upstream.status, headers);
  res.end(body);
}

function proxyToNext(req, res, url) {
  const isCartEndpoint = req.url?.startsWith("/api/store/carts/");
  const headers = { ...req.headers, host: `127.0.0.1:${WEB_PORT}`, "accept-encoding": "identity" };
  const proxyReq = httpRequest(
    { host: "127.0.0.1", port: WEB_PORT, path: url.pathname + url.search, method: req.method, headers },
    (proxyRes) => {
      if (!isCartEndpoint || proxyRes.statusCode !== 200) {
        res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
        proxyRes.pipe(res);
        return;
      }
      const chunks = [];
      proxyRes.on("data", (c) => chunks.push(c));
      proxyRes.on("end", () => {
        const raw = Buffer.concat(chunks);
        try {
          const data = JSON.parse(raw.toString("utf8"));
          if (data && typeof data.subtotalPaise === "number" && !("silverCoinGift" in data)) {
            data.silverCoinGift = qualifyingSilverCoinGift(data.subtotalPaise);
          }
          const out = Buffer.from(JSON.stringify(data), "utf8");
          const outHeaders = { ...proxyRes.headers };
          delete outHeaders["content-length"];
          outHeaders["content-length"] = String(out.length);
          res.writeHead(200, outHeaders);
          res.end(out);
        } catch {
          res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
          res.end(raw);
        }
      });
    },
  );
  proxyReq.on("error", (err) => {
    res.writeHead(502, { "Content-Type": "text/plain" });
    res.end(`Local Next server unavailable: ${err.message}`);
  });
  req.pipe(proxyReq);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
    if (url.pathname === "/" || isLiveLandingAsset(url.pathname)) {
      await handleLiveFetch(req, res, url);
      return;
    }
    proxyToNext(req, res, url);
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(`Preview error: ${err?.message || err}`);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`\nHIDI live-like local preview running at: http://127.0.0.1:${PORT}`);
  console.log(`  - /                    -> Live https://hidiindia.com/ layout patched with Twin Tales + responsive hero`);
  console.log(`  - /collections/*, /cart, /checkout, /offers -> Local Next.js storefront on port ${WEB_PORT}\n`);
});

function shutdown() {
  server.close();
  if (!nextChild.killed) nextChild.kill("SIGTERM");
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
