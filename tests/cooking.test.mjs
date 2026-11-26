import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildConsumptionOverrides, buildCookExtra, buildCookReviewModel, buildInitialAlternativeSelectionState, buildInitialOptionalSelectionState,
  buildInitialQuantityState, consumptionsToSend, runningOutAfterCooking, stateItemsToMark, validateCookReview,
} from '../src/domain/cooking.ts';
import { stockStatus } from '../src/domain/measures.ts';
import { kitchen, loadBackend, row as cells, table } from './backend/harness.mjs';

const item = (id, overrides = {}) => ({
  id, name: id, kind: 'ingredient', cat: 'other', unit: 'unit', market: [], storage: '',
  diet: [], low: 1, notes: '', active: true, track: '', container: '', content: null, ...overrides,
});
const row = (itemId, quantity, state = '') => ({ itemId, quantity, dueDate: '', notes: '', updatedAt: '', active: true, state });

// What the app reads, from the same kitchen the backend tests use.
const appData = tabs => loadBackend({ tabs }).get('getBootstrap').data;
const column = (tabs, tab, name) => tabs[tab][0].indexOf(name);
function set(tabs, tab, key, values) {
  const keys = Array.isArray(key) ? key : [key];
  const found = tabs[tab].find(cells => keys.every((value, index) => cells[index] === value));
  for (const [name, value] of Object.entries(values)) found[column(tabs, tab, name)] = value;
}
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

// Butter and soy sauce followed by state, as they are since Sprint 4.
function byState(tabs) {
  set(tabs, 'Items', 'butter', { track: 'state' });
  set(tabs, 'Items', 'soy_sauce', { track: 'state' });
  set(tabs, 'Inventory', 'butter', { state: 'ok' });
  set(tabs, 'Inventory', 'soy_sauce', { state: 'low' });
  return tabs;
}

// Like the real toast: bread, and a spread to choose, both options followed by state.
function withToast(tabs) {
  tabs.Items.push(...table('Items', [{ id: 'bread', name: 'Pan lactal', kind: 'ingredient', cat: 'carbohydrates', unit: 'slice', low: 2, active: true, track: 'count' }]).slice(1));
  tabs.Inventory.push(...table('Inventory', [{ itemId: 'bread', quantity: 12, active: true }]).slice(1));
  tabs.Recipes.push(...table('Recipes', [{ id: 'toast', name: 'Tostadas', active: true }]).slice(1));
  tabs.RecipeItems.push(cells(tabs.RecipeItems, { recipeId: 'toast', itemId: 'bread', quantity: 2, requirement: 'required' }));
  tabs.RecipeItems.push(cells(tabs.RecipeItems, { recipeId: 'toast', itemId: 'butter', requirement: 'required', groupId: 'spread', groupRule: 'one_of' }));
  tabs.RecipeItems.push(cells(tabs.RecipeItems, { recipeId: 'toast', itemId: 'soy_sauce', requirement: 'required', groupId: 'spread', groupRule: 'one_of' }));
  return byState(tabs);
}

test('the panel sends what the recipe takes; tools, supplies and what goes by state stay out', () => {
  const data = appData(byState(kitchen()));
  const creamy = panel(data, 'creamy_pasta');
  assert.deepEqual(creamy.errors, []);
  assert.deepEqual(list(creamy.sent), [['pasta', 0.3], ['cream', 0.75], ['red_onion', 1]], 'the only onion in stock is chosen');
  assert.deepEqual(creamy.model.noDeductItems.map(entry => entry.item.id), ['pan']);
  assert.deepEqual(list(panel(data, 'butter_pasta').sent), [['pasta', 0.3]], 'butter goes by state');
  // Counted, butter in grams leaves the stock like anything else: base is not used any more.
  assert.deepEqual(list(panel(appData(kitchen()), 'butter_pasta').sent), [['pasta', 0.3], ['butter', 10]]);
});

test('a food the recipe repeats is one row with the total: egg 1 + 2 takes 3, not 4 (E8)', () => {
  const eggs = panel(appData(kitchen()), 'egg_twice');
  assert.deepEqual(eggs.model.requiredItems.map(entry => [entry.item.id, entry.quantity]), [['egg', 3]]);
  assert.deepEqual(eggs.errors, []);
  assert.deepEqual(list(eggs.sent), [['egg', 3]]);
  // Changing the amount in the panel changes the one row.
  assert.deepEqual(list(panel(appData(kitchen()), 'egg_twice', { quantities: { egg: '2' } }).sent), [['egg', 2]]);
});

test('what the person changes is what is sent, and the checks stop what cannot be taken', () => {
  const tabs = kitchen();
  set(tabs, 'Inventory', 'onion', { quantity: 3 }); // both onions in stock: the group needs a choice
  const data = appData(tabs);
  const undecided = panel(data, 'creamy_pasta');
  assert.deepEqual(undecided.errors, ['Elegí una opción: Cebolla o Cebolla morada.']);
  const chosen = panel(data, 'creamy_pasta', { alternatives: { cebollas: ['onion'] }, quantities: { pasta: '0,5' } });
  assert.deepEqual(chosen.errors, []);
  assert.deepEqual(list(chosen.sent), [['pasta', 0.5], ['cream', 0.75], ['onion', 1]]);
  assert.deepEqual(panel(data, 'creamy_pasta', { alternatives: { cebollas: ['onion'] }, quantities: { pasta: '0' } }).errors, ['Fideos: la cantidad debe ser mayor a 0.']);
  assert.deepEqual(panel(data, 'creamy_pasta', { alternatives: { cebollas: ['onion'] }, quantities: { cream: '2' } }).errors, ['Crema de leche: no hay cantidad suficiente.']);
});

test('an optional row goes only while it is chosen', () => {
  const tabs = kitchen();
  tabs.RecipeItems.push(cells(tabs.RecipeItems, { recipeId: 'butter_pasta', itemId: 'cream', quantity: 0.25, requirement: 'optional' }));
  const data = appData(byState(tabs));
  assert.deepEqual(list(panel(data, 'butter_pasta').sent), [['pasta', 0.3], ['cream', 0.25]], 'chosen by default when there is enough');
  const leftOut = panel(data, 'butter_pasta', { optionals: { cream: false } });
  assert.deepEqual(leftOut.overrides.at(-1), { itemId: 'cream', quantity: 0, unit: 'unit' });
  assert.deepEqual(list(leftOut.sent), [['pasta', 0.3]]);
});

test('a group of things that go by state asks for nothing and takes nothing (the toast case)', () => {
  const toast = panel(appData(withToast(kitchen())), 'toast');
  assert.deepEqual(toast.model.alternativeGroups, []);
  assert.deepEqual(toast.errors, []);
  assert.deepEqual(list(toast.sent), [['bread', 2]]);
});

test('after cooking, what goes by state and is still there is offered once each, for a tap', () => {
  const tabs = withToast(kitchen());
  tabs.RecipeItems.push(cells(tabs.RecipeItems, { recipeId: 'toast', itemId: 'pan', requirement: 'required' }));
  const { model } = panel(appData(tabs), 'toast');
  assert.deepEqual(stateItemsToMark(model).map(entry => entry.item.id), ['butter', 'soy_sauce'], 'not the tool, not the bread');
  set(tabs, 'Inventory', 'soy_sauce', { state: 'out' });
  assert.deepEqual(stateItemsToMark(panel(appData(tabs), 'toast').model).map(entry => entry.item.id), ['butter'], 'what is already gone is not offered');
});

// Sprint 11: «Agregar algo más», a food the recipe does not take, for this time only (Ángela, 19/11 and 25/11).
test('something else that went in is deducted with the rest; what goes by state is marked after cooking', () => {
  const tabs = byState(kitchen());
  const data = appData(tabs);
  const reviewModel = buildCookReviewModel('butter_pasta', data.recipes.find(recipe => recipe.id === 'butter_pasta'), data);
  const food = id => data.items.find(candidate => candidate.id === id);
  const egg = buildCookExtra(food('egg'), data.inventory, 2);
  const soy = buildCookExtra(food('soy_sauce'), data.inventory, null);
  const selection = {
    reviewModel, quantityByItemId: { ...buildInitialQuantityState(reviewModel), egg: '2' }, optionalSelectionByItemId: {}, alternativeSelectionByGroupId: {}, extras: [egg, soy],
  };
  assert.deepEqual(validateCookReview({ ...selection, isCookable: true }), []);
  const sent = consumptionsToSend(buildConsumptionOverrides(selection));
  assert.deepEqual(list(sent), [['pasta', 0.3], ['egg', 2]], 'the soy sauce goes by state: not sent');
  assert.deepEqual(stateItemsToMark(reviewModel, [egg, soy]).map(entry => entry.item.id), ['butter', 'soy_sauce']);
  // What was added is offered after cooking even if it said «no hay»: it was just used.
  const gone = buildCookExtra({ ...food('soy_sauce') }, data.inventory.map(row => (row.itemId === 'soy_sauce' ? { ...row, state: 'out' } : row)), null);
  assert.deepEqual(stateItemsToMark(reviewModel, [gone]).map(entry => entry.item.id), ['butter', 'soy_sauce']);
  // More than there is stops it, as with the recipe's own rows; an empty amount too.
  assert.deepEqual(validateCookReview({ ...selection, quantityByItemId: { ...selection.quantityByItemId, egg: '30' }, isCookable: true }), ['Huevo: no hay cantidad suficiente.']);
  assert.deepEqual(validateCookReview({ ...selection, quantityByItemId: { ...selection.quantityByItemId, egg: '' }, isCookable: true }), ['Huevo: la cantidad debe ser mayor a 0.']);
  // The backend takes it as it is: one request, the recipe's food and the extra.
  const backend = loadBackend({ tabs });
  const response = backend.post('consumeInventory', { recipeId: 'butter_pasta', consumptions: sent });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  const stock = Object.fromEntries(backend.rows('Inventory').map(cells => [cells.itemId, cells.quantity]));
  assert.deepEqual({ pasta: stock.pasta, egg: stock.egg }, { pasta: 2.1, egg: 20 });
});

// What the panel sends, applied by the backend: the stock it leaves.
test('consumeInventory takes from the stock exactly what the panel sends', () => {
  const stockAfter = (tabs, recipeId, changes = {}) => {
    const { sent } = panel(appData(tabs), recipeId, changes);
    const backend = loadBackend({ tabs });
    const response = backend.post('consumeInventory', { recipeId, consumptions: sent });
    assert.equal(response.ok, true, `${recipeId}: ${JSON.stringify(response.errors)}`);
    return Object.fromEntries(backend.rows('Inventory').map(cells => [cells.itemId, cells.quantity]));
  };
  const pick = (stock, ids) => Object.fromEntries(ids.map(id => [id, stock[id]]));
  const bothOnions = kitchen();
  set(bothOnions, 'Inventory', 'onion', { quantity: 3 });
  const withOptional = () => {
    const tabs = byState(kitchen());
    tabs.RecipeItems.push(cells(tabs.RecipeItems, { recipeId: 'butter_pasta', itemId: 'cream', quantity: 0.25, requirement: 'optional' }));
    return tabs;
  };
  const onions = ['pasta', 'cream', 'onion', 'red_onion'];
  assert.deepEqual(pick(stockAfter(kitchen(), 'creamy_pasta'), onions), { pasta: 2.1, cream: 0.25, onion: 0, red_onion: 1 });
  assert.deepEqual(pick(stockAfter(bothOnions, 'creamy_pasta', { alternatives: { cebollas: ['onion'] }, quantities: { pasta: '0,5' } }), onions), { pasta: 1.9, cream: 0.25, onion: 2, red_onion: 2 });
  assert.deepEqual(pick(stockAfter(byState(kitchen()), 'butter_pasta'), ['pasta', 'butter']), { pasta: 2.1, butter: 250 });
  assert.deepEqual(pick(stockAfter(withOptional(), 'butter_pasta'), ['pasta', 'cream']), { pasta: 2.1, cream: 0.75 });
  assert.deepEqual(pick(stockAfter(withOptional(), 'butter_pasta', { optionals: { cream: false } }), ['pasta', 'cream']), { pasta: 2.1, cream: 1 });
  assert.deepEqual(pick(stockAfter(withToast(kitchen()), 'toast'), ['bread', 'butter', 'soy_sauce']), { bread: 10, butter: 250, soy_sauce: 1 });
});

// The rounding trap of keeping jars in thirds: stored in portions, a full jar of N cooks exactly N times.
test('a full jar of N portions cooks exactly N times, ends at 0 and reads «se terminó»', () => {
  for (const portions of [3, 4, 15, 20]) {
    const tabs = kitchen();
    tabs.Items.push(...table('Items', [{ id: 'cereal', name: 'Cereales', kind: 'ingredient', cat: 'carbohydrates', unit: 'portion', low: 0, active: true, track: 'measure', container: 'big glass flask', content: portions }]).slice(1));
    tabs.Inventory.push(...table('Inventory', [{ itemId: 'cereal', quantity: portions, active: true }]).slice(1));
    tabs.Recipes.push(...table('Recipes', [{ id: 'bowl', name: 'Bowl', active: true }]).slice(1));
    tabs.RecipeItems.push(cells(tabs.RecipeItems, { recipeId: 'bowl', itemId: 'cereal', quantity: 1, requirement: 'required' }));
    const backend = loadBackend({ tabs });
    for (let cooked = 1; cooked <= portions; cooked++) {
      const data = backend.get('getBootstrap').data;
      const { sent, errors } = panel(data, 'bowl');
      assert.deepEqual(errors, [], `${portions}: cooking number ${cooked}`);
      assert.equal(backend.post('consumeInventory', { recipeId: 'bowl', consumptions: sent }).ok, true, `${portions}: cooking number ${cooked}`);
    }
    const data = backend.get('getBootstrap').data;
    const left = data.inventory.find(entry => entry.itemId === 'cereal');
    assert.equal(left.quantity, 0, `${portions} portions`);
    assert.equal(stockStatus(data.items.find(entry => entry.id === 'cereal'), left), 'out');
  }
});

test('grams are deducted exactly too: ten times 17,5 g empty a bag of 175 g', () => {
  const tabs = kitchen();
  set(tabs, 'Items', 'pasta', { track: 'measure', unit: 'g', container: 'bag', content: 175 });
  set(tabs, 'Inventory', 'pasta', { quantity: 175 });
  set(tabs, 'RecipeItems', ['butter_pasta', 'pasta'], { quantity: 17.5 });
  const backend = loadBackend({ tabs: byState(tabs) });
  for (let cooked = 1; cooked <= 10; cooked++) {
    const { sent } = panel(backend.get('getBootstrap').data, 'butter_pasta');
    assert.equal(backend.post('consumeInventory', { recipeId: 'butter_pasta', consumptions: sent }).ok, true, `cooking number ${cooked}`);
  }
  assert.equal(backend.rows('Inventory').find(entry => entry.itemId === 'pasta').quantity, 0);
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

test('after cooking, what reached 0 or its minimum is reported with its status', () => {
  const items = [item('pasta'), item('egg', { low: 5 }), item('cream', { low: 0 }), item('soup', { kind: 'prep', low: 3 }), item('rice', { unit: 'portion', track: 'measure', content: 4, low: 2 })];
  const warnings = runningOutAfterCooking(items, [row('pasta', 0), row('egg', 5), row('cream', 0.25), row('soup', 2), row('rice', 1.5), row('ghost', 0)]);
  assert.deepEqual(warnings.map(entry => [entry.itemId, entry.status]), [['pasta', 'out'], ['egg', 'low'], ['rice', 'low']]);
  assert.deepEqual(Object.keys(warnings[0]).sort(), ['availableQuantity', 'greengrocer', 'itemId', 'kind', 'name', 'requiredQuantity', 'requirement', 'status', 'unit']);
});
