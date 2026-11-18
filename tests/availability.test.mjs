import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildAvailableRecipes } from '../src/domain/availability.ts';
import { AVAILABILITY_KITCHENS } from './backend/availabilityKitchens.mjs';
import { loadBackend } from './backend/harness.mjs';

// The app computes what can be cooked by itself. fixtures/availability.json is what the backend answered for these
// kitchens before the rule moved here (version 14): the app answered exactly the same in every branch. A change to
// the rule shows up as a difference against it, to review and record on purpose.
const RECORDED = JSON.parse(readFileSync(new URL('./fixtures/availability.json', import.meta.url), 'utf8'));

function compare(name) {
  const actual = buildAvailableRecipes(loadBackend({ tabs: AVAILABILITY_KITCHENS[name]() }).get('getBootstrap').data);
  assert.deepEqual(actual, RECORDED[name]);
  return Object.fromEntries(actual.map(entry => [entry.recipe.id, entry]));
}

test('every recorded kitchen has its test', () => {
  assert.deepEqual(Object.keys(RECORDED), Object.keys(AVAILABILITY_KITCHENS));
});

test('the kitchen as it is', () => {
  const byId = compare('asIs');
  assert.equal(byId.creamy_pasta.availabilityState, 'available', 'red onion covers the onion group');
  assert.deepEqual(byId.creamy_pasta.alternativeGroups[0].availableOptions.map(option => option.itemId), ['red_onion']);
  assert.equal(byId.egg_twice.availabilityState, 'available');
  assert.deepEqual(Object.keys(byId.butter_pasta).sort(), [
    'alternativeGroups', 'availabilityState', 'dataErrors', 'lowStockWarnings', 'missingAlternativeGroups', 'missingBaseItems',
    'missingOptionalItems', 'missingRequiredItems', 'missingTools', 'recipe', 'supplyWarnings',
  ]);
});

test('when things run out: groups, tools, base and optional rows', () => {
  const byId = compare('runningOut');
  assert.equal(byId.creamy_pasta.availabilityState, 'blocked', 'the pan it needs is gone too');
  assert.equal(byId.creamy_pasta.missingAlternativeGroups.length, 1);
  assert.ok(byId.creamy_pasta.lowStockWarnings.length > 0);
  assert.equal(byId.butter_pasta.availabilityState, 'missing_base_only');
  assert.equal(byId.fried.availabilityState, 'blocked', 'a missing tool blocks');
  assert.equal(byId.clean.supplyWarnings.length, 1);
});

test('data problems: inactive recipes and foods, empty recipes, units, empty amounts', () => {
  const byId = compare('dataProblems');
  assert.equal(byId.old.dataErrors[0].code, 'recipe_inactive');
  assert.equal(byId.empty.dataErrors[0].code, 'recipe_without_items');
  assert.equal(byId.weird.dataErrors[0].code, 'unit_mismatch');
  assert.equal(byId.creamy_pasta.dataErrors[0].code, 'broken_reference');
  assert.equal(byId.soup.availabilityState, 'missing_few');
  assert.equal(byId.egg_twice.availabilityState, 'available');
});

test('several missing things at once are «blocked», one missing group is «missing_few»', () => {
  const byId = compare('severalMissing');
  assert.equal(byId.creamy_pasta.availabilityState, 'blocked');
  assert.equal(byId.butter_pasta.availabilityState, 'missing_few');
});
