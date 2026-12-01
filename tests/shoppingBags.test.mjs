import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildLowStockShoppingItems } from '../src/domain/shopping.ts';
import { bagOrder, buildBags, liveTicks, proposedAmount } from '../src/domain/shoppingBags.ts';

// Sprint 12: Compras as one paper bag per place, in a fixed order, with ticks that only cross a food out until
// «Guardar lo comprado» saves it with an amount already proposed (Ángela, 25/11).

const food = (id, name, market, overrides = {}) => ({
  id, name, kind: 'ingredient', cat: 'other', unit: 'unit', market, storage: '', diet: [], low: 0, notes: '', active: true, track: 'count', container: '', content: null, ...overrides,
});
const stock = (itemId, quantity, state = '') => ({ itemId, quantity, dueDate: '', updatedAt: '', active: true, state });

const ITEMS = [
  food('tomato', 'Tomate', ['verdulería']),
  food('lettuce', 'Lechuga', ['verdulería']),
  food('onion', 'Cebolla', ['verdulería', 'coto']),
  food('olives', 'Aceitunas', ['coto'], { track: 'state' }),
  food('cream', 'Crema de leche', ['coto']),
  food('rice', 'Arroz', ['coto', 'mayorista'], { track: 'measure', unit: 'portion', container: 'big jar', content: 4, low: 2 }),
  food('salt', 'Sal', ['coto', 'mayorista'], { track: 'state' }),
  food('soap', 'Jabón', []),
  food('flour', 'Harina', ['mayorista']),
  food('hummus', 'Hummus', ['casero'], { kind: 'prep' }),
  food('old', 'Viejo', ['dietética'], { active: false }),
];
const STOCK = [stock('tomato', 0), stock('lettuce', 1), stock('onion', 0), stock('olives', 0, 'out'), stock('cream', 0), stock('rice', 1), stock('salt', 0, 'ok'), stock('flour', 2), stock('soap', 0)];

test('the places go where more foods are bought first, always in the same order; no place goes last', () => {
  assert.deepEqual(bagOrder(ITEMS), ['coto', 'mayorista', 'verdulería'], 'coto 5, mayorista 3, verdulería 3: a tie goes by name; a preparation and an archived food do not count');
});

test('a bag per place with something to buy, in that order, each list by name; what is made at home, last', () => {
  const entries = buildLowStockShoppingItems(ITEMS, STOCK, []);
  const bags = buildBags(entries, bagOrder(ITEMS));
  assert.deepEqual(bags.map(bag => [bag.market, bag.entries.map(entry => entry.item.name)]), [
    ['coto', ['Aceitunas', 'Arroz', 'Cebolla', 'Crema de leche']],
    ['mayorista', ['Arroz']],
    ['verdulería', ['Cebolla', 'Tomate']],
    ['Sin mercado', ['Jabón']],
    ['casero', ['Hummus']],
  ]);
});

test('what is proposed: what there was, or the minimum, plus one; a whole container for what is measured', () => {
  const [tomato] = buildLowStockShoppingItems([ITEMS[0]], STOCK, []);
  assert.equal(proposedAmount(tomato), 1, 'none plus one');
  const rice = { item: ITEMS[5], inventoryItem: stock('rice', 1) };
  assert.equal(proposedAmount(rice), 6, 'in portions, as it is typed: the minimum, 2, plus a whole jar of 4');
  const buns = food('hot_dog_buns', 'Pan de pancho', ['coto'], { track: 'measure', unit: 'unit', container: 'package', content: 6 });
  assert.equal(proposedAmount({ item: buns, inventoryItem: stock('hot_dog_buns', 3.996) }), 10, '4 buns, a hair off, and a package of 6: not 1,667 packages');
  const butter = food('butter', 'Manteca', ['coto'], { track: 'measure', unit: 'g', container: 'package', content: 200 });
  assert.equal(proposedAmount({ item: butter, inventoryItem: stock('butter', 50) }), 1.25, 'grams go in containers: a quarter package and a whole one');
  assert.equal(proposedAmount({ item: ITEMS[0], inventoryItem: stock('tomato', 3) }), 4);
  assert.equal(proposedAmount({ item: ITEMS[3], inventoryItem: stock('olives', 0, 'out') }), null, 'by state: «hay», no amount');
});

test('a tick lasts while its food is still to buy', () => {
  const entries = buildLowStockShoppingItems(ITEMS, STOCK, []);
  assert.deepEqual(liveTicks(['onion', 'flour', 'tomato', 'gone'], entries), ['onion', 'tomato']);
});
