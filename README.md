# HIDI India — Online Store Guide

Welcome to the official codebase for **HIDI India** (`https://hidiindia.com`).

This guide explains how the website works, how to run it on your computer, how to manage products and banners without coding, and how to safely update and maintain the site.

---

## 1. What This Website Does

HIDI is a full online fashion store built for two groups of people:

- **For Shoppers:** Customers can browse clothing collections, filter by style or size, save favourites to a wishlist, check delivery availability by PIN code, earn automatic free silver coin gifts, pay online or with Cash on Delivery, and track their orders.
- **For Store Owners & Team Members:** Staff can log in to the Admin area (`/admin`) to update homepage banners, add or edit products, adjust stock quantities, pack orders, handle returns, and track deliveries — without touching any code.

**Shopping Journey:**
> **Browse Styles → Pick Size & Colour → Bag & Free Silver Coin Tracker → Checkout → Pay → Track Delivery**

---

## 2. Store Features Explained Simply

- **Clothing Collections:**
  - *Daily Dose* (`/collections/casual-wear`)
  - *Chill Vibes* (`/collections/work-wear`)
  - *Pretty Little Plans* (`/collections/occasional-wear`)
  - *Ananya’s Closet* (`/collections/ananyas-pick`)
  - *Twin Tales* (`/collections/twin-tales`)
  - *Shop All* (`/collections/all`)
- **Single-Image Responsive Homepage Banner:**
  - In the Admin media manager (`/admin/landing-media`), you only need to upload **one image** per homepage banner slide.
  - The website automatically resizes and positions that single image along with the **Shop Now** button and slide controls so everything looks clean on small mobile phones, tablets, laptops, and wide desktop screens.
- **Automatic Free Silver Coin Gifts:**
  - Shoppers see a live 3-step reward bar inside the Shopping Bag and Checkout pages that automatically unlocks a complimentary **Pure Silver Coin** based on order value:
    - **₹5,000 or more** → Free **2g Silver Coin**
    - **₹10,000 or more** → Free **5g Silver Coin**
    - **₹15,000 or more** → Free **10g Silver Coin**
- **Safe Payments & Delivery:**
  - Supports **Razorpay** (UPI, cards, net banking), **Cash on Delivery (COD)**, and **HIDI Wallet** rewards.
  - Items in a customer's bag are temporarily held for 15 minutes during checkout so two people cannot accidentally buy the last item at the same time.
  - Integrates with **Delhivery** for delivery PIN-code checks, shipping manifests, and live tracking.

---

## 3. How to Manage the Website (No Coding Needed)

Once your store is running, everyday store updates are done right in your web browser:

1. **Change Homepage Banners & Videos:** Go to `/admin/landing-media` on your website. Upload your banner image (one file works for all screen sizes) and save.
2. **Add or Edit Products & Prices:** Go to `/admin` to add new outfits, upload photos, update sizes/colours, or edit MRP and sale prices.
3. **Update Stock Counts:** Adjust available units per size/colour inside the inventory section of `/admin` so sold-out sizes cannot be over-ordered.
4. **Process Orders & Deliveries:** View new orders, mark Cash on Delivery payments, create Delhivery shipping manifests, and process return requests in `/admin`.

---

## 4. Simple Folder Guide

You do not need to touch most folders unless you are making a code update. Here is what each main folder does:

```text
.
├── apps/
│   ├── web/                 # Everything customers and admins see in the browser
│   └── api/                 # The store's backend (prices, stock, orders, payments, OTPs)
├── deploy/                  # Release helpers that safely apply updates on Microsoft Azure
├── docs/                    # Extra notes on store design, stock rules, and operations
├── scripts/                 # Helper commands for starting and building the website
├── tests/                   # Automated checks to catch bugs before going live
├── .env.example             # Template showing required passwords & settings (for local use)
├── .env.cloud.example       # Template showing settings used for cloud servers
└── package.json             # Shortcut commands for running and checking the project
```

**Where data & photos live:**
- **Database:** Stored in Microsoft Azure SQL (via Prisma) for products, customer orders, stock counts, and reviews.
- **Photos & Videos:** Stored in Microsoft Azure Blob Storage.

---

## 5. Step-by-Step: Run the Website on Your Own Computer

Follow these steps if you want to preview the website privately on your own laptop or PC before putting changes live.

### What You Need First
1. **Node.js** (version `22` or `24 LTS` recommended) — download and install from [nodejs.org](https://nodejs.org/).
2. **Git** (to download or upload project files) — install from [git-scm.com](https://git-scm.com/).

### Step 1: Add Your Private Settings File
In the main project folder, make two copies of the sample settings file `.env.example`:
- Save one copy as `.env` in the main folder.
- Save a second copy as `apps/api/.env`.

In Mac/Linux terminal (or Git Bash on Windows), you can run:
```bash
cp .env.example .env
cp .env.example apps/api/.env
```
Open those files in a text editor (like Notepad or VS Code) and fill in your store's database link (`DATABASE_URL`), login secrets (`HIDI_AUTH_SECRET`, `ADMIN_BOOTSTRAP_EMAIL`), test payment keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), and make sure `deploy/public-auth.json` has your public storefront settings.

> **Important Security Tip:** Never share your `.env` files or upload real passwords/keys to GitHub. Git automatically ignores `.env` files to keep them safe.

### Step 2: Download Tools & Prepare the Store
Open your terminal inside the main project folder and run these three commands one by one:
```bash
corepack enable
pnpm install
pnpm db:generate
```
- `corepack enable` turns on `pnpm` (the tool this project uses to install libraries).
- `pnpm install` downloads everything the website needs to run.
- `pnpm db:generate` prepares the connection to the store database.

### Step 3: Start the Website
Run:
```bash
pnpm dev
```
Wait a few seconds until it finishes starting, then open your browser:
- **Customer Website:** `http://localhost:3000`
- **Backend API:** `http://localhost:4000/v1`

To stop the website at any time, press `Ctrl + C` in the terminal.

---

## 6. How to Check & Maintain the Website Before Updating

Whenever someone edits the code or prepares a new update, run these checks to confirm nothing was broken:

### A. Check for Code Mistakes
```bash
pnpm --filter @hidi/web exec tsc --noEmit
pnpm --filter @hidi/api exec tsc --noEmit
```

### B. Run Automated Store Tests
```bash
node --test tests/*.test.cjs deploy/twin-tales-hero/twin-tales-hero.test.mjs deploy/category-names/category-names.test.mjs deploy/home-first-render/image-hero.test.mjs
node --experimental-strip-types --test apps/web/lib/product-sharing.test.mjs
pnpm --filter @hidi/api test:customer-experience
```

### C. Test the Production Build
Makes sure both the website and backend package cleanly without errors:
```bash
pnpm --filter @hidi/api build
pnpm --filter @hidi/web build
```

### D. Visual Browser Checks (Desktop & Mobile)
Checks that the homepage background, typography, buttons, and layout look clean across screen sizes:
```bash
node tests/homepage-background.browser.mjs
node tests/editorial-polish.browser.mjs
node tests/editorial-storefront.browser.mjs
```

---

## 7. How Live Publishing Works (GitHub & Azure)

- **Hosting:** The live store (`https://hidiindia.com`) runs on Microsoft Azure Container Apps.
- **Automatic Publishing:** Whenever approved changes are pushed to GitHub on `migration/azure-sql-blob`, GitHub Actions (`.github/workflows/azure-build.yml` and `.github/workflows/twin-tales-hero-release.yml`) automatically builds and rolls out the update safely with rollback protection if anything goes wrong.
- **Keeping Branches in Sync:** Keep `main` and `migration/azure-sql-blob` matched up so the main repository branch always reflects the exact live website.
