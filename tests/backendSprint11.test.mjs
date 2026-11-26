import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edit, kitchen, loadBackend, row } from './backend/harness.mjs';

// Sprint 11, backend 25: what a recipe leaves to keep, such as the hummus to its jar (Notion, 24/11; Ángela, 25/11).
// The recipe says which food and how much, in two new columns; cooking adds it in the same request as the deductions,
// all of it or nothing.

const codes = response => response.errors.map(issue => issue.code);
const recipe = (backend, id) => backend.rows('Recipes').find(candidate => candidate.id === id);
const stockOf = (backend, id) => backend.rows('Inventory').filter(candidate => candidate.itemId === id);
const bootstrapRecipe = (backend, id) => backend.get('getBootstrap').data.recipes.find(candidate => candidate.id === id);

// The kitchen with a hummus to keep in grams, a dip that goes by state, and the recipe that makes the hummus.
function withHummus() {
  const tabs = kitchen();
  tabs.Items.push(row(tabs.Items, { id: 'hummus', name: 'Hummus', kind: 'prep', cat: 'cooked', unit: 'g', track: 'measure', container: 'plastic flask', content: 250, low: 0, active: true }));
  tabs.Items.push(row(tabs.Items, { id: 'dip', name: 'Salsita', kind: 'ingredient', cat: 'dressing', unit: 'unit', track: 'state', low: 0, active: true }));
  tabs.Items.push(row(tabs.Items, { id: 'old_jam', name: 'Mermelada vieja', kind: 'ingredient', cat: 'sweet', unit: 'unit', low: 0, active: false }));
  tabs.Inventory.push(row(tabs.Inventory, { itemId: 'hummus', quantity: 100, dueDate: '2026-12-24', active: true }));
  tabs.Recipes.push(row(tabs.Recipes, { id: 'make_hummus', name: 'Hummus casero', servings: 1, active: true }));
  tabs.RecipeItems.push(row(tabs.RecipeItems, { recipeId: 'make_hummus', itemId: 'egg', quantity: 1, requirement: 'required' }));
  return tabs;
}

test('the Recipes tab gains yieldItemId and yieldQuantity, and the reads give them', () => {
  const tabs = withHummus();
  edit(tabs.Recipes, { id: 'make_hummus' }, { yieldItemId: 'hummus', yieldQuantity: 250 });
  const backend = loadBackend({ tabs });
  const read = bootstrapRecipe(backend, 'make_hummus');
  assert.equal(read.yieldItemId, 'hummus');
  assert.equal(read.yieldQuantity, 250);
  const plain = bootstrapRecipe(backend, 'creamy_pasta');
  assert.equal(plain.yieldItemId, '');
  assert.equal(plain.yieldQuantity, null);
});

test('saveRecipe keeps what a recipe leaves; an edit without it, or archiving, leaves it as it was', () => {
  const backend = loadBackend({ tabs: withHummus() });
  const created = backend.post('saveRecipe', { recipe: { id: 'hummus_2', name: 'Hummus doble', yieldItemId: 'hummus', yieldQuantity: 500 }, recipeItems: [{ itemId: 'egg', quantity: 2 }] });
  assert.equal(created.ok, true, JSON.stringify(created.errors));
  assert.deepEqual([created.data.recipe.yieldItemId, created.data.recipe.yieldQuantity], ['hummus', 500]);
  assert.deepEqual([recipe(backend, 'hummus_2').yieldItemId, recipe(backend, 'hummus_2').yieldQuantity], ['hummus', 500]);

  // A tab opened before version 25 sends neither, and archiving sends only `active`.
  assert.equal(backend.post('saveRecipe', { originalId: 'hummus_2', recipe: { name: 'Hummus doble!' }, recipeItems: [{ itemId: 'egg', quantity: 2 }] }).ok, true);
  assert.equal(backend.post('saveRecipe', { originalId: 'hummus_2', recipe: { active: false } }).ok, true);
  assert.deepEqual([recipe(backend, 'hummus_2').yieldItemId, recipe(backend, 'hummus_2').yieldQuantity, recipe(backend, 'hummus_2').active], ['hummus', 500, false]);

  // Taking the food away takes the amount too.
  const cleared = backend.post('saveRecipe', { originalId: 'hummus_2', recipe: { yieldItemId: '' } });
  assert.equal(cleared.ok, true);
  assert.deepEqual([cleared.data.recipe.yieldItemId, cleared.data.recipe.yieldQuantity], ['', null]);

  // A new recipe without it has it empty.
  const plain = backend.post('saveRecipe', { recipe: { id: 'plain', name: 'Simple' }, recipeItems: [{ itemId: 'egg', quantity: 1 }] });
  assert.deepEqual([plain.data.recipe.yieldItemId, plain.data.recipe.yieldQuantity], ['', null]);
});

test('what a recipe leaves must be an active ingredient or preparation, with an amount above 0', () => {
  const backend = loadBackend({ tabs: withHummus() });
  const before = JSON.stringify(backend.rows('Recipes'));
  const refused = payload => codes(backend.post('saveRecipe', { originalId: 'make_hummus', recipe: payload }));
  assert.deepEqual(refused({ yieldItemId: 'nope', yieldQuantity: 1 }), ['broken_reference']);
  assert.deepEqual(refused({ yieldItemId: 'old_jam', yieldQuantity: 1 }), ['broken_reference'], 'archived');
  assert.deepEqual(refused({ yieldItemId: 'pan', yieldQuantity: 1 }), ['not_producible'], 'a utensil');
  assert.deepEqual(refused({ yieldItemId: 'tissues', yieldQuantity: 1 }), ['not_producible'], 'a supply');
  assert.deepEqual(refused({ yieldItemId: 'hummus', yieldQuantity: 0 }), ['invalid_number']);
  assert.ok(refused({ yieldItemId: 'hummus', yieldQuantity: 'mucho' }).includes('invalid_number'));
  assert.equal(JSON.stringify(backend.rows('Recipes')), before, 'a refusal writes nothing');
  // One that goes by state takes no amount.
  const byState = backend.post('saveRecipe', { originalId: 'make_hummus', recipe: { yieldItemId: 'dip', yieldQuantity: 3 } });
  assert.deepEqual([byState.data.recipe.yieldItemId, byState.data.recipe.yieldQuantity], ['dip', null]);
});

test('cooking adds what the recipe leaves, in the same request as the deductions; the due date stays', () => {
  const backend = loadBackend({ tabs: withHummus() });
  const response = backend.post('consumeInventory', {
    recipeId: 'make_hummus', consumptions: [{ itemId: 'egg', quantity: 1, unit: 'unit' }], produced: [{ itemId: 'hummus', quantity: 250, unit: 'g' }],
  });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.deepEqual(response.data.inventory.map(entry => [entry.itemId, entry.quantity]), [['egg', 21], ['hummus', 350]]);
  assert.equal(stockOf(backend, 'hummus')[0].quantity, 350);
  assert.equal(stockOf(backend, 'hummus')[0].dueDate, '2026-12-24');
  assert.equal(stockOf(backend, 'egg')[0].quantity, 21);
});

test('a food without a stock row gets one; one that goes by state is «hay»; the same food twice adds up', () => {
  const tabs = withHummus();
  tabs.Inventory = tabs.Inventory.filter(cells => cells[0] !== 'hummus');
  const backend = loadBackend({ tabs });
  const response = backend.post('consumeInventory', {
    recipeId: 'make_hummus', consumptions: [], produced: [{ itemId: 'hummus', quantity: 250 }, { itemId: 'hummus', quantity: 125 }, { itemId: 'dip' }],
  });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.deepEqual(stockOf(backend, 'hummus').map(entry => [entry.quantity, entry.active]), [[375, true]]);
  assert.deepEqual(stockOf(backend, 'dip').map(entry => [entry.quantity, entry.state]), [[0, 'ok']]);
  assert.deepEqual(response.data.inventory.map(entry => [entry.itemId, entry.quantity, entry.state]), [['hummus', 375, ''], ['dip', 0, 'ok']]);
  // And the reads take the new rows as they take the others.
  const read = backend.get('getBootstrap').data.inventory.filter(entry => entry.itemId === 'hummus' || entry.itemId === 'dip');
  assert.deepEqual(read.map(entry => [entry.itemId, entry.quantity, entry.state]), [['hummus', 375, ''], ['dip', 0, 'ok']]);
});

test('all of it or nothing: a refusal of either part writes nothing', () => {
  const backend = loadBackend({ tabs: withHummus() });
  const before = JSON.stringify(backend.rows('Inventory'));
  const cook = (consumptions, produced) => codes(backend.post('consumeInventory', { recipeId: 'make_hummus', consumptions, produced }));
  assert.deepEqual(cook([{ itemId: 'egg', quantity: 99, unit: 'unit' }], [{ itemId: 'hummus', quantity: 250 }]), ['not_enough_stock']);
  assert.deepEqual(cook([{ itemId: 'egg', quantity: 1, unit: 'unit' }], [{ itemId: 'hummus', quantity: 0 }]), ['invalid_number']);
  assert.deepEqual(cook([{ itemId: 'egg', quantity: 1, unit: 'unit' }], [{ itemId: 'hummus', quantity: 2, unit: 'unit' }]), ['unit_mismatch']);
  assert.deepEqual(cook([{ itemId: 'egg', quantity: 1, unit: 'unit' }], [{ itemId: 'pan', quantity: 1 }]), ['not_producible']);
  assert.deepEqual(cook([{ itemId: 'egg', quantity: 1, unit: 'unit' }], [{ itemId: 'old_jam', quantity: 1 }]), ['broken_reference']);
  assert.deepEqual(cook([], []), ['missing_required_field'], 'nothing at all is still refused');
  assert.equal(JSON.stringify(backend.rows('Inventory')), before);
});

test('the request of before version 25, without `produced`, works as always', () => {
  const backend = loadBackend({ tabs: withHummus() });
  const response = backend.post('consumeInventory', { recipeId: 'make_hummus', consumptions: [{ itemId: 'egg', quantity: 2, unit: 'unit' }] });
  assert.equal(response.ok, true);
  assert.deepEqual(response.data.inventory.map(entry => [entry.itemId, entry.quantity]), [['egg', 20]]);
  assert.equal(stockOf(backend, 'hummus')[0].quantity, 100);
});

test('a food that changes its id takes the recipes that leave it along, with saveItem and with updateItem', () => {
  const tabs = withHummus();
  edit(tabs.Recipes, { id: 'make_hummus' }, { yieldItemId: 'hummus', yieldQuantity: 250 });
  const backend = loadBackend({ tabs });
  assert.equal(backend.post('saveItem', { originalId: 'hummus', item: { id: 'chickpea_hummus' } }).ok, true);
  assert.equal(recipe(backend, 'make_hummus').yieldItemId, 'chickpea_hummus');
  assert.equal(stockOf(backend, 'chickpea_hummus')[0].quantity, 100);
  const legacy = backend.post('updateItem', { originalId: 'chickpea_hummus', id: 'hummus_casero', name: 'Hummus', kind: 'prep', cat: 'cooked', unit: 'g', track: 'measure', container: 'plastic flask', content: 250, low: 0, active: true });
  assert.equal(legacy.ok, true, JSON.stringify(legacy.errors));
  assert.equal(recipe(backend, 'make_hummus').yieldItemId, 'hummus_casero');
  assert.equal(bootstrapRecipe(backend, 'make_hummus').yieldItemId, 'hummus_casero');
});
