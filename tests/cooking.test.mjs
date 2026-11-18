import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consumptionsToSend, runningOutAfterCooking } from '../src/domain/cooking.ts';

const item = (id, overrides = {}) => ({
  id, name: id, kind: 'ingredient', cat: 'other', unit: 'unit', img: '', market: [], storage: '',
  diet: [], taste: [], base: false, low: 1, notes: '', active: true, ...overrides,
});
const row = (itemId, quantity) => ({ itemId, quantity, dueDate: '', notes: '', updatedAt: '', active: true });

test('only what is really deducted is sent, rounded', () => {
  const overrides = [
    { itemId: 'pasta', quantity: 0.30000000000000004, unit: 'unit' },
    { itemId: 'garlic', quantity: 0, unit: 'unit' }, // an optional left out
    { itemId: 'cream', quantity: Number.NaN, unit: 'unit' },
    { itemId: 'onion', quantity: 1, unit: 'unit' },
  ];
  assert.deepEqual(consumptionsToSend(overrides), [
    { itemId: 'pasta', quantity: 0.3, unit: 'unit' },
    { itemId: 'onion', quantity: 1, unit: 'unit' },
  ]);
  assert.deepEqual(consumptionsToSend([]), []);
});

test('after cooking, what reached 0 or its minimum is reported; base foods are not', () => {
  const items = [item('pasta'), item('egg', { low: 5 }), item('cream', { low: 0 }), item('butter', { base: true, low: 30 }), item('soup', { kind: 'prep', low: 3 })];
  const warnings = runningOutAfterCooking(items, [row('pasta', 0), row('egg', 5), row('cream', 0.25), row('butter', 10), row('soup', 2), row('ghost', 0)]);
  assert.deepEqual(warnings.map(entry => [entry.itemId, entry.availableQuantity]), [['pasta', 0], ['egg', 5]]);
  assert.deepEqual(Object.keys(warnings[0]).sort(), ['availableQuantity', 'base', 'itemId', 'kind', 'name', 'requiredQuantity', 'requirement', 'unit']);
});
