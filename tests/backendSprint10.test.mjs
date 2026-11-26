import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edit, kitchen, loadBackend, row } from './backend/harness.mjs';

// Sprint 10, backend 24: a food with its stock and its prices in one request (saveItem), so saving an edited food
// stops holding the kitchen up (Ángela, 25/11). Everything is checked before the first write; the stock and the
// prices go first and the food's row last.

const codes = response => response.errors.map(issue => issue.code);
const item = (backend, id) => backend.rows('Items').find(candidate => candidate.id === id);
const stockOf = (backend, id) => backend.rows('Inventory').filter(candidate => candidate.itemId === id);
const pricesOf = (backend, id) => backend.rows('ItemPrices').filter(candidate => candidate.itemId === id);

const TOMATO = {
  item: { id: 'tomato', name: 'Tomate', kind: 'ingredient', cat: 'vegetable', unit: 'unit', market: ['verdulería', 'coto'], storage: 'fridge', diet: ['vegan'], low: 2 },
  stock: { quantity: 3, dueDate: '2026-12-01' },
  prices: [{ market: 'verdulería', price: 900, quantity: 1, unit: 'unit', notes: 'el kilo' }, { market: 'coto', price: 1100, quantity: 1 }],
};

test('a new food comes in one request with its stock and its prices, and its own row goes last', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('saveItem', TOMATO);
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.deepEqual(Object.keys(response.data).sort(), ['inventoryItem', 'item', 'itemPrices', 'previousItemId']);
  assert.equal(response.data.previousItemId, '');
  assert.deepEqual(
    { ...response.data.item, img: undefined, taste: undefined, base: undefined },
    { id: 'tomato', name: 'Tomate', kind: 'ingredient', cat: 'vegetable', unit: 'unit', market: ['verdulería', 'coto'], storage: 'fridge', diet: ['vegan'], low: 2, notes: '', active: true, track: '', container: '', content: null, portion: null, img: undefined, taste: undefined, base: undefined },
  );
  assert.equal(response.data.inventoryItem.quantity, 3);
  assert.equal(response.data.inventoryItem.dueDate, '2026-12-01');
  assert.equal(response.data.inventoryItem.itemId, 'tomato');
  assert.deepEqual(response.data.itemPrices.map(price => [price.itemId, price.market, price.price, price.unit, price.notes]), [
    ['tomato', 'verdulería', 900, 'unit', 'el kilo'],
    ['tomato', 'coto', 1100, 'unit', ''],
  ]);
  assert.equal(item(backend, 'tomato').market, 'verdulería, coto');
  assert.equal(stockOf(backend, 'tomato').length, 1);
  assert.equal(pricesOf(backend, 'tomato').length, 2);
  // The stock and the prices first, the food's row last; all of it under the lock.
  assert.deepEqual(backend.writes().map(entry => entry.sheet), ['Inventory', 'ItemPrices', 'ItemPrices', 'Items']);
  assert.equal(backend.lock.writesWithoutLock, 0);
});

test('a resend after a cut in the middle converges: the stock and the prices are written over, not added twice', () => {
  const tabs = kitchen();
  // What a create cut after its stock and its prices leaves: those two rows, and no food.
  tabs.Inventory.push(row(tabs.Inventory, { itemId: 'tomato', quantity: 3, active: true }));
  tabs.ItemPrices.push(row(tabs.ItemPrices, { itemId: 'tomato', market: 'coto', price: 1100, quantity: 1, unit: 'unit', active: true }));
  const backend = loadBackend({ tabs });
  const response = backend.post('saveItem', TOMATO);
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.equal(stockOf(backend, 'tomato').length, 1);
  assert.deepEqual(pricesOf(backend, 'tomato').map(price => price.market).sort(), ['coto', 'verdulería']);
  assert.equal(backend.rows('Items').filter(candidate => candidate.id === 'tomato').length, 1);
});

test('every refusal names the problem and leaves the sheet untouched', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const refusals = [
    [{ ...TOMATO, item: { ...TOMATO.item, id: 'egg' } }, 'duplicate_id'],
    [{ ...TOMATO, item: { ...TOMATO.item, name: '' } }, 'missing_required_field'],
    [{ ...TOMATO, item: { ...TOMATO.item, kind: 'fruit' } }, 'invalid_enum'],
    [{ ...TOMATO, item: { ...TOMATO.item, track: 'measure' } }, 'invalid_number'],
    [{ ...TOMATO, stock: { quantity: -1 } }, 'invalid_number'],
    [{ ...TOMATO, stock: { state: 'lots' } }, 'invalid_enum'],
    [{ ...TOMATO, prices: [{ market: 'coto', price: -5 }] }, 'invalid_number'],
    [{ ...TOMATO, prices: [{ market: 'coto', price: 5, quantity: 0 }] }, 'invalid_number'],
    [{ ...TOMATO, prices: [{ price: 5 }] }, 'missing_required_field'],
    [{ ...TOMATO, prices: [{ market: 'coto', price: 5 }, { market: 'Coto', price: 6 }] }, 'duplicate_relation'],
    [{ originalId: 'nope', item: { name: 'Nada' } }, 'missing_item'],
    [{ originalId: 'pasta', item: { id: 'egg' } }, 'duplicate_id'],
    [{ originalId: 'pasta', item: { track: 'measure', content: 0 } }, 'invalid_number'],
    [{ originalId: 'pasta', item: { low: -1 } }, 'invalid_number'],
    [{ originalId: 'pasta', item: { name: 'Fideos largos' }, prices: [{ market: 'coto', price: 'mucho' }] }, 'invalid_number'],
  ];
  for (const [payload, code] of refusals) {
    const response = backend.post('saveItem', payload);
    assert.equal(response.ok, false, JSON.stringify(payload));
    assert.ok(codes(response).includes(code), `${JSON.stringify(payload)} -> ${codes(response)}`);
    assert.deepEqual(response.data, { item: null, previousItemId: payload.originalId ?? '', inventoryItem: null, itemPrices: [] });
  }
  assert.deepEqual(backend.writes(), []);
});

test('an edit changes only what it sends: the name alone leaves the other columns, the stock and the prices alone', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const before = item(backend, 'egg');
  const response = backend.post('saveItem', { originalId: 'egg', item: { name: 'Huevo de campo' } });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.equal(response.data.item.name, 'Huevo de campo');
  assert.equal(response.data.item.low, 5, 'the answer is the whole food, as the reads give it');
  assert.deepEqual(response.data.item.market, ['coto', 'mayorista']);
  assert.equal(response.data.inventoryItem, null);
  assert.deepEqual(response.data.itemPrices, []);
  assert.deepEqual(item(backend, 'egg'), { ...before, name: 'Huevo de campo' });
  assert.deepEqual(backend.writes().map(entry => entry.sheet), ['Items']);
});

test('the stock alone: an amount, a state or a date, each leaving the rest of the row as it was', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const amount = backend.post('saveItem', { originalId: 'soy_sauce', stock: { quantity: 2 } });
  assert.equal(amount.ok, true, JSON.stringify(amount.errors));
  assert.equal(amount.data.inventoryItem.quantity, 2);
  // The due date cell was not sent: it stays a date, not text.
  const soy = backend.spreadsheet.getSheetByName('Inventory').rows.find(cells => cells.includes('soy_sauce'));
  assert.ok(soy.some(cell => cell instanceof Date));
  assert.deepEqual(backend.writes().map(entry => entry.sheet), ['Inventory'], 'the food row is not written when nothing of it changes');

  const date = backend.post('saveItem', { originalId: 'egg', stock: { dueDate: '2026-12-24' } });
  assert.equal(date.ok, true, JSON.stringify(date.errors));
  assert.deepEqual([date.data.inventoryItem.quantity, date.data.inventoryItem.dueDate], [22, '2026-12-24']);

  const state = backend.post('saveItem', { originalId: 'soy_sauce', item: { track: 'state' }, stock: { state: 'low' } });
  assert.equal(state.ok, true, JSON.stringify(state.errors));
  assert.deepEqual([state.data.inventoryItem.state, state.data.inventoryItem.quantity], ['low', 2]);
  assert.equal(item(backend, 'soy_sauce').track, 'state');

  // A food with no stock row gets one; without an amount it starts at 0.
  const fresh = backend.post('saveItem', { originalId: 'cooked_lentils', stock: { dueDate: '2026-12-02' } });
  assert.equal(fresh.ok, true, JSON.stringify(fresh.errors));
  assert.deepEqual(stockOf(backend, 'cooked_lentils').map(stock => [stock.quantity, stock.dueDate, stock.active]), [[0, '2026-12-02', true]]);
});

test('a price for a market it already has is written over, whatever its capital letters', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('saveItem', { originalId: 'egg', prices: [{ market: 'Coto', price: 1300, quantity: 12, unit: 'unit' }, { market: 'mayorista', price: 9000, quantity: 30 }] });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.deepEqual(pricesOf(backend, 'egg').map(price => [price.market, price.price, price.quantity]), [['Coto', 1300, 12], ['mayorista', 9000, 30]]);
  assert.deepEqual(response.data.itemPrices.map(price => price.unit), ['unit', 'unit'], 'a price without its unit takes the food’s');
});

test('a new id moves everything: the stock and the prices it sends, and the rows the recipes and the sheet already had', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('saveItem', {
    originalId: 'pasta',
    item: { id: 'noodles', name: 'Fideos secos' },
    stock: { quantity: 3 },
    prices: [{ market: 'coto', price: 1500, quantity: 1 }],
  });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.equal(response.data.previousItemId, 'pasta');
  assert.equal(response.data.item.id, 'noodles');
  assert.equal(response.data.inventoryItem.itemId, 'noodles');
  assert.deepEqual(response.data.itemPrices.map(price => price.itemId), ['noodles']);
  assert.equal(item(backend, 'pasta'), undefined);
  assert.equal(item(backend, 'noodles').name, 'Fideos secos');
  assert.deepEqual(stockOf(backend, 'noodles').map(stock => stock.quantity), [3]);
  assert.equal(pricesOf(backend, 'noodles').length, 1);
  assert.equal(backend.rows('RecipeItems').filter(recipeRow => recipeRow.itemId === 'noodles').length, 2);
  assert.equal(backend.rows('RecipeItems').filter(recipeRow => recipeRow.itemId === 'pasta').length, 0);
  // What the reads give back afterwards is the same food.
  const read = backend.get('getBootstrap');
  assert.equal(read.data.items.find(candidate => candidate.id === 'noodles').name, 'Fideos secos');
  assert.equal(read.data.inventory.find(candidate => candidate.itemId === 'noodles').quantity, 3);
});

test('a measured food keeps its measure through an edit of something else, and saveItem needs the key like every save', () => {
  const tabs = kitchen();
  edit(tabs.Items, { id: 'butter' }, { track: 'measure', container: 'package', content: 200 });
  const backend = loadBackend({ tabs, properties: { SPREADSHEET_ID: 'sheet-under-test', WRITE_KEY: 'secreta' } });
  const refused = backend.post('saveItem', { originalId: 'butter', item: { storage: 'freezer' } });
  assert.equal(refused.errors[0].code, 'unauthorized');
  assert.deepEqual(backend.writes(), []);
  const saved = backend.post('saveItem', { originalId: 'butter', item: { storage: 'freezer' } }, { key: 'secreta' });
  assert.equal(saved.ok, true, JSON.stringify(saved.errors));
  assert.deepEqual([saved.data.item.track, saved.data.item.content, saved.data.item.storage], ['measure', 200, 'freezer']);
});
