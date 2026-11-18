import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAvailableRecipes } from '../src/domain/availability.ts';
import { kitchen, loadBackend, table } from './backend/harness.mjs';

// The app computes what can be cooked by itself. It must answer exactly what the backend answers for the same
// data, in every branch: these kitchens are built to walk through all of them.
function compare(tabs) {
  const backend = loadBackend({ tabs });
  const expected = backend.get('getAvailableRecipes').data.availableRecipes;
  const actual = buildAvailableRecipes(backend.get('getBootstrap').data);
  assert.deepEqual(actual, expected);
  return Object.fromEntries(actual.map(entry => [entry.recipe.id, entry]));
}

const setStock = (tabs, itemId, quantity) => { tabs.Inventory.find(row => row[0] === itemId)[1] = quantity; };

test('same answer as the backend for the kitchen as it is', () => {
  const byId = compare(kitchen());
  assert.equal(byId.creamy_pasta.availabilityState, 'available');
  assert.equal(byId.egg_twice.availabilityState, 'available');
});

test('same answer when things run out: groups, tools, base and optional rows', () => {
  const tabs = kitchen();
  setStock(tabs, 'red_onion', 0); // no onion of either kind: a missing group
  setStock(tabs, 'egg', 5); // at its minimum: a low stock warning
  tabs.RecipeItems.push(['creamy_pasta', 'egg', 50, 'unit', 'optional', '', '', '']); // optional and missing
  tabs.RecipeItems.push(['butter_pasta', 'onion', 1, 'unit', 'base', '', '', '']); // base and missing
  tabs.Recipes.push(...table('Recipes', [{ id: 'fried', name: 'Frito', active: true }, { id: 'clean', name: 'Limpiar', active: true }]).slice(1));
  tabs.RecipeItems.push(['fried', 'egg', 1, 'unit', 'required', '', '', '']);
  tabs.RecipeItems.push(['fried', 'pan', '', 'unit', 'required', '', '', '']);
  tabs.RecipeItems.push(['clean', 'tissues', 10, 'unit', 'required', '', '', '']); // a supply short of stock
  setStock(tabs, 'pan', 0); // the tool is gone
  const byId = compare(tabs);
  assert.equal(byId.creamy_pasta.availabilityState, 'blocked', 'the pan it needs is gone too');
  assert.equal(byId.creamy_pasta.missingAlternativeGroups.length, 1);
  assert.ok(byId.creamy_pasta.lowStockWarnings.length > 0);
  assert.equal(byId.butter_pasta.availabilityState, 'missing_base_only');
  assert.equal(byId.fried.availabilityState, 'blocked', 'a missing tool blocks');
  assert.equal(byId.clean.supplyWarnings.length, 1);
});

test('same answer for data problems: inactive recipes and foods, empty recipes, units, empty amounts', () => {
  const tabs = kitchen();
  tabs.Recipes.push(...table('Recipes', [
    { id: 'old', name: 'Vieja', active: false },
    { id: 'empty', name: 'Sin ingredientes', active: true },
    { id: 'soup', name: 'Sopa de lentejas', active: true },
    { id: 'weird', name: 'Unidad rara', active: true },
  ]).slice(1));
  tabs.RecipeItems.push(['old', 'egg', 1, 'unit', 'required', '', '', '']);
  tabs.RecipeItems.push(['soup', 'cooked_lentils', 2, 'unit', 'required', '', '', '']); // a preparation with no stock row
  tabs.RecipeItems.push(['weird', 'butter', 1, 'unit', 'required', '', '', '']); // butter is in grams
  tabs.RecipeItems[8][2] = ''; // egg_twice: an amount left empty counts as one
  tabs.Items.find(row => row[0] === 'cream')[13] = false; // an inactive food in creamy_pasta
  const byId = compare(tabs);
  assert.equal(byId.old.dataErrors[0].code, 'recipe_inactive');
  assert.equal(byId.empty.dataErrors[0].code, 'recipe_without_items');
  assert.equal(byId.weird.dataErrors[0].code, 'unit_mismatch');
  assert.equal(byId.creamy_pasta.dataErrors[0].code, 'broken_reference');
  assert.equal(byId.soup.availabilityState, 'missing_few');
  assert.equal(byId.egg_twice.availabilityState, 'available');
});

test('several missing things at once are «blocked», one missing group is «missing_few»', () => {
  const tabs = kitchen();
  setStock(tabs, 'pasta', 0);
  setStock(tabs, 'cream', 0);
  const byId = compare(tabs);
  assert.equal(byId.creamy_pasta.availabilityState, 'blocked');
  assert.equal(byId.butter_pasta.availabilityState, 'missing_few');
});
