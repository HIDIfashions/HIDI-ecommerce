import assert from 'node:assert/strict';
import test from 'node:test';
import { amounts } from '../apps/api/src/checkout/offers-engine.js';
for (const [subtotal, expectedShipping] of [[100, 8000], [9900, 8000], [150000, 8000], [150100, 13000], [300000, 13000], [300100, 0], [500000, 0]]) {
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
