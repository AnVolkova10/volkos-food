import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen, loadBackend } from './backend/harness.mjs';

// What the published app reads and sends. These must keep passing through every change of the backend.
const envelope = (response, action) => {
  assert.deepEqual(Object.keys(response).sort(), ['data', 'errors', 'meta', 'ok']);
  assert.equal(response.meta.action, action);
  assert.equal(typeof response.meta.timestamp, 'string');
  assert.equal(typeof response.meta.hasWarnings, 'boolean');
  assert.ok(Array.isArray(response.errors));
};

test('an unknown action answers without opening the spreadsheet', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.get('ping');
  assert.equal(response.ok, false);
  assert.equal(response.errors[0].code, 'unknown_action');
  assert.deepEqual(backend.opened, []);
});

test('the spreadsheet id comes from the script properties', () => {
  const backend = loadBackend({ tabs: kitchen(), properties: {} });
  const response = backend.get('getBootstrap');
  assert.equal(response.ok, false);
  assert.equal(response.errors[0].code, 'missing_spreadsheet_id');
});

test('the actions the app stopped using are gone', () => {
  const backend = loadBackend({ tabs: kitchen() });
  for (const action of ['getItems', 'getInventory', 'getItemPrices', 'getRecipes', 'getRecipeItems', 'getAvailableRecipes', 'getShoppingListCandidates']) {
    assert.equal(backend.get(action).errors[0].code, 'unknown_action', action);
  }
  assert.equal(backend.post('cookRecipe', { recipeId: 'butter_pasta', consumptionOverrides: [] }).errors[0].code, 'unknown_action');
  // Version 19: recipes are saved whole with saveRecipe; the one-row-at-a-time actions are gone.
  assert.equal(backend.post('addRecipe', { id: 'omelette', name: 'Omelette' }).errors[0].code, 'unknown_action');
  assert.equal(backend.post('addRecipeItem', { recipeId: 'egg_twice', itemId: 'butter', quantity: 5, unit: 'g' }).errors[0].code, 'unknown_action');
  assert.deepEqual(backend.writes(), []);
});

test('getBootstrap keeps the shape and types of every tab', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const bootstrap = backend.get('getBootstrap');
  envelope(bootstrap, 'getBootstrap');
  assert.equal(bootstrap.ok, true);
  // img, taste and base are no columns since version 20: neutral values, for tabs of the app opened before it.
  const egg = bootstrap.data.items.find(item => item.id === 'egg');
  assert.deepEqual(egg, {
    id: 'egg', name: 'Huevo', kind: 'ingredient', cat: 'protein', track: '', unit: 'unit', container: '', content: null, portion: null, low: 5,
    market: ['coto', 'mayorista'], storage: 'fridge', diet: ['vegetarian'], notes: 'Nº 2', active: true, img: '', taste: [], base: false,
  });
  assert.equal(bootstrap.data.inventory.find(row => row.itemId === 'egg').state, '', 'counted foods carry no state');

  const soy = bootstrap.data.inventory.find(row => row.itemId === 'soy_sauce');
  assert.equal(soy.dueDate, new Date(2028, 3, 1).toISOString(), 'a date cell comes out as an ISO instant');
  assert.equal(soy.notes, '', 'the stock keeps no notes: they live with the food');

  assert.deepEqual(bootstrap.data.itemPrices[0], { itemId: 'egg', market: 'coto', price: 1000, quantity: 12, unit: 'unit', updatedAt: '', notes: '', active: true, currency: 'ARS' });

  const creamy = bootstrap.data.recipes.find(recipe => recipe.id === 'creamy_pasta');
  assert.deepEqual(creamy.meal, ['lunch', 'dinner']);
  assert.equal(creamy.servings, null);
  assert.deepEqual([creamy.difficulty, creamy.occasion, creamy.flavor, creamy.img], ['easy', 'quick', [], '']);

  const tool = bootstrap.data.recipeItems.find(row => row.itemId === 'pan');
  assert.equal(tool.quantity, null);
  assert.equal(tool.requirement, 'required');
  assert.equal(tool.unit, '', 'an amount is in its food\'s unit: the rows carry none');
});

test('updateInventoryItem answers with the saved row', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('updateInventoryItem', { itemId: 'egg', quantity: 21, dueDate: '', notes: '' });
  envelope(response, 'updateInventoryItem');
  assert.equal(response.ok, true);
  assert.equal(response.data.inventoryItem.itemId, 'egg');
  assert.equal(response.data.inventoryItem.quantity, 21);
  assert.equal(response.data.inventoryItem.active, true);
  assert.equal(typeof response.data.inventoryItem.updatedAt, 'string');
  assert.equal(backend.rows('Inventory').find(row => row.itemId === 'egg').quantity, 21);

  const created = backend.post('updateInventoryItem', { itemId: 'cooked_lentils', quantity: 2 });
  assert.equal(created.ok, true, 'an item without a stock row gets one');
  assert.equal(backend.rows('Inventory').find(row => row.itemId === 'cooked_lentils').quantity, 2);

  const missing = backend.post('updateInventoryItem', { itemId: 'nope', quantity: 1 });
  assert.equal(missing.ok, false);
  assert.equal(missing.errors.at(-1).code, 'broken_reference');
});

test('consumeInventory answers with the recipe and the changed rows', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('consumeInventory', { recipeId: 'creamy_pasta', consumptions: [{ itemId: 'pasta', quantity: 0.3, unit: 'unit' }, { itemId: 'cream', quantity: 0.75, unit: 'unit' }, { itemId: 'red_onion', quantity: 1, unit: 'unit' }] });
  envelope(response, 'consumeInventory');
  assert.equal(response.ok, true);
  assert.deepEqual(Object.keys(response.data).sort(), ['inventory', 'recipeId']);
  assert.equal(response.data.recipeId, 'creamy_pasta');
  assert.deepEqual(response.data.inventory.map(row => row.itemId).sort(), ['cream', 'pasta', 'red_onion']);
  const rows = Object.fromEntries(backend.rows('Inventory').map(row => [row.itemId, row.quantity]));
  assert.equal(rows.cream, 0.25);
  assert.equal(rows.red_onion, 1);

  const blocked = backend.post('consumeInventory', { recipeId: 'butter_pasta', consumptions: [{ itemId: 'pasta', quantity: 99, unit: 'unit' }] });
  envelope(blocked, 'consumeInventory');
  assert.equal(blocked.ok, false);
  assert.ok(blocked.errors.some(issue => issue.code === 'not_enough_stock'));
});

test('items, prices and recipes are created and edited with the same answers', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const added = backend.post('addItem', { id: 'tomato', name: 'Tomate', kind: 'ingredient', cat: 'vegetable', unit: 'unit', market: ['verdulería'], low: 2 });
  envelope(added, 'addItem');
  assert.equal(added.ok, true);
  assert.equal(added.data.item.id, 'tomato');
  assert.equal(backend.rows('Items').find(row => row.id === 'tomato').market, 'verdulería');
  assert.equal(backend.post('addItem', { id: 'egg', name: 'Otro', kind: 'ingredient', cat: 'protein', unit: 'unit' }).errors[0].code, 'duplicate_id');

  const renamed = backend.post('updateItem', { originalId: 'pasta', id: 'noodles', name: 'Fideos', kind: 'ingredient', cat: 'carbohydrates', unit: 'unit', market: ['coto'], storage: 'bottom counter', diet: [], taste: [], base: false, low: 1, notes: '', active: true, img: '' });
  envelope(renamed, 'updateItem');
  assert.equal(renamed.ok, true);
  assert.equal(renamed.data.previousItemId, 'pasta');
  assert.ok(backend.rows('Inventory').some(row => row.itemId === 'noodles'));
  assert.ok(backend.rows('RecipeItems').filter(row => row.itemId === 'noodles').length === 2);

  const price = backend.post('upsertItemPrice', { itemId: 'egg', market: 'coto', price: 1200, quantity: 12, unit: 'unit' });
  envelope(price, 'upsertItemPrice');
  assert.equal(price.ok, true);
  assert.equal(backend.rows('ItemPrices').length, 1, 'same item and market updates the row');
  assert.equal(backend.rows('ItemPrices')[0].price, 1200);

  const recipe = backend.post('saveRecipe', { recipe: { id: 'omelette', name: 'Omelette', servings: 1, time: 10, meal: ['breakfast'] }, recipeItems: [{ itemId: 'egg', quantity: 2, unit: 'unit', requirement: 'required' }] });
  envelope(recipe, 'saveRecipe');
  assert.equal(recipe.ok, true);
  assert.deepEqual(Object.keys(recipe.data).sort(), ['recipe', 'recipeItems']);
  assert.equal(recipe.data.recipe.servings, 1);
  assert.deepEqual(recipe.data.recipeItems.map(row => [row.recipeId, row.itemId, row.quantity]), [['omelette', 'egg', 2]]);
  const refused = backend.post('saveRecipe', { recipe: { id: 'tortilla', name: 'Tortilla' }, recipeItems: [{ itemId: 'nope', quantity: 1 }] });
  envelope(refused, 'saveRecipe');
  assert.deepEqual([refused.ok, refused.data], [false, { recipe: null, recipeItems: null }]);
});
