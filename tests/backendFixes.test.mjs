import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edit, kitchen, loadBackend, row as cells, table } from './backend/harness.mjs';

// One test per finding of docs/BACKEND_REVIEW.md (the code in each name). A code stays in PENDING until its fix lands.
const PENDING = new Set([]);
const check = (name, fn) => test(name, PENDING.has(name.split(/[: +]/)[0]) ? { todo: 'falta el arreglo' } : {}, fn);
const WRITE_CALLS = [
  ['updateInventoryItem', { itemId: 'egg', quantity: 20 }],
  ['consumeInventory', { recipeId: 'butter_pasta', consumptions: [{ itemId: 'pasta', quantity: 0.3, unit: 'unit' }] }],
  ['addItem', { id: 'tomato', name: 'Tomate', kind: 'ingredient', cat: 'vegetable', unit: 'unit' }],
  ['updateItem', { originalId: 'egg', id: 'egg', name: 'Huevo', kind: 'ingredient', cat: 'protein', unit: 'unit' }],
  ['upsertItemPrice', { itemId: 'egg', market: 'coto', price: 1500, quantity: 12 }],
  ['saveRecipe', { recipe: { id: 'omelette', name: 'Omelette' }, recipeItems: [{ itemId: 'egg', quantity: 2 }] }],
  ['saveRecipe', { originalId: 'butter_pasta', recipeItems: [{ itemId: 'pasta', quantity: 0.3 }, { itemId: 'butter', quantity: 5 }] }],
];

check('E4: every save holds the script lock while it reads and writes', () => {
  for (const [action, payload] of WRITE_CALLS) {
    const backend = loadBackend({ tabs: kitchen() });
    const response = backend.post(action, payload);
    assert.equal(response.ok, true, `${action}: ${JSON.stringify(response.errors)}`);
    assert.equal(backend.lock.acquired, 1, `${action} takes the lock`);
    assert.equal(backend.lock.released, 1, `${action} gives it back`);
    assert.equal(backend.lock.writesWithoutLock, 0, `${action} writes only under the lock`);
  }
});

check('E4: a busy lock answers with the usual envelope and writes nothing', () => {
  const backend = loadBackend({ tabs: kitchen(), lockFree: false });
  const response = backend.post('updateInventoryItem', { itemId: 'egg', quantity: 20 });
  assert.equal(response.ok, false);
  assert.equal(response.errors[0].code, 'busy');
  assert.equal(response.meta.action, 'updateInventoryItem');
  assert.deepEqual(backend.writes(), []);
});

check('E5: a row is written in one go', () => {
  const backend = loadBackend({ tabs: kitchen() });
  backend.post('updateInventoryItem', { itemId: 'egg', quantity: 20 });
  assert.deepEqual(backend.writes().map(write => [write.sheet, write.op, write.numRows]), [['Inventory', 'setValues', 1]]);

  backend.clearWrites();
  backend.post('consumeInventory', { recipeId: 'creamy_pasta', consumptions: [{ itemId: 'pasta', quantity: 0.3 }, { itemId: 'cream', quantity: 0.75 }, { itemId: 'red_onion', quantity: 1 }] });
  assert.equal(backend.writes().length, 3, 'one write per changed row');
  assert.ok(backend.writes().every(write => write.op === 'setValues' && write.numRows === 1));
});

check('E7: renaming an id rewrites each referencing column once', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('updateItem', { originalId: 'egg', id: 'huevo', name: 'Huevo', kind: 'ingredient', cat: 'protein', unit: 'unit' });
  assert.equal(response.ok, true);
  const bySheet = backend.writes().reduce((total, write) => ({ ...total, [write.sheet]: (total[write.sheet] ?? 0) + 1 }), {});
  assert.deepEqual(bySheet, { Items: 1, Inventory: 1, ItemPrices: 1, RecipeItems: 1 });
  assert.equal(backend.rows('RecipeItems').filter(row => row.itemId === 'huevo').length, 2);
});

check('E1: a stock change keeps the due date it did not change', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const before = backend.get('getBootstrap').data.inventory.find(row => row.itemId === 'soy_sauce');

  // What the app sends: the same date it read, as an ISO string. Notes from a tab of before version 20 are ignored.
  backend.post('updateInventoryItem', { itemId: 'soy_sauce', quantity: 0.5, dueDate: before.dueDate, notes: 'abierta' });
  let row = backend.rows('Inventory').find(entry => entry.itemId === 'soy_sauce');
  assert.ok(row.dueDate instanceof Date, 'the date cell keeps its type');
  assert.equal(row.dueDate.getTime(), new Date(2028, 3, 1).getTime());
  assert.equal(row.quantity, 0.5);
  assert.equal('notes' in row, false, 'the stock has no notes since version 20');

  // A client that sends only the amount loses nothing.
  backend.post('updateInventoryItem', { itemId: 'soy_sauce', quantity: 0.25 });
  row = backend.rows('Inventory').find(entry => entry.itemId === 'soy_sauce');
  assert.ok(row.dueDate instanceof Date);

  // A real change still lands.
  const changed = backend.post('updateInventoryItem', { itemId: 'soy_sauce', quantity: 0.25, dueDate: '2029-01-31' });
  row = backend.rows('Inventory').find(entry => entry.itemId === 'soy_sauce');
  assert.equal(row.dueDate, '2029-01-31');
  assert.equal(changed.data.inventoryItem.dueDate, '2029-01-31');
});

check('E6: editing an item keeps what the edit did not send', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('updateItem', { originalId: 'egg', id: 'egg', name: 'Huevos', kind: 'ingredient', cat: 'protein', unit: 'unit' });
  assert.equal(response.ok, true);
  const row = backend.rows('Items').find(entry => entry.id === 'egg');
  assert.equal(row.name, 'Huevos');
  assert.equal(row.low, 5);
  assert.equal(row.market, 'coto, mayorista');
  assert.equal(row.notes, 'Nº 2');
  assert.equal(row.diet, 'vegetarian');
  assert.equal(response.data.item.low, 5);
});

check('E2: a food that comes twice is deducted once with the total', () => {
  const twice = { recipeId: 'egg_twice', consumptions: [{ itemId: 'egg', quantity: 1 }, { itemId: 'egg', quantity: 2 }] };
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('consumeInventory', twice);
  assert.equal(response.ok, true);
  assert.equal(backend.rows('Inventory').find(row => row.itemId === 'egg').quantity, 19);
  assert.deepEqual(response.data.inventory.map(row => [row.itemId, row.quantity]), [['egg', 19]]);

  const tabs = kitchen();
  edit(tabs.Inventory, { itemId: 'egg' }, { quantity: 2 }); // two eggs left, the recipe takes three
  const short = loadBackend({ tabs }).post('consumeInventory', twice);
  assert.equal(short.ok, false);
  assert.ok(short.errors.some(issue => issue.code === 'not_enough_stock'));
});

check('E3 + M9: cooking rounds and touches only the amount and its timestamp', () => {
  const backend = loadBackend({ tabs: kitchen() });
  backend.post('consumeInventory', { recipeId: 'butter_pasta', consumptions: [{ itemId: 'pasta', quantity: 0.3 }] });
  const pasta = backend.rows('Inventory').find(row => row.itemId === 'pasta');
  assert.equal(pasta.quantity, 2.1, 'no 2.0999999999999996');

  const withDate = loadBackend({ tabs: kitchen() });
  withDate.post('consumeInventory', { recipeId: 'x', consumptions: [{ itemId: 'soy_sauce', quantity: 0.1 }] }); // the row with a date cell
  const soy = withDate.rows('Inventory').find(row => row.itemId === 'soy_sauce');
  assert.equal(soy.quantity, 0.9);
  assert.ok(soy.dueDate instanceof Date, 'the due date keeps its type');
  assert.equal(soy.active, true, 'and the other cells stay as they were');
});

// Since version 19 a recipe is saved whole with saveRecipe: the checks of E8 and E9 live there.
check('E8: a recipe cannot get the same ingredient twice or a unit that is not the food\'s', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const edit = recipeItems => backend.post('saveRecipe', { originalId: 'butter_pasta', recipeItems });
  const repeated = edit([{ itemId: 'pasta', quantity: 0.3 }, { itemId: 'pasta', quantity: 0.5, unit: 'unit' }]);
  assert.equal(repeated.ok, false);
  assert.equal(repeated.errors[0].code, 'duplicate_relation');

  const wrongUnit = edit([{ itemId: 'egg', quantity: 50, unit: 'g' }]);
  assert.equal(wrongUnit.ok, false);
  assert.equal(wrongUnit.errors[0].code, 'unit_mismatch');
  assert.deepEqual(backend.writes(), [], 'refused, nothing written');

  const noUnit = edit([{ itemId: 'egg', quantity: 1 }]);
  assert.equal(noUnit.ok, true);
  assert.equal(noUnit.data.recipeItems[0].quantity, 1, 'no unit sent: the amount is in the food\'s unit');
});

check('E9: numbers sent as text are read, and text that is not a number is refused', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const recipe = backend.post('saveRecipe', { recipe: { id: 'tortilla', name: 'Tortilla', servings: '2', time: '25' }, recipeItems: [{ itemId: 'egg', quantity: '0,5', unit: 'unit' }] });
  assert.equal(recipe.ok, true, JSON.stringify(recipe.errors));
  assert.equal(recipe.data.recipe.servings, 2);
  assert.equal(recipe.data.recipe.time, 25);
  assert.equal(recipe.data.recipeItems[0].quantity, 0.5);

  const bad = backend.post('saveRecipe', { recipe: { id: 'pizza', name: 'Pizza', time: 'media hora' }, recipeItems: [{ itemId: 'egg', quantity: 1 }] });
  assert.equal(bad.ok, false);
  assert.equal(bad.errors[0].code, 'invalid_number');
  assert.equal(backend.rows('Recipes').some(row => row.id === 'pizza'), false);

  const item = backend.post('addItem', { id: 'flour', name: 'Harina', kind: 'ingredient', cat: 'carbohydrates', unit: 'g', low: '500' });
  assert.equal(item.data.item.low, 500);
  assert.equal(backend.post('addItem', { id: 'salt', name: 'Sal', kind: 'ingredient', cat: 'seasoning', unit: 'g', low: 'poca' }).ok, false);
});

check('E10: a badly written optional cell does not hide the food', () => {
  const tabs = kitchen();
  edit(tabs.Items, { id: 'egg' }, { low: 'cinco' });
  const response = loadBackend({ tabs }).get('getBootstrap');
  const egg = response.data.items.find(item => item.id === 'egg');
  assert.ok(egg, 'the egg is still there');
  assert.equal(egg.low, 0, 'with the default');
  const issue = response.errors.find(entry => entry.field === 'low');
  assert.equal(issue.severity, 'warning');
});

check('E17: a problem in an unrelated row does not block saving or cooking', () => {
  const tabs = kitchen();
  tabs.RecipeItems.push(cells(tabs.RecipeItems, { recipeId: 'creamy_pasta', itemId: 'ghost', quantity: 1, requirement: 'required' })); // broken reference elsewhere
  tabs.Inventory.push(cells(tabs.Inventory, { itemId: 'ghost_too', quantity: 1, active: true }));
  edit(tabs.Inventory, { itemId: 'egg' }, { quantity: 'doce' }); // a number written as text
  const backend = loadBackend({ tabs });
  assert.equal(backend.post('updateInventoryItem', { itemId: 'pasta', quantity: 3 }).ok, true);
  assert.equal(backend.post('consumeInventory', { recipeId: 'butter_pasta', consumptions: [{ itemId: 'pasta', quantity: 0.3 }] }).ok, true);

  const blocked = backend.post('consumeInventory', { recipeId: 'egg_twice', consumptions: [{ itemId: 'egg', quantity: 1 }] });
  assert.equal(blocked.ok, false, 'a problem in a food being deducted still stops it');
});

check('E11: reads never create tabs or columns; migrateSchema does', () => {
  const tabs = kitchen();
  delete tabs.ItemPrices;
  const backend = loadBackend({ tabs });
  backend.get('getBootstrap');
  assert.equal(backend.spreadsheet.getSheetByName('ItemPrices'), null);
  assert.deepEqual(backend.spreadsheet.writes, []);

  const migrated = backend.get('migrateSchema');
  assert.equal(migrated.ok, true);
  assert.deepEqual(migrated.data.createdTabs, ['ItemPrices']);
});

check('E15: amounts typed with thousands and a decimal comma are read right', () => {
  const tabs = kitchen();
  edit(tabs.Inventory, { itemId: 'butter' }, { quantity: '1.234,5' }); // typed as text
  edit(tabs.Inventory, { itemId: 'pasta' }, { quantity: '2,5' });
  const inventory = loadBackend({ tabs }).get('getBootstrap').data.inventory;
  assert.equal(inventory.find(row => row.itemId === 'butter').quantity, 1234.5);
  assert.equal(inventory.find(row => row.itemId === 'pasta').quantity, 2.5);
});

check('fixture sanity: the kitchen loads without data errors', () => {
  const response = loadBackend({ tabs: { ...kitchen(), Notas: table('Items', []) } }).get('getBootstrap');
  assert.deepEqual(response.errors.filter(issue => issue.severity === 'error'), []);
});
