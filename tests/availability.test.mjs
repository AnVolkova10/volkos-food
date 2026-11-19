import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { applyChanges, planMeasures, rowsOf } from '../scripts/migrations/measures.mjs';
import { buildAvailableRecipes } from '../src/domain/availability.ts';
import { kitchen, loadBackend, table } from './backend/harness.mjs';

// What can be cooked (docs/MEDIDAS.md, E16): «Para hoy», «A la verdulería», «Falta poco», «No disponible». The
// expected states are written by hand from the agreed rule, in the test kitchen and in the real one after Sprint 4.

const recipesOf = tabs => Object.fromEntries(buildAvailableRecipes(loadBackend({ tabs }).get('getBootstrap').data).map(entry => [entry.recipe.id, entry]));
const stateOf = (tabs, recipeId) => recipesOf(tabs)[recipeId].availabilityState;
const column = (tabs, tab, name) => tabs[tab][0].indexOf(name);
// Changes cells of the row whose first column (or first two, for RecipeItems) match.
function set(tabs, tab, key, values) {
  const keys = Array.isArray(key) ? key : [key];
  const row = tabs[tab].find(cells => keys.every((value, index) => cells[index] === value));
  if (!row) throw new Error(`${tab} has no ${keys.join('/')}`);
  for (const [name, value] of Object.entries(values)) row[column(tabs, tab, name)] = value;
}
const ids = entries => entries.map(entry => entry.itemId);

test('the test kitchen as it is: everything there is «Para hoy»', () => {
  const byId = recipesOf(kitchen());
  assert.deepEqual(Object.fromEntries(Object.entries(byId).map(([id, entry]) => [id, entry.availabilityState])), { creamy_pasta: 'available', butter_pasta: 'available', egg_twice: 'available' });
  assert.deepEqual(byId.creamy_pasta.alternativeGroups[0].availableOptions.map(option => option.itemId), ['red_onion'], 'red onion covers the onion group');
  assert.deepEqual(Object.keys(byId.butter_pasta).sort(), [
    'alternativeGroups', 'availabilityState', 'dataErrors', 'lowStockWarnings', 'missingAlternativeGroups',
    'missingOptionalItems', 'missingRequiredItems', 'missingTools', 'recipe', 'supplyWarnings',
  ]);
});

test('what goes by state: «queda poco» is there, «no hay» is missing, and it never carries an amount', () => {
  const tabs = kitchen();
  set(tabs, 'Items', 'butter', { track: 'state', unit: 'unit' }); // the recipe still says 10 g: ignored
  set(tabs, 'Inventory', 'butter', { state: 'low' });
  const low = recipesOf(tabs).butter_pasta;
  assert.equal(low.availabilityState, 'available');
  assert.deepEqual(low.lowStockWarnings.map(entry => [entry.itemId, entry.status, entry.requiredQuantity]), [['butter', 'low', null]]);

  set(tabs, 'Inventory', 'butter', { state: 'out' });
  const out = recipesOf(tabs).butter_pasta;
  assert.equal(out.availabilityState, 'missing_few');
  assert.deepEqual(ids(out.missingRequiredItems), ['butter']);

  tabs.Inventory = tabs.Inventory.filter(cells => cells[0] !== 'butter');
  assert.equal(stateOf(tabs, 'butter_pasta'), 'missing_few', 'no row at all is «no hay»');
});

test('what is measured compares in its measure: 150 g against 1200 g, with no container in between', () => {
  const tabs = kitchen();
  set(tabs, 'Items', 'pasta', { track: 'measure', unit: 'g', container: 'package', content: 500 });
  set(tabs, 'Inventory', 'pasta', { quantity: 1200 });
  set(tabs, 'RecipeItems', ['creamy_pasta', 'pasta'], { quantity: 150, unit: 'g' });
  set(tabs, 'RecipeItems', ['butter_pasta', 'pasta'], { quantity: 150, unit: 'g' });
  assert.equal(stateOf(tabs, 'butter_pasta'), 'available');
  set(tabs, 'Inventory', 'pasta', { quantity: 150 });
  assert.equal(stateOf(tabs, 'butter_pasta'), 'available', 'exactly enough');
  set(tabs, 'Inventory', 'pasta', { quantity: 100 });
  assert.equal(stateOf(tabs, 'butter_pasta'), 'missing_few');

  set(tabs, 'RecipeItems', ['butter_pasta', 'pasta'], { quantity: 0.3, unit: 'unit' });
  const wrong = recipesOf(tabs).butter_pasta;
  assert.equal(wrong.availabilityState, 'unavailable', 'a recipe in packages of something measured in grams');
  assert.equal(wrong.dataErrors[0].code, 'unit_mismatch');
});

test('fruit and vegetables alone send you to the greengrocer\'s; anything else counts as before', () => {
  const tabs = kitchen();
  set(tabs, 'Inventory', 'red_onion', { quantity: 0 }); // no onion of either kind
  const onions = recipesOf(tabs).creamy_pasta;
  assert.equal(onions.availabilityState, 'greengrocer');
  assert.equal(onions.missingAlternativeGroups[0].greengrocer, true);

  set(tabs, 'Inventory', 'cream', { quantity: 0 });
  assert.equal(stateOf(tabs, 'creamy_pasta'), 'missing_few', 'one thing from elsewhere, and the onions');
  set(tabs, 'Inventory', 'pasta', { quantity: 0 });
  assert.equal(stateOf(tabs, 'creamy_pasta'), 'blocked', 'two things from elsewhere');

  // What the greengrocer's sells is what sits in the «Frutas y verduras» tray, whatever its category says.
  const avocado = kitchen();
  avocado.Items.push(...table('Items', [{ id: 'avocado', name: 'Palta', kind: 'ingredient', cat: 'fat', unit: 'unit', low: 0, active: true }]).slice(1));
  avocado.Recipes.push(...table('Recipes', [{ id: 'toast', name: 'Avocado toast', active: true }]).slice(1));
  avocado.RecipeItems.push(['toast', 'avocado', 0.5, 'unit', 'required', '', '', ''], ['toast', 'egg', 1, 'unit', 'required', '', '', '']);
  const toast = recipesOf(avocado).toast;
  assert.equal(toast.availabilityState, 'greengrocer');
  assert.deepEqual(toast.missingRequiredItems.map(entry => [entry.itemId, entry.greengrocer]), [['avocado', true]]);
});

test('E16: one missing thing of any kind is «falta poco», two are «no disponible»; optional never counts', () => {
  const tool = kitchen();
  set(tool, 'Inventory', 'pan', { quantity: 0 });
  assert.equal(stateOf(tool, 'creamy_pasta'), 'missing_few', 'a missing tool alone');
  set(tool, 'Inventory', 'cream', { quantity: 0 });
  assert.equal(stateOf(tool, 'creamy_pasta'), 'blocked');

  const optional = kitchen();
  optional.RecipeItems.push(['creamy_pasta', 'egg', 50, 'unit', 'optional', '', '', '']);
  assert.equal(stateOf(optional, 'creamy_pasta'), 'missing_optional_only');

  // 'base' is an old value: it reads as required.
  const base = kitchen();
  base.RecipeItems.push(['butter_pasta', 'cream', 1, 'unit', 'base', '', '', '']);
  set(base, 'Inventory', 'cream', { quantity: 0 });
  const butter = recipesOf(base).butter_pasta;
  assert.equal(butter.availabilityState, 'missing_few');
  assert.deepEqual(ids(butter.missingRequiredItems), ['cream']);

  // At its minimum is not missing: it only shows as running low (once: the two egg rows are one food).
  const low = kitchen();
  set(low, 'Inventory', 'egg', { quantity: 5 });
  const eggs = recipesOf(low).egg_twice;
  assert.equal(eggs.availabilityState, 'available');
  assert.deepEqual(eggs.lowStockWarnings.map(entry => [entry.itemId, entry.status]), [['egg', 'low']]);
});

test('a food a recipe repeats counts once, with the total: 2 eggs are not enough for 1 + 2 (E8)', () => {
  const tabs = kitchen();
  set(tabs, 'Inventory', 'egg', { quantity: 2 });
  const short = recipesOf(tabs).egg_twice;
  assert.equal(short.availabilityState, 'missing_few');
  assert.deepEqual(short.missingRequiredItems.map(entry => [entry.itemId, entry.requiredQuantity]), [['egg', 3]]);
  set(tabs, 'Inventory', 'egg', { quantity: 3 });
  assert.equal(stateOf(tabs, 'egg_twice'), 'available');
});

test('a supply short of stock warns without blocking', () => {
  const tabs = kitchen();
  tabs.Recipes.push(...table('Recipes', [{ id: 'clean', name: 'Limpiar', active: true }]).slice(1));
  tabs.RecipeItems.push(['clean', 'tissues', 10, 'unit', 'required', '', '', '']);
  const clean = recipesOf(tabs).clean;
  assert.equal(clean.availabilityState, 'available');
  assert.deepEqual(ids(clean.supplyWarnings), ['tissues']);
});

test('data problems: inactive recipes and foods, empty recipes, units; a measure without container size is counted', () => {
  const tabs = kitchen();
  tabs.Recipes.push(...table('Recipes', [
    { id: 'old', name: 'Vieja', active: false },
    { id: 'empty', name: 'Sin ingredientes', active: true },
    { id: 'weird', name: 'Unidad rara', active: true },
  ]).slice(1));
  tabs.RecipeItems.push(['old', 'egg', 1, 'unit', 'required', '', '', '']);
  tabs.RecipeItems.push(['weird', 'butter', 1, 'unit', 'required', '', '', '']); // butter is in grams
  set(tabs, 'Items', 'cream', { active: false });
  set(tabs, 'Items', 'pasta', { track: 'measure', content: '' });
  const byId = recipesOf(tabs);
  assert.equal(byId.old.dataErrors[0].code, 'recipe_inactive');
  assert.equal(byId.empty.dataErrors[0].code, 'recipe_without_items');
  assert.equal(byId.weird.dataErrors[0].code, 'unit_mismatch');
  assert.equal(byId.creamy_pasta.dataErrors[0].code, 'broken_reference');
  assert.equal(byId.butter_pasta.availabilityState, 'available', 'pasta in packages, counted as before');
});

// The kitchen of 19/11 after the patch of Sprint 4, as the app will read it.
function realKitchen() {
  const before = JSON.parse(readFileSync(new URL('./fixtures/kitchen-before-measures.json', import.meta.url), 'utf8')).tabs;
  const after = applyChanges(before, planMeasures(before));
  const objects = tab => rowsOf(after[tab]).map(({ values }) => values);
  return {
    Items: table('Items', [...objects('Items'), { id: 'curry', name: 'Curry', kind: 'ingredient', cat: 'seasoning', unit: 'unit', low: 0, active: true, track: 'state', container: 'spice jar' }]),
    Inventory: table('Inventory', [...objects('Inventory'), { itemId: 'curry', quantity: 0, active: true, state: 'ok' }]),
    ItemPrices: table('ItemPrices', []),
    Recipes: table('Recipes', objects('Recipes')),
    RecipeItems: table('RecipeItems', objects('RecipeItems')),
  };
}

test('the real kitchen after the migration: five recipes for today, two need the greengrocer\'s', () => {
  const tabs = realKitchen();
  const bootstrap = loadBackend({ tabs }).get('getBootstrap');
  assert.deepEqual(bootstrap.errors.filter(issue => issue.severity === 'error'), []);
  const byId = Object.fromEntries(buildAvailableRecipes(bootstrap.data).map(entry => [entry.recipe.id, entry]));
  assert.deepEqual(Object.fromEntries(Object.entries(byId).map(([id, entry]) => [id, entry.availabilityState])), {
    toast: 'missing_optional_only',
    toast_with_eggs: 'available',
    avocado_toast: 'greengrocer',
    creamy_pasta: 'greengrocer',
    butter_pasta: 'available',
    cereal_pudding: 'available',
    pop_corn: 'available',
  });
  assert.deepEqual(ids(byId.avocado_toast.missingRequiredItems), ['avocado']);
  assert.deepEqual(byId.creamy_pasta.missingAlternativeGroups.map(group => ids(group.missingOptions)), [['onion', 'red_onion']]);
});
