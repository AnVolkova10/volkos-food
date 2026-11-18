import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen, loadBackend } from './backend/harness.mjs';

// Sprint 3: one read for everything, cooking with the list the app decides, and the optional write key.

test('getBootstrap answers what the separate reads answer, in one go', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const bootstrap = backend.get('getBootstrap');
  assert.equal(bootstrap.ok, true);
  assert.deepEqual(Object.keys(bootstrap.data).sort(), ['inventory', 'itemPrices', 'items', 'recipeItems', 'recipes']);
  assert.deepEqual(bootstrap.data.items, backend.get('getItems').data.items);
  assert.deepEqual(bootstrap.data.inventory, backend.get('getInventory').data.inventory);
  assert.deepEqual(bootstrap.data.itemPrices, backend.get('getItemPrices').data.itemPrices);
  assert.deepEqual(bootstrap.data.recipes, backend.get('getRecipes').data.recipes);
  assert.deepEqual(bootstrap.data.recipeItems, backend.get('getRecipeItems').data.recipeItems);
  assert.deepEqual(backend.writes(), [], 'a read writes nothing');
});

test('getBootstrap carries the data warnings of every tab, prices included', () => {
  const tabs = kitchen();
  tabs.ItemPrices.push(['ghost', 'coto', 10, 'ARS', 1, 'unit', '', '', true]);
  const response = loadBackend({ tabs }).get('getBootstrap');
  assert.equal(response.ok, true);
  assert.ok(response.errors.some(issue => issue.tab === 'ItemPrices' && issue.code === 'broken_reference'));
});

test('consumeInventory deducts exactly what the app sends, rounded, under the lock', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('consumeInventory', {
    recipeId: 'creamy_pasta',
    consumptions: [{ itemId: 'pasta', quantity: 0.3, unit: 'unit' }, { itemId: 'cream', quantity: 0.75 }, { itemId: 'red_onion', quantity: 1 }],
  });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.equal(response.data.recipeId, 'creamy_pasta');
  const stock = Object.fromEntries(backend.rows('Inventory').map(row => [row.itemId, row.quantity]));
  assert.deepEqual([stock.pasta, stock.cream, stock.red_onion, stock.butter], [2.1, 0.25, 1, 250]);
  assert.deepEqual(response.data.inventory.map(row => [row.itemId, row.quantity]), [['pasta', 2.1], ['cream', 0.25], ['red_onion', 1]]);
  assert.equal(backend.lock.acquired, 1);
  assert.equal(backend.lock.writesWithoutLock, 0);
  assert.equal(backend.writes().length, 3, 'one write per food');
});

test('consumeInventory adds up a food sent twice and keeps date cells as dates', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('consumeInventory', { recipeId: 'x', consumptions: [{ itemId: 'egg', quantity: 1 }, { itemId: 'egg', quantity: 2 }, { itemId: 'soy_sauce', quantity: 0.25 }] });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  const rows = Object.fromEntries(backend.rows('Inventory').map(row => [row.itemId, row]));
  assert.equal(rows.egg.quantity, 19);
  assert.equal(rows.soy_sauce.quantity, 0.75);
  assert.ok(rows.soy_sauce.dueDate instanceof Date);
  assert.equal(rows.soy_sauce.notes, 'abierta');
});

test('consumeInventory refuses what it cannot deduct, and then writes nothing', () => {
  const cases = [
    [[], 'missing_required_field'],
    [[{ itemId: 'ghost', quantity: 1 }], 'broken_reference'],
    [[{ itemId: 'pan', quantity: 1 }], 'not_deductible'],
    [[{ itemId: 'tissues', quantity: 1 }], 'not_deductible'],
    [[{ itemId: 'egg', quantity: 0 }], 'invalid_number'],
    [[{ itemId: 'egg', quantity: 'dos' }], 'invalid_number'],
    [[{ itemId: 'egg', quantity: 30 }], 'not_enough_stock'],
    [[{ itemId: 'onion', quantity: 1 }], 'not_enough_stock'],
    [[{ itemId: 'butter', quantity: 10, unit: 'unit' }], 'unit_mismatch'],
    [[{ itemId: 'cooked_lentils', quantity: 1 }], 'missing_stock'],
  ];
  for (const [consumptions, code] of cases) {
    const backend = loadBackend({ tabs: kitchen() });
    const response = backend.post('consumeInventory', { recipeId: 'x', consumptions });
    assert.equal(response.ok, false, JSON.stringify(consumptions));
    assert.ok(response.errors.some(issue => issue.code === code), `${JSON.stringify(consumptions)} -> ${response.errors.map(issue => issue.code)}`);
    assert.deepEqual(backend.writes(), [], `${JSON.stringify(consumptions)} wrote something`);
  }
});

test('without a stored key, saves stay open as before', () => {
  const backend = loadBackend({ tabs: kitchen() });
  assert.equal(backend.post('updateInventoryItem', { itemId: 'egg', quantity: 20 }).ok, true);
  assert.equal(backend.post('updateInventoryItem', { itemId: 'egg', quantity: 19 }, { key: 'cualquiera' }).ok, true);
});

test('with a stored key, saves need it and reads do not', () => {
  const properties = { SPREADSHEET_ID: 'sheet-under-test', WRITE_KEY: 'pan con manteca' };
  const backend = loadBackend({ tabs: kitchen(), properties });

  for (const key of [undefined, '', 'otra cosa']) {
    const refused = backend.post('updateInventoryItem', { itemId: 'egg', quantity: 1 }, { key });
    assert.equal(refused.ok, false);
    assert.equal(refused.errors[0].code, 'unauthorized');
    assert.equal(refused.meta.action, 'updateInventoryItem');
  }
  assert.deepEqual(backend.opened, [], 'a refused save does not even open the sheet');
  assert.deepEqual(backend.writes(), []);

  assert.equal(backend.post('updateInventoryItem', { itemId: 'egg', quantity: 1 }, { key: 'pan con manteca' }).ok, true);
  assert.equal(backend.post('consumeInventory', { recipeId: 'x', consumptions: [{ itemId: 'egg', quantity: 1 }] }, { key: 'pan con manteca' }).ok, true);
  assert.equal(backend.rows('Inventory').find(row => row.itemId === 'egg').quantity, 0);

  assert.equal(backend.get('getBootstrap').ok, true, 'reads stay open');
  assert.equal(backend.get('migrateSchema').errors[0].code, 'unauthorized', 'migrateSchema writes, so it needs the key');
  assert.equal(backend.get('migrateSchema', { key: 'pan con manteca' }).ok, true);
});
