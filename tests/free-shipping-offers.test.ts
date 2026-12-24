import assert from 'node:assert/strict';
import test from 'node:test';
import { amounts } from '../apps/api/src/checkout/offers-engine.js';
for (const [subtotal, expectedShipping] of [[100, 16800], [9900, 16800], [150000, 16800], [150100, 8400], [300000, 8400], [300100, 0], [500000, 0]]) {
 for (const kind of ['NONE', 'PERCENT15']) test(`offer ${kind} applies tiered shipping ${expectedShipping} at ${subtotal}`, () => {
  const quote = amounts(subtotal, {kind});
  assert.equal(quote.shippingPaise, expectedShipping);
  assert.equal(quote.totalPaise, quote.subtotalPaise - quote.discountPaise + expectedShipping);
 });
}
test('one rupee dress also has zero shipping', () => {
 const quote = amounts(400000, {kind:'DRESS1'}, {pricePaise:99900});
 assert.equal(quote.shippingPaise, 0);assert.equal(quote.totalPaise, 400100);
});
