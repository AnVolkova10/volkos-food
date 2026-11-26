import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildEditFormValues, buildSaveItemPayload, INITIAL_FORM_VALUES } from '../src/screens/itemFormModel.ts';
import { applySave, readFood, savedRows, writeFood } from '../src/store/foodRows.ts';

// Sprint 10: a food is saved in one request (saveItem, version 24). An edit sends only what changed since the form
// opened, shows at once and is undone if the sheet refuses it (Ángela, 25/11).

const RICE = {
  id: 'rice', name: 'Arroz', kind: 'ingredient', cat: 'carbohydrates', track: 'measure', unit: 'portion', container: 'big glass flask',
  content: 4, low: 2, market: ['coto', 'chino'], storage: 'pantry', diet: ['vegan'], notes: '', active: true,
};
const RICE_STOCK = { itemId: 'rice', quantity: 5, dueDate: '2027-01-10T03:00:00.000Z', updatedAt: '2026-11-20T10:00:00.000Z', active: true, state: '' };
const RICE_PRICES = [{ itemId: 'rice', market: 'coto', price: 1500, quantity: 1, unit: 'big glass flask', updatedAt: '', notes: '', active: true }];

const opened = () => buildEditFormValues(RICE, RICE_STOCK, RICE_PRICES);
const edit = changes => buildSaveItemPayload({ ...opened(), ...changes }, { originalId: 'rice', baseline: opened() });

test('an edit that changes nothing sends nothing', () => {
  assert.equal(edit({}), null);
});

test('an edit sends only the columns it changed', () => {
  assert.deepEqual(edit({ name: 'Arroz largo fino', storage: 'bottom counter' }), { originalId: 'rice', item: { name: 'Arroz largo fino', storage: 'bottom counter' } });
  assert.deepEqual(edit({ market: ['coto'] }), { originalId: 'rice', item: { market: ['coto'] } });
  assert.deepEqual(edit({ id: 'white_rice' }), { originalId: 'rice', item: { id: 'white_rice' } });
});

test('the stock goes only when it changed: an untouched amount keeps its exact stored value and an untouched date is not sent', () => {
  // Rice is measured one portion at a time, so the form types portions, as its card (Sprint 13): 5 show as 5.
  assert.equal(opened().inventoryQuantity, '5');
  assert.deepEqual(edit({ inventoryQuantity: '6' }), { originalId: 'rice', stock: { quantity: 6 } });
  assert.deepEqual(edit({ inventoryDueDate: '2027-02-01' }), { originalId: 'rice', stock: { dueDate: '2027-02-01' } });
  assert.deepEqual(edit({ inventoryDueDate: '' }), { originalId: 'rice', stock: { dueDate: '' } }, 'a date taken away is sent empty');
  // A new jar size does not change how many portions there are.
  assert.deepEqual(edit({ content: '5' }), { originalId: 'rice', item: { content: 5 } });
});

test('what is measured in grams is typed in containers: a new size keeps the containers on screen and the stored amount follows', () => {
  const pasta = { ...RICE, id: 'pasta', name: 'Fideos', unit: 'g', container: 'package', content: 500, low: 500 };
  const pastaOpened = () => buildEditFormValues(pasta, { ...RICE_STOCK, itemId: 'pasta', quantity: 1190 }, []);
  const pastaEdit = changes => buildSaveItemPayload({ ...pastaOpened(), ...changes }, { originalId: 'pasta', baseline: pastaOpened() });
  assert.equal(pastaOpened().inventoryQuantity, '2,38');
  assert.equal(pastaEdit({}), null);
  assert.deepEqual(pastaEdit({ inventoryQuantity: '2,5' }), { originalId: 'pasta', stock: { quantity: 1250 } });
  assert.deepEqual(pastaEdit({ content: '400' }), { originalId: 'pasta', item: { content: 400, low: 400 }, stock: { quantity: 952 } });
});

test('a food with no stock that gets some sends it whole; unticking the stock sends none', () => {
  const noStock = buildEditFormValues(RICE, null, RICE_PRICES);
  assert.deepEqual(
    buildSaveItemPayload({ ...noStock, addInitialStock: true, inventoryQuantity: '2' }, { originalId: 'rice', baseline: noStock }),
    { originalId: 'rice', stock: { quantity: 2 } },
  );
  assert.equal(edit({ addInitialStock: false }), null);
});

test('only the prices that changed go, each with its market', () => {
  const values = opened();
  const changed = { ...values, pricesByMarket: { ...values.pricesByMarket, chino: { price: '1400', quantity: '1', unit: 'big glass flask', notes: 'oferta' } } };
  assert.deepEqual(buildSaveItemPayload(changed, { originalId: 'rice', baseline: values }), {
    originalId: 'rice', prices: [{ market: 'chino', price: 1400, quantity: 1, unit: 'big glass flask', notes: 'oferta' }],
  });
});

test('a new food sends all of it, with its stock only when it is at home and without an empty date', () => {
  const form = {
    ...INITIAL_FORM_VALUES, id: 'tomato', name: 'Tomate', cat: 'vegetable', market: ['verdulería'], inventoryQuantity: '3',
    pricesByMarket: { verdulería: { price: '900', quantity: '1', unit: 'unit', notes: '' } },
  };
  const payload = buildSaveItemPayload(form);
  assert.equal(payload.originalId, undefined);
  assert.deepEqual(payload.item, {
    id: 'tomato', name: 'Tomate', kind: 'ingredient', cat: 'vegetable', track: 'count', unit: 'unit', container: '', content: null, portion: null,
    market: ['verdulería'], storage: '', diet: [], low: 0, notes: '', active: true,
  });
  assert.deepEqual(payload.stock, { quantity: 3 });
  assert.deepEqual(payload.prices, [{ market: 'verdulería', price: 900, quantity: 1, unit: 'unit', notes: '' }]);
  assert.equal(buildSaveItemPayload({ ...form, addInitialStock: false }).stock, undefined);
});

// The rows of the app, as the store keeps them.
const kitchenData = () => ({
  items: [{ ...RICE }, { ...RICE, id: 'egg', name: 'Huevo', track: 'count', unit: 'unit', container: '', content: null }],
  inventory: [{ ...RICE_STOCK, itemId: 'egg', quantity: 6 }, { ...RICE_STOCK }, { ...RICE_STOCK, quantity: 1, active: false }],
  itemPrices: [...RICE_PRICES, { ...RICE_PRICES[0], market: 'chino', price: 1400 }, { ...RICE_PRICES[0], itemId: 'egg', market: 'coto', price: 300 }],
  recipeItems: [{ recipeId: 'rice_bowl', itemId: 'rice', quantity: 1, requirement: 'required', groupId: '', groupRule: '', notes: '' }],
});

test('an edit shows at once as the sheet will write it, and putting back what it had leaves everything as before', () => {
  const data = kitchenData();
  const base = readFood(data, 'rice');
  const payload = { originalId: 'rice', item: { id: 'white_rice', name: 'Arroz blanco' }, stock: { quantity: 8 }, prices: [{ market: 'COTO', price: 1600, quantity: 1, unit: '', notes: '' }] };
  const shown = writeFood(data, 'rice', applySave(base, payload, '2026-11-25T12:00:00.000Z'));

  assert.deepEqual(shown.items.map(item => item.id), ['white_rice', 'egg'], 'the food keeps its place');
  assert.equal(shown.items[0].name, 'Arroz blanco');
  assert.equal(shown.items[0].content, 4, 'what was not sent stays');
  assert.deepEqual(shown.inventory.map(row => [row.itemId, row.quantity, row.active]), [['egg', 6, true], ['white_rice', 8, true], ['white_rice', 1, false]]);
  assert.equal(shown.inventory[1].dueDate, RICE_STOCK.dueDate, 'a date not sent stays');
  assert.deepEqual(shown.itemPrices.map(price => [price.itemId, price.market, price.price]), [['white_rice', 'COTO', 1600], ['white_rice', 'chino', 1400], ['egg', 'coto', 300]]);
  assert.deepEqual(shown.recipeItems.map(row => row.itemId), ['white_rice'], 'the recipes follow the new id');

  const undone = writeFood(shown, 'white_rice', base);
  assert.deepEqual(undone, { ...data, inventory: data.inventory, itemPrices: data.itemPrices });
});

test('the sheet’s answer replaces what was shown, and what the save did not touch stays as it was', () => {
  const data = kitchenData();
  const base = readFood(data, 'rice');
  const answer = {
    item: { ...RICE, name: 'Arroz blanco' }, previousItemId: 'rice', inventoryItem: null,
    itemPrices: [{ ...RICE_PRICES[0], market: 'chino', price: 1350, updatedAt: '2026-11-25T12:00:03.000Z' }],
  };
  const rows = savedRows(base, answer);
  assert.equal(rows.item.name, 'Arroz blanco');
  assert.deepEqual(rows.stock, RICE_STOCK, 'a save without stock leaves the stock as it was');
  assert.deepEqual(rows.prices.map(price => [price.market, price.price]), [['coto', 1500], ['chino', 1350]]);
});

test('a new food goes at the end, with its stock and its prices', () => {
  const data = kitchenData();
  const payload = { item: { id: 'tomato', name: 'Tomate', kind: 'ingredient', cat: 'vegetable', unit: 'unit' }, stock: { quantity: 3 } };
  const rows = applySave(readFood(data, 'tomato'), payload, '2026-11-25T12:00:00.000Z');
  const shown = writeFood(data, 'tomato', rows);
  assert.deepEqual(shown.items.at(-1), { market: [], storage: '', diet: [], low: 0, notes: '', active: true, track: '', container: '', content: null, portion: null, ...payload.item });
  assert.deepEqual(shown.inventory.at(-1), { itemId: 'tomato', quantity: 3, dueDate: '', updatedAt: '2026-11-25T12:00:00.000Z', active: true, state: '' });
});

// Sprint 11, backend 25: a recipe also names the food it leaves to keep, and a new id reaches it, both ways.
test('a recipe that leaves the food to keep follows its new id; one that does not stays as it was', () => {
  const recipe = (id, yieldItemId) => ({ id, name: id, yieldItemId, yieldQuantity: yieldItemId ? 4 : null });
  const data = { ...kitchenData(), recipes: [recipe('rice_batch', 'rice'), recipe('omelette', 'egg'), recipe('salad', '')] };
  const shown = writeFood(data, 'rice', applySave(readFood(data, 'rice'), { originalId: 'rice', item: { id: 'white_rice' } }, '2026-11-25T12:00:00.000Z'));
  assert.deepEqual(shown.recipes.map(entry => [entry.id, entry.yieldItemId]), [['rice_batch', 'white_rice'], ['omelette', 'egg'], ['salad', '']]);
  const back = writeFood(shown, 'white_rice', readFood(data, 'rice'));
  assert.deepEqual(back.recipes, data.recipes);
  // Without recipes in the data (an older caller), nothing about them is added.
  assert.equal('recipes' in writeFood(kitchenData(), 'rice', readFood(kitchenData(), 'rice')), false);
});
