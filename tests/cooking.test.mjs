import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildConsumptionOverrides, buildCookReviewModel, buildInitialAlternativeSelectionState, buildInitialOptionalSelectionState,
  buildInitialQuantityState, consumptionsToSend, runningOutAfterCooking, validateCookReview,
} from '../src/domain/cooking.ts';
import { kitchen, loadBackend, table } from './backend/harness.mjs';

const item = (id, overrides = {}) => ({
  id, name: id, kind: 'ingredient', cat: 'other', unit: 'unit', img: '', market: [], storage: '',
  diet: [], taste: [], base: false, low: 1, notes: '', active: true, ...overrides,
});
const row = (itemId, quantity) => ({ itemId, quantity, dueDate: '', notes: '', updatedAt: '', active: true });

// What the app reads, from the same kitchen the backend tests use.
const appData = tabs => loadBackend({ tabs }).get('getBootstrap').data;
const setStock = (tabs, itemId, quantity) => { tabs.Inventory.find(cells => cells[0] === itemId)[1] = quantity; };
const list = sent => sent.map(entry => [entry.itemId, entry.quantity]);

// The cook panel on a recipe: its defaults, then what the person changes.
function panel(data, recipeId, { quantities = {}, optionals = {}, alternatives = {} } = {}) {
  const reviewModel = buildCookReviewModel(recipeId, data.recipes.find(recipe => recipe.id === recipeId) ?? null, data);
  const selection = {
    reviewModel,
    quantityByItemId: { ...buildInitialQuantityState(reviewModel), ...quantities },
    optionalSelectionByItemId: { ...buildInitialOptionalSelectionState(reviewModel), ...optionals },
    alternativeSelectionByGroupId: { ...buildInitialAlternativeSelectionState(reviewModel), ...alternatives },
  };
  const overrides = buildConsumptionOverrides(selection);
  return { model: reviewModel, errors: validateCookReview({ ...selection, isCookable: true }), overrides, sent: consumptionsToSend(overrides) };
}

// Like the real toast: bread, and a spread to choose that is always a base food.
function withToast(tabs) {
  tabs.Items.push(...table('Items', [{ id: 'bread', name: 'Pan lactal', kind: 'ingredient', cat: 'carbohydrates', unit: 'unit', base: false, low: 2, active: true }]).slice(1));
  tabs.Inventory.push(...table('Inventory', [{ itemId: 'bread', quantity: 12, active: true }]).slice(1));
  tabs.Recipes.push(...table('Recipes', [{ id: 'toast', name: 'Tostadas', active: true }]).slice(1));
  tabs.RecipeItems.push(['toast', 'bread', 2, 'unit', 'required', '', '', '']);
  tabs.RecipeItems.push(['toast', 'butter', 4, 'g', 'required', 'spread', 'one_of', '']);
  tabs.RecipeItems.push(['toast', 'soy_sauce', 0.1, 'unit', 'required', 'spread', 'one_of', '']);
  return tabs;
}

test('the panel sends what the recipe takes; tools, supplies and base foods stay out', () => {
  const data = appData(kitchen());
  const creamy = panel(data, 'creamy_pasta');
  assert.deepEqual(creamy.errors, []);
  assert.deepEqual(list(creamy.sent), [['pasta', 0.3], ['cream', 0.75], ['red_onion', 1]], 'the only onion in stock is chosen');
  assert.deepEqual(creamy.model.noDeductItems.map(entry => entry.item.id), ['pan']);
  assert.deepEqual(list(panel(data, 'butter_pasta').sent), [['pasta', 0.3]], 'butter is a base food');
});

test('what the person changes is what is sent, and the checks stop what cannot be taken', () => {
  const tabs = kitchen();
  setStock(tabs, 'onion', 3); // both onions in stock: the group needs a choice
  const data = appData(tabs);
  const undecided = panel(data, 'creamy_pasta');
  assert.deepEqual(undecided.errors, ['Elegí una opción para cebollas.']);
  const chosen = panel(data, 'creamy_pasta', { alternatives: { cebollas: 'onion' }, quantities: { pasta: '0,5' } });
  assert.deepEqual(chosen.errors, []);
  assert.deepEqual(list(chosen.sent), [['pasta', 0.5], ['cream', 0.75], ['onion', 1]]);
  assert.deepEqual(panel(data, 'creamy_pasta', { alternatives: { cebollas: 'onion' }, quantities: { pasta: '0' } }).errors, ['Fideos: la cantidad debe ser mayor a 0.']);
  assert.deepEqual(panel(data, 'creamy_pasta', { alternatives: { cebollas: 'onion' }, quantities: { cream: '2' } }).errors, ['Crema de leche: no hay cantidad suficiente.']);
});

test('an optional row goes only while it is chosen', () => {
  const tabs = kitchen();
  tabs.RecipeItems.push(['butter_pasta', 'cream', 0.25, 'unit', 'optional', '', '', '']);
  const data = appData(tabs);
  assert.deepEqual(list(panel(data, 'butter_pasta').sent), [['pasta', 0.3], ['cream', 0.25]], 'chosen by default when there is enough');
  const leftOut = panel(data, 'butter_pasta', { optionals: { cream: false } });
  assert.deepEqual(leftOut.overrides.at(-1), { itemId: 'cream', quantity: 0, unit: 'unit' });
  assert.deepEqual(list(leftOut.sent), [['pasta', 0.3]]);
});

test('a group of base foods asks for nothing and takes nothing (the toast case)', () => {
  const toast = panel(appData(withToast(kitchen())), 'toast');
  assert.deepEqual(toast.model.alternativeGroups, []);
  assert.deepEqual(toast.errors, []);
  assert.deepEqual(list(toast.sent), [['bread', 2]]);
});

// Until cookRecipe leaves the backend: the list the panel sends, applied by consumeInventory, leaves the stock the
// way cookRecipe left it with the same choices. The toast is the one difference: cookRecipe refused it.
test('consumeInventory with the panel list leaves the stock that cookRecipe left', () => {
  const after = (tabs, action, payload) => {
    const backend = loadBackend({ tabs });
    const response = backend.post(action, payload);
    return { ok: response.ok, codes: response.errors.map(issue => issue.code), stock: Object.fromEntries(backend.rows('Inventory').map(cells => [cells.itemId, cells.quantity])) };
  };
  const bothOnions = kitchen();
  setStock(bothOnions, 'onion', 3);
  const withOptional = kitchen();
  withOptional.RecipeItems.push(['butter_pasta', 'cream', 0.25, 'unit', 'optional', '', '', '']);
  const cases = [
    [kitchen(), 'creamy_pasta', {}],
    [bothOnions, 'creamy_pasta', { alternatives: { cebollas: 'onion' }, quantities: { pasta: '0,5' } }],
    [kitchen(), 'butter_pasta', {}],
    [withOptional, 'butter_pasta', {}],
    [withOptional, 'butter_pasta', { optionals: { cream: false } }],
    [kitchen(), 'egg_twice', {}],
  ];
  for (const [tabs, recipeId, changes] of cases) {
    const { overrides, sent } = panel(appData(tabs), recipeId, changes);
    const before = after(tabs, 'cookRecipe', { recipeId, consumptionOverrides: overrides });
    const now = after(tabs, 'consumeInventory', { recipeId, consumptions: sent });
    assert.equal(before.ok, true, `${recipeId}: ${before.codes}`);
    assert.equal(now.ok, true, `${recipeId}: ${now.codes}`);
    assert.deepEqual(now.stock, before.stock, `${recipeId} ${JSON.stringify(changes)}`);
  }

  const toastTabs = withToast(kitchen());
  const { overrides, sent } = panel(appData(toastTabs), 'toast');
  const before = after(toastTabs, 'cookRecipe', { recipeId: 'toast', consumptionOverrides: overrides });
  const now = after(toastTabs, 'consumeInventory', { recipeId: 'toast', consumptions: sent });
  assert.deepEqual(before.codes, ['missing_alternative_selection'], 'cookRecipe asked to choose a spread that is never deducted');
  assert.equal(now.ok, true);
  assert.equal(now.stock.bread, 10);
  assert.equal(now.stock.butter, 250);
});

test('only what is really deducted is sent, rounded', () => {
  const overrides = [
    { itemId: 'pasta', quantity: 0.30000000000000004, unit: 'unit' },
    { itemId: 'garlic', quantity: 0, unit: 'unit' }, // an optional left out
    { itemId: 'cream', quantity: Number.NaN, unit: 'unit' },
    { itemId: 'onion', quantity: 1, unit: 'unit' },
  ];
  assert.deepEqual(consumptionsToSend(overrides), [
    { itemId: 'pasta', quantity: 0.3, unit: 'unit' },
    { itemId: 'onion', quantity: 1, unit: 'unit' },
  ]);
  assert.deepEqual(consumptionsToSend([]), []);
});

test('after cooking, what reached 0 or its minimum is reported; base foods are not', () => {
  const items = [item('pasta'), item('egg', { low: 5 }), item('cream', { low: 0 }), item('butter', { base: true, low: 30 }), item('soup', { kind: 'prep', low: 3 })];
  const warnings = runningOutAfterCooking(items, [row('pasta', 0), row('egg', 5), row('cream', 0.25), row('butter', 10), row('soup', 2), row('ghost', 0)]);
  assert.deepEqual(warnings.map(entry => [entry.itemId, entry.availableQuantity]), [['pasta', 0], ['egg', 5]]);
  assert.deepEqual(Object.keys(warnings[0]).sort(), ['availableQuantity', 'base', 'itemId', 'kind', 'name', 'requiredQuantity', 'requirement', 'unit']);
});
