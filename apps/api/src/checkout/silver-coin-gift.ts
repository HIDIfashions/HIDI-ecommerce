export type SilverCoinGift = {
  code: "SILVER_2G" | "SILVER_5G" | "SILVER_10G";
  grams: 2 | 5 | 10;
  label: string;
  minSubtotalPaise: number;
  automatic: true;
};

export type SilverCoinProgress = {
  unlocked: SilverCoinGift | null;
  nextTier: SilverCoinGift | null;
  remainingPaise: number;
  qualifyingSubtotalPaise: number;
};

export const SILVER_COIN_TIERS: ReadonlyArray<SilverCoinGift> = [
  { code: "SILVER_10G", grams: 10, label: "10g Silver Coin", minSubtotalPaise: 1_500_000, automatic: true },
  { code: "SILVER_5G", grams: 5, label: "5g Silver Coin", minSubtotalPaise: 1_000_000, automatic: true },
  { code: "SILVER_2G", grams: 2, label: "2g Silver Coin", minSubtotalPaise: 500_000, automatic: true },
];

export function qualifyingSubtotalForGift(subtotalPaise: number, discountPaise = 0): number {
  const safeSubtotal = Number.isFinite(subtotalPaise) ? Math.max(0, Math.round(subtotalPaise)) : 0;
  const safeDiscount = Number.isFinite(discountPaise) ? Math.max(0, Math.round(discountPaise)) : 0;
  return Math.max(0, safeSubtotal - safeDiscount);
}

export function qualifyingSilverCoinGift(subtotalPaise: number, discountPaise = 0): SilverCoinGift | null {
  const qualifyingSubtotal = qualifyingSubtotalForGift(subtotalPaise, discountPaise);
  for (const tier of SILVER_COIN_TIERS) {
    if (qualifyingSubtotal >= tier.minSubtotalPaise) return { ...tier };
  }
  return null;
}

export function silverCoinProgress(subtotalPaise: number, discountPaise = 0): SilverCoinProgress {
  const qualifyingSubtotal = qualifyingSubtotalForGift(subtotalPaise, discountPaise);
  const unlocked = qualifyingSilverCoinGift(qualifyingSubtotal, 0);
  const ascending = [...SILVER_COIN_TIERS].reverse();
  const nextTier = ascending.find((tier) => qualifyingSubtotal < tier.minSubtotalPaise) ?? null;
  return {
    unlocked,
    nextTier: nextTier ? { ...nextTier } : null,
    remainingPaise: nextTier ? Math.max(0, nextTier.minSubtotalPaise - qualifyingSubtotal) : 0,
    qualifyingSubtotalPaise: qualifyingSubtotal,
  };
}

export function encodeOrderGiftNotes(options: { hidiOffer?: unknown; silverCoinGift?: SilverCoinGift | null }): string | null {
  const payload: Record<string, unknown> = {};
  if (options.hidiOffer) payload.hidiOffer = options.hidiOffer;
  if (options.silverCoinGift) payload.silverCoinGift = options.silverCoinGift;
  return Object.keys(payload).length ? JSON.stringify(payload) : null;
}

export function parseSilverCoinGiftFromNotes(notes?: string | null): SilverCoinGift | null {
  if (!notes) return null;
  try {
    const parsed = JSON.parse(notes.split("\n")[0] || "null") as { silverCoinGift?: Partial<SilverCoinGift> } | null;
    const gift = parsed?.silverCoinGift;
    if (!gift || (gift.grams !== 2 && gift.grams !== 5 && gift.grams !== 10)) return null;
    return SILVER_COIN_TIERS.find((tier) => tier.grams === gift.grams) ?? null;
  } catch {
    return null;
  }
}
