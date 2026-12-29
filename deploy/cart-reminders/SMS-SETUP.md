# HIDI abandoned-cart Email & SMS reminder setup

Sends an automated reminder via **Email (Resend)** and **SMS (MSG91 Flow + Smartping DLT)** when a customer adds items to their bag (or begins checkout without completing payment) and leaves the site without placing an order.

## Smartping DLT & MSG91 Flow SMS configuration

- **Header:** `HIDIIN`
- **PE ID:** `1701179068941616531`
- **Registered PE–TM chain:** `HIDI-MSG91` (Walkover Web Solutions Private Limited, TM Delivery ID `1302157225275643280`)
- **Suggested Smartping DLT template (`Service Explicit` / `Promotional` per Smartping category):**
  `Hi {#var#}, you left {#var#} ({#var#} item(s), Rs.{#var#}) in your HIDI bag. Complete your order at https://hidiindia.com/cart - HI DI-HIGHER DIMENSION`
- **MSG91 Flow variable mapping:**
  - `customer_name` (max 30 chars)
  - `item_name` (max 30 chars)
  - `item_count`
  - `amount` (rupees with two decimals, e.g. `2499.00`)
  - `cart_url` (static URL `https://hidiindia.com/cart`; keep `short_url=0` in MSG91 Flow calls)

## Database migration

Apply `apps/api/prisma/migrations-sqlserver/20261229090000_cart_reminders/migration.sql` to create the additive `CartReminderOutbox` table.

## Environment variables

- **Master & timing:**
  - `CART_REMINDER_ENABLED=true`
  - `CART_REMINDER_DELAY_MINUTES=60` (wait time after last bag activity before sending)
  - `CART_REMINDER_MAX_AGE_DAYS=7`
  - `CART_REMINDER_QUIET_HOURS_ENABLED=true` (09:00–20:00 IST)
  - `CART_REMINDER_REQUIRE_OPT_IN=false` (set `true` to require explicit marketing opt-in; explicit preference withdrawals are always respected)
- **Email (Resend):**
  - `CART_REMINDER_EMAIL_ENABLED=true`
  - `RESEND_API_KEY=...` (reuses existing Resend secret)
  - `CART_REMINDER_FROM_EMAIL=...` (falls back to `ORDER_FROM_EMAIL` if omitted)
- **SMS (MSG91):**
  - `CART_REMINDER_SMS_ENABLED=true`
  - `CART_REMINDER_SMS_PROVIDER_VERIFIED=true` (enable only after Smartping + MSG91 Flow approval and test delivery)
  - `MSG91_CART_REMINDER_SMS_TEMPLATE_ID=<24-hex MSG91 Flow template ID>`
  - Reuses `MSG91_SMS_AUTHKEY` or `MSG91_AUTHKEY`.

## Admin endpoints

- `GET /v1/admin/cart-reminders` (`order:read`): inspect config, credential readiness, outbox counts, and recent delivery statuses.
- `POST /v1/admin/cart-reminders/run` (`order:write`): trigger an immediate reminder evaluation/send pass.
