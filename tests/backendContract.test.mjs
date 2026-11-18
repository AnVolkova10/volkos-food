import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen, loadBackend } from './backend/harness.mjs';

// What the published app reads from each action today. These must keep passing through every fix:
// the site on main may run an older bundle than the repo.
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
  const response = backend.get('getItems');
  assert.equal(response.ok, false);
  assert.equal(response.errors[0].code, 'missing_spreadsheet_id');
});

test('reads keep their shape and types', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const items = backend.get('getItems');
  envelope(items, 'getItems');
  assert.equal(items.ok, true);
  const egg = items.data.items.find(item => item.id === 'egg');
  assert.deepEqual(egg, {
    id: 'egg', name: 'Huevo', kind: 'ingredient', cat: 'protein', unit: 'unit', img: 'art:huevo', market: ['coto', 'mayorista'],
    storage: 'fridge', diet: ['vegetarian'], taste: ['salty'], base: false, low: 5, notes: 'Nº 2', active: true,
  });

  const inventory = backend.get('getInventory');
  envelope(inventory, 'getInventory');
  const soy = inventory.data.inventory.find(row => row.itemId === 'soy_sauce');
  assert.equal(soy.dueDate, new Date(2028, 3, 1).toISOString(), 'a date cell comes out as an ISO instant');
  assert.equal(soy.notes, 'abierta');

  const prices = backend.get('getItemPrices');
  envelope(prices, 'getItemPrices');
  assert.deepEqual(prices.data.itemPrices[0], { itemId: 'egg', market: 'coto', price: 1000, currency: 'ARS', quantity: 12, unit: 'unit', updatedAt: '', notes: '', active: true });

  const recipes = backend.get('getRecipes');
  envelope(recipes, 'getRecipes');
  assert.deepEqual(recipes.data.recipes.find(recipe => recipe.id === 'creamy_pasta').meal, ['lunch', 'dinner']);
  assert.equal(recipes.data.recipes.find(recipe => recipe.id === 'creamy_pasta').servings, null);

  const recipeItems = backend.get('getRecipeItems');
  envelope(recipeItems, 'getRecipeItems');
  const tool = recipeItems.data.recipeItems.find(row => row.itemId === 'pan');
  assert.equal(tool.quantity, null);
  assert.equal(tool.requirement, 'required');
});

test('availability keeps its states', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.get('getAvailableRecipes');
  envelope(response, 'getAvailableRecipes');
  const byId = Object.fromEntries(response.data.availableRecipes.map(entry => [entry.recipe.id, entry]));
  assert.equal(byId.creamy_pasta.availabilityState, 'available', 'red onion covers the onion group');
  assert.deepEqual(byId.creamy_pasta.alternativeGroups[0].availableOptions.map(option => option.itemId), ['red_onion']);
  assert.equal(byId.butter_pasta.availabilityState, 'available');
  assert.deepEqual(Object.keys(byId.butter_pasta).sort(), [
    'alternativeGroups', 'availabilityState', 'dataErrors', 'lowStockWarnings', 'missingAlternativeGroups', 'missingBaseItems',
    'missingOptionalItems', 'missingRequiredItems', 'missingTools', 'recipe', 'supplyWarnings',
  ]);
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

test('cookRecipe answers with the changed rows and what runs low', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const response = backend.post('cookRecipe', { recipeId: 'creamy_pasta', consumptionOverrides: [{ itemId: 'red_onion', quantity: 1, unit: 'unit' }] });
  envelope(response, 'cookRecipe');
  assert.equal(response.ok, true);
  assert.equal(response.data.recipeId, 'creamy_pasta');
  assert.deepEqual(response.data.inventory.map(row => row.itemId).sort(), ['cream', 'pasta', 'red_onion']);
  assert.ok(Array.isArray(response.data.lowStockWarnings));
  const rows = Object.fromEntries(backend.rows('Inventory').map(row => [row.itemId, row.quantity]));
  assert.equal(rows.cream, 0.25);
  assert.equal(rows.red_onion, 1);
  assert.equal(rows.butter, 250, 'base items are not deducted');

  const blocked = backend.post('cookRecipe', { recipeId: 'butter_pasta', consumptionOverrides: [{ itemId: 'pasta', quantity: 99, unit: 'unit' }] });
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

  const recipe = backend.post('addRecipe', { id: 'omelette', name: 'Omelette', servings: 1, time: 10, meal: ['breakfast'] });
  envelope(recipe, 'addRecipe');
  assert.equal(recipe.ok, true);
  const ingredient = backend.post('addRecipeItem', { recipeId: 'omelette', itemId: 'egg', quantity: 2, unit: 'unit', requirement: 'required' });
  envelope(ingredient, 'addRecipeItem');
  assert.equal(ingredient.ok, true);
  assert.equal(ingredient.data.recipeItem.quantity, 2);
  assert.equal(backend.post('addRecipeItem', { recipeId: 'omelette', itemId: 'nope', quantity: 1 }).ok, false);
});
