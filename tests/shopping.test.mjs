import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildLowStockShoppingItems, getMarkets, groupShoppingItemsByMarket, NO_MARKET } from '../src/domain/shopping.ts';

const item = (id, overrides = {}) => ({
  id, name: id, kind: 'ingredient', cat: 'other', unit: 'unit', img: '', market: ['coto'], storage: 'fridge',
  diet: [], taste: [], base: false, low: 1, notes: '', active: true, ...overrides,
});
const stock = (itemId, quantity, active = true) => ({ itemId, quantity, dueDate: '', notes: '', updatedAt: '', active });
const price = (itemId, market, value, active = true) => ({ itemId, market, price: value, currency: 'ARS', quantity: 1, unit: 'unit', updatedAt: '', notes: '', active });

test('E12: a food with no stock row shows up as something to buy', () => {
  const entries = buildLowStockShoppingItems([item('lentils'), item('egg')], [stock('egg', 10)], []);
  assert.deepEqual(entries.map(entry => [entry.item.id, entry.inventoryItem.quantity]), [['lentils', 0]]);
});

test('what is fine, archived, or a preparation with no place stays off the list', () => {
  const items = [item('egg'), item('old', { active: false }), item('soup', { kind: 'prep', market: [] }), item('salt', { low: 0 })];
  const entries = buildLowStockShoppingItems(items, [stock('egg', 5), stock('old', 0), stock('salt', 0.3)], []);
  assert.deepEqual(entries, []);
});

// Sprint 18: «Casero», what is made at home (Ángela, 01/12). A preparation comes with a place of its own, a shop or
// «Casero»; what is made at home comes once it ran out, not while there is still some.
test('a preparation comes with its place; what is made at home, only once it ran out', () => {
  const items = [
    item('hummus', { kind: 'prep', market: ['casero'] }),
    item('pie', { kind: 'prep', market: ['coto'], low: 0 }),
    item('ice', { market: ['Casero'], low: 2 }),
    item('lentils', { kind: 'prep', market: ['casero'] }),
  ];
  const entries = buildLowStockShoppingItems(items, [stock('hummus', 0), stock('pie', 0), stock('ice', 1), stock('lentils', 3)], []);
  assert.deepEqual(entries.map(entry => `${entry.item.id}@${entry.market}`), ['hummus@casero', 'pie@coto'], 'the ice is low but not out; the lentils are there');
  const out = buildLowStockShoppingItems(items, [stock('ice', 0)], []);
  assert.ok(out.some(entry => entry.item.id === 'ice' && entry.market === 'Casero'), 'once out, the ice comes, whatever the case of its place');
});

test('running low and running out both count, once per market', () => {
  const items = [item('milk', { market: ['coto', 'verdulería'] }), item('egg')];
  const entries = buildLowStockShoppingItems(items, [stock('milk', 0), stock('egg', 1)], []);
  assert.deepEqual(entries.map(entry => `${entry.item.id}@${entry.market}`), ['egg@coto', 'milk@coto', 'milk@verdulería']);
});

test('E14: a price in a market the food does not list is still shown', () => {
  const tissues = item('tissues', { market: ['transfeministas'] });
  assert.deepEqual(getMarkets(tissues, [price('tissues', 'tren', 2000), price('tissues', 'kiosco', 1, false)]), ['transfeministas', 'tren']);
  const entries = buildLowStockShoppingItems([tissues], [stock('tissues', 0)], [price('tissues', 'tren', 2000)]);
  assert.deepEqual(entries.map(entry => [entry.market, entry.itemPrice?.price ?? null]), [['transfeministas', null], ['tren', 2000]]);
});

test('markets are matched without caring about case, and a food with none goes under «Sin mercado»', () => {
  assert.deepEqual(getMarkets(item('a', { market: ['Coto'] }), [price('a', 'coto', 1)]), ['Coto']);
  assert.deepEqual(getMarkets(item('b', { market: [] })), [NO_MARKET]);
  const grouped = groupShoppingItemsByMarket(buildLowStockShoppingItems([item('b', { market: [] }), item('c', { market: ['almacén'] })], [], []));
  assert.deepEqual([...grouped.keys()], ['almacén', NO_MARKET]);
});

test('what goes by state comes when it says «queda poco» or «no hay», and measured foods by their minimum', () => {
  const items = [
    item('salt', { track: 'state', low: 0 }), item('oil', { track: 'state' }), item('honey', { track: 'state' }), item('sugar', { track: 'state' }),
    item('pasta', { track: 'measure', unit: 'g', container: 'package', content: 500, low: 500 }),
  ];
  const inventory = [{ ...stock('salt', 1300), state: 'low' }, { ...stock('oil', 0), state: 'ok' }, { ...stock('honey', 1), state: 'out' }, { ...stock('pasta', 400), state: '' }];
  const entries = buildLowStockShoppingItems(items, inventory, []);
  assert.deepEqual(entries.map(entry => [entry.item.id, entry.status]), [['honey', 'out'], ['pasta', 'low'], ['salt', 'low'], ['sugar', 'out']]);
});
