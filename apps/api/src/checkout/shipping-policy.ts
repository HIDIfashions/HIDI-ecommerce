import { BadRequestException } from "@nestjs/common";

export const SHIPPING_TIER_LOW_MAX_PAISE = 150_000;
export const SHIPPING_TIER_LOW_PAISE = 8_000;
export const FREE_SHIPPING_THRESHOLD_PAISE = 300_000;
export const STANDARD_SHIPPING_PAISE = 13_000;
const MAX_PAISE = 2_147_483_647;

/** Merchandise subtotal before rewards. Rewards are tender, not a price discount. */
export function shippingQuote(subtotalPaise: number) {
  if (!Number.isSafeInteger(subtotalPaise) || subtotalPaise < 0 || subtotalPaise > MAX_PAISE) {
    throw new BadRequestException("Invalid order total");
  }
  let shippingPaise = 0;
  if (subtotalPaise > 0 && subtotalPaise <= SHIPPING_TIER_LOW_MAX_PAISE) {
    shippingPaise = SHIPPING_TIER_LOW_PAISE;
  } else if (subtotalPaise > SHIPPING_TIER_LOW_MAX_PAISE && subtotalPaise <= FREE_SHIPPING_THRESHOLD_PAISE) {
    shippingPaise = STANDARD_SHIPPING_PAISE;
  }
  const totalPaise = subtotalPaise + shippingPaise;
  if (totalPaise > MAX_PAISE) throw new BadRequestException("Invalid order total");
  return { shippingPaise, totalPaise };
}
