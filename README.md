# HIDI Commerce

Production full-stack e-commerce platform and storefront for **HIDI India** (`https://hidiindia.com`).

> **Browse → Select size & colour → Bag & Silver Coin Rewards → Checkout → Pay → Track & Review**

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Storefront & Admin UI** (`apps/web`) | Next.js 16 (`next build --webpack`), React 19, TypeScript 5.9, CSS Modules |
| **Commerce API** (`apps/api`) | NestJS 11, Fastify (`@nestjs/platform-fastify`), TypeScript 5.9 |
| **Database & ORM** | Azure SQL / SQL Server via Prisma 7 (`@prisma/adapter-mssql`, `@prisma/adapter-pg`) |
| **Media Storage** | Azure Blob Storage (`@azure/identity`, `@azure/storage-blob`) |
| **Payments** | Razorpay Standard Checkout, signature verification & webhooks, Cash on Delivery (COD), HIDI Wallet Rewards |
| **Shipping & Auth** | Delhivery serviceability/manifest/tracking, MSG91 & Firebase OTP (customers), Supabase Auth (staff/admin), Resend (review follow-ups) |
| **Package Manager** | pnpm `10.15.1` (`corepack`), Node.js `22+` / `24 LTS` recommended |

---

## Key Features

- **Collections & Discovery:** Curated collections including *Daily Dose* (`/collections/casual-wear`), *Chill Vibes* (`/collections/work-wear`), *Pretty Little Plans* (`/collections/occasional-wear`), *Ananya’s Closet* (`/collections/ananyas-pick`), *Twin Tales* (`/collections/twin-tales`), and *Shop All* (`/collections/all`), with live multi-filter search, wishlist persistence, and full responsive layout (`30px`–`2000px+`).
- **Single-Image Responsive Hero:** Admin landing-media manager (`/admin/landing-media`) uses a single hero image upload per image slide that scales proportionally across mobile, tablet, laptop, and desktop viewports with centered **Shop Now** CTA and compact carousel controls.
- **Catalogue Pricing & PDP:** Colour/size variant switching, MRP & 15% discount calculation, PIN-code delivery/COD checks, expandable garment details, and size guide support.
- **Shopping Bag & Checkout Silver Coin Gifts:**
  - Server-authoritative totals with automatic 15-minute inventory reservation (`available = onHand - reserved - safetyStock`).
  - Automatic complimentary **Pure Silver Coin** rewards with visual 3-tier milestone tracker across Bag, Checkout, and Order Confirmation:
    - **₹5,000+** → Free **2g Silver Coin**
    - **₹10,000+** → Free **5g Silver Coin**
    - **₹15,000+** → Free **10g Silver Coin**
- **Payments & Safety:** Idempotent checkout preparation, server-verified Razorpay signatures & `payment.captured` / `payment.failed` webhooks, automatic expired-reservation release, and `PAYMENT_REVIEW` safety state to prevent overselling.
- **Admin Operations Workspace:** RBAC-protected `/admin` console for products, pricing, variant inventory adjustments, stock receipts, order management, COD collection, Delhivery manifests, returns, and landing media.

---

## Repository Structure

```text
.
├── apps/
│   ├── api/                 # NestJS 11 + Fastify backend API, Prisma schema & seeds
│   └── web/                 # Next.js 16 customer storefront & admin console
├── deploy/                  # Guarded Azure Container Apps overlay builders & release scripts
├── docs/                    # Architecture, inventory, and operations documentation
├── scripts/                 # Dev runner, local preview helpers, and build scripts
├── tests/                   # Unit, integration, API customer-experience, and Playwright suites
├── .env.example             # Sample environment variables for local development
├── .env.cloud.example       # Sample environment variables for cloud / Codespaces setup
└── package.json             # Root workspace scripts
```

---

## Local Development Setup

### Prerequisites
- **Node.js** `22+` (`24 LTS` recommended)
- **pnpm** `10.15.1` (`corepack enable`)
- Configured database (`DATABASE_URL`) and environment variables (`.env` / `apps/api/.env`)

### 1. Configure Environment Variables
```bash
cp .env.example .env
cp .env.example apps/api/.env
```
Populate database (`DATABASE_URL`), authentication (`HIDI_AUTH_SECRET`, `ADMIN_BOOTSTRAP_EMAIL`), Razorpay **test** keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), and public storefront build config (`deploy/public-auth.json`). Never commit real secrets.

### 2. Install Dependencies & Generate Prisma Client
```bash
corepack enable
pnpm install
pnpm db:generate
```

### 3. Run Locally
```bash
pnpm dev
```
- **Storefront:** `http://localhost:3000`
- **Backend API:** `http://localhost:4000/v1`

---

## Testing & Verification

Run TypeScript typechecks, builds, and automated tests:

```bash
# Typechecks
pnpm --filter @hidi/web exec tsc --noEmit
pnpm --filter @hidi/api exec tsc --noEmit

# Unit & API Customer-Experience Suites
node --test tests/*.test.cjs deploy/twin-tales-hero/twin-tales-hero.test.mjs deploy/category-names/category-names.test.mjs deploy/home-first-render/image-hero.test.mjs
node --experimental-strip-types --test apps/web/lib/product-sharing.test.mjs
pnpm --filter @hidi/api test:customer-experience

# Production Builds
pnpm --filter @hidi/api build
pnpm --filter @hidi/web build

# Playwright Browser Suites
node tests/homepage-background.browser.mjs
node tests/editorial-polish.browser.mjs
node tests/editorial-storefront.browser.mjs
```

---

## Deployment

- Automated builds and guarded Azure Container Apps rollouts run via GitHub Actions (`.github/workflows/azure-build.yml` and `.github/workflows/twin-tales-hero-release.yml`) from `migration/azure-sql-blob` with image-layer preservation and automatic rollback protection.
- The tested release state is synced cleanly to the `main` branch.
