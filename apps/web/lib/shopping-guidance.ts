/** Published facts only. This module does not calculate or authorize checkout. */
export const SHIPPING_THRESHOLD_PAISE = 300_000;
export const RETURN_WINDOW_DAYS = 7;
export const SHIPPING_COPY = "Free delivery above ₹3,000. Delivery charges apply on orders up to ₹3,000.";
export const RETURN_COPY = "Eligible items may be exchanged within 7 days of delivery for a different size or colour. Only exchanges are allowed; returns and refunds are not accepted.";
export const EXCHANGE_COPY = "Customers can exchange products for a different size or colour within 7 days of delivery, free of charge and subject to replacement stock availability. Only exchanges are allowed; returns and refunds are not accepted.";
export const SHIPPING_TIMELINE = "Check your PIN on the product page for delivery availability and any arrival estimate supplied by the courier. Estimates may change; follow your order for tracking updates.";
export const REFUND_TIMELINE = "Refunds are processed within 3–5 days after inspection confirms the returned item is unused and undamaged.";
export const LAUNCH_OFFER_COPY = "The ₹1 privilege and alternative 15% offer are not combined.";
/** Missing operating facts remain explicit launch blockers, never invented defaults. */
export const LAUNCH_CONTENT_GAPS = [
  "Approved public support contact and operating hours",
  "Dispatch lead time and courier delivery ranges",
  "Refund destination details",
  "Promotional SKU eligibility, silver allocation and final offer conditions",
] as const;
