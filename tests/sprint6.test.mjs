import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { applyAudit, planAudit } from '../scripts/migrations/audit.mjs';
import { buildAvailableRecipes } from '../src/domain/availability.ts';
import { buildConsumptionOverrides, buildCookReviewModel, buildInitialAlternativeSelectionState, buildInitialOptionalSelectionState, buildInitialQuantityState, consumptionsToSend } from '../src/domain/cooking.ts';
import { dietLabel, recipeDiet } from '../src/domain/diet.ts';
import { kitchen, loadBackend, row } from './backend/harness.mjs';

// Sprint 6 in the app: cooking for N portions, and the diet of a recipe worked out from its foods.

const appData = tabs => loadBackend({ tabs }).get('getBootstrap').data;
const realKitchen = () => {
  const before = JSON.parse(readFileSync(new URL('./fixtures/kitchen-before-audit.json', import.meta.url), 'utf8')).tabs;
  const backend = loadBackend({ tabs: applyAudit(before, planAudit(before)) });
  backend.get('migrateSchema');
  return backend.get('getBootstrap').data;
};

test('for N portions every amount is multiplied, and whether there is enough is worked out with them', () => {
  const data = appData(kitchen());
  const recipe = data.recipes.find(entry => entry.id === 'egg_twice'); // one portion: 1 + 2 eggs
  const stateFor = factor => buildAvailableRecipes({ ...data, recipes: [recipe] }, () => factor)[0];
  assert.equal(stateFor(1).availabilityState, 'available');
  assert.deepEqual(stateFor(7).missingRequiredItems, [], '21 eggs of the 22');
  const eight = stateFor(8);
  assert.equal(eight.availabilityState, 'missing_few');
  assert.deepEqual(eight.missingRequiredItems.map(item => [item.itemId, item.requiredQuantity]), [['egg', 24]]);

  // The cook panel starts from the multiplied amounts and sends them.
  const model = buildCookReviewModel('egg_twice', recipe, data, 2);
  assert.deepEqual(model.requiredItems.map(entry => [entry.item.id, entry.quantity]), [['egg', 6]]);
  const sent = consumptionsToSend(buildConsumptionOverrides({
    reviewModel: model,
    quantityByItemId: buildInitialQuantityState(model),
    optionalSelectionByItemId: buildInitialOptionalSelectionState(model),
    alternativeSelectionByGroupId: buildInitialAlternativeSelectionState(model),
  }));
  assert.deepEqual(sent.map(entry => [entry.itemId, entry.quantity]), [['egg', 6]]);
});

test('half a portion halves the amounts, rounded the same way as everything that is deducted', () => {
  const data = appData(kitchen());
  const model = buildCookReviewModel('creamy_pasta', data.recipes.find(entry => entry.id === 'creamy_pasta'), data, 1 / 3);
  assert.deepEqual(model.requiredItems.map(entry => [entry.item.id, entry.quantity]), [['pasta', 0.1], ['cream', 0.25]]);
});

test('a recipe is as strict as the foods it needs; optional foods say what to leave out', () => {
  const data = realKitchen();
  const itemById = new Map(data.items.map(item => [item.id, item]));
  const label = recipeId => dietLabel(recipeDiet(recipeId, data.recipeItems, itemById));
  assert.equal(label('butter_pasta'), 'Vegetariana', 'butter and cheese');
  assert.equal(label('avocado_toast'), 'Vegetariana', 'the egg');
  assert.equal(label('rice_with_eggplant'), 'Vegana sin mayonesa', 'everything it needs is vegan; the mayo is optional');
  assert.equal(label('popcorn'), 'Vegana');
});

test('a «one of» group counts its friendliest option, a food without a diet leaves the recipe unknown', () => {
  const tabs = kitchen();
  tabs.RecipeItems.push(row(tabs.RecipeItems, { recipeId: 'egg_twice', itemId: 'butter', quantity: 5, requirement: 'optional' }));
  const data = appData(tabs);
  const items = data.items.map(item => ({ ...item, diet: { egg: ['vegetarian'], pasta: ['vegan'], cream: ['vegetarian'], onion: ['vegan'], red_onion: ['vegan'], butter: ['vegetarian'] }[item.id] ?? item.diet }));
  const itemById = new Map(items.map(item => [item.id, item]));
  // creamy_pasta: pasta (vegan), cream (vegetarian), one of two vegan onions, and a pan, which is not eaten.
  assert.deepEqual(recipeDiet('creamy_pasta', data.recipeItems, itemById), { diet: 'vegetarian', without: [] });
  // egg_twice takes an egg, and butter as an optional: both vegetarian, nothing to leave out.
  assert.equal(dietLabel(recipeDiet('egg_twice', data.recipeItems, itemById)), 'Vegetariana');
  // A food with no diet: nothing is claimed.
  itemById.set('pasta', { ...itemById.get('pasta'), diet: [] });
  assert.deepEqual(recipeDiet('butter_pasta', data.recipeItems, itemById), { diet: null, without: [] });
  assert.equal(dietLabel({ diet: 'omnivorous', without: [] }), '', 'omnivorous is not shown');
});
