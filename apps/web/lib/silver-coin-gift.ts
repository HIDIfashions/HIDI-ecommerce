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

export function qualifyingSilverCoinGift(subtotalPaise: number, discountPaise = 0): SilverCoinGift | null {
  const net = Math.max(0, Math.round(subtotalPaise) - Math.max(0, Math.round(discountPaise)));
  for (const tier of SILVER_COIN_TIERS) {
    if (net >= tier.minSubtotalPaise) return { ...tier };
  }
  return null;
}

export function silverCoinProgress(subtotalPaise: number, discountPaise = 0): SilverCoinProgress {
  const net = Math.max(0, Math.round(subtotalPaise) - Math.max(0, Math.round(discountPaise)));
  const unlocked = qualifyingSilverCoinGift(net, 0);
  const nextTier = [...SILVER_COIN_TIERS].reverse().find((tier) => net < tier.minSubtotalPaise) ?? null;
  return {
    unlocked,
    nextTier: nextTier ? { ...nextTier } : null,
    remainingPaise: nextTier ? Math.max(0, nextTier.minSubtotalPaise - net) : 0,
    qualifyingSubtotalPaise: net,
  };
}
