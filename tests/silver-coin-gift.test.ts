import assert from "node:assert/strict";
import test from "node:test";
import {
  encodeOrderGiftNotes,
  parseSilverCoinGiftFromNotes,
  qualifyingSilverCoinGift,
  silverCoinProgress,
} from "../apps/api/src/checkout/silver-coin-gift.js";
import { offerSnapshot } from "../apps/api/src/checkout/redemptions.js";

test("silver coin gift awards highest unlocked tier only at threshold boundaries", () => {
  assert.equal(qualifyingSilverCoinGift(499_999), null);
  assert.deepEqual(qualifyingSilverCoinGift(500_000), {
    code: "SILVER_2G",
    grams: 2,
    label: "2g Silver Coin",
    minSubtotalPaise: 500_000,
    automatic: true,
  });
  assert.equal(qualifyingSilverCoinGift(999_999)?.grams, 2);
  assert.equal(qualifyingSilverCoinGift(1_000_000)?.grams, 5);
  assert.equal(qualifyingSilverCoinGift(1_499_999)?.grams, 5);
  assert.equal(qualifyingSilverCoinGift(1_500_000)?.grams, 10);
  assert.equal(qualifyingSilverCoinGift(2_500_000)?.grams, 10);
});

test("silver coin gift evaluates merchandise subtotal after discounts", () => {
  // ₹5,100 minus ₹250 coupon = ₹4,850 (< ₹5,000) -> no gift
  assert.equal(qualifyingSilverCoinGift(510_000, 25_000), null);
  // ₹10,200 minus ₹250 coupon = ₹9,950 (< ₹10,000) -> 2g tier instead of 5g
  assert.equal(qualifyingSilverCoinGift(1_020_000, 25_000)?.grams, 2);
  // ₹15,300 minus ₹300 = ₹15,000 -> 10g tier
  assert.equal(qualifyingSilverCoinGift(1_530_000, 30_000)?.grams, 10);
});

test("silver coin progress tracks next tier and remaining amount", () => {
  const below = silverCoinProgress(400_000);
  assert.equal(below.unlocked, null);
  assert.equal(below.nextTier?.grams, 2);
  assert.equal(below.remainingPaise, 100_000);

  const mid = silverCoinProgress(750_000);
  assert.equal(mid.unlocked?.grams, 2);
  assert.equal(mid.nextTier?.grams, 5);
  assert.equal(mid.remainingPaise, 250_000);

  const top = silverCoinProgress(1_500_000);
  assert.equal(top.unlocked?.grams, 10);
  assert.equal(top.nextTier, null);
  assert.equal(top.remainingPaise, 0);
});

test("order notes preserve both hidiOffer and silverCoinGift cleanly", () => {
  const gift = qualifyingSilverCoinGift(1_050_000);
  const notes = encodeOrderGiftNotes({
    hidiOffer: { kind: "WELCOME250", ruleSet: "v1", phoneKey: "+919999999999", subtotalPaise: 1_050_000, discountPaise: 25_000 },
    silverCoinGift: gift,
  });
  assert.ok(notes);
  assert.equal(parseSilverCoinGiftFromNotes(notes)?.grams, 5);
  assert.equal(offerSnapshot({ notes })?.kind, "WELCOME250");
  assert.equal(parseSilverCoinGiftFromNotes(encodeOrderGiftNotes({})), null);
});
