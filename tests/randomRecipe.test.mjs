import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookedFor, mealWords, pickRecipe, RANDOM_OFF, randomCandidates } from '../src/domain/randomRecipe.ts';

// Sprint 9: the recipe at random (Ángela, 25/11).

const entry = (id, availabilityState, meal, active = true) => ({
  recipe: { id, name: id, description: '', servings: 1, time: null, difficulty: null, meal, occasion: [], flavor: [], instructions: '', notes: '', active },
  availabilityState,
});
const RECIPES = [
  entry('toast', 'available', ['breakfast', 'aftersnack']),
  entry('mate', 'missing_optional_only', ['breakfast', 'snack']),
  entry('avocado_toast', 'greengrocer', ['breakfast']),
  entry('hummus', 'missing_few', ['breakfast']),
  entry('pasta', 'available', ['lunch', 'dinner']),
  entry('pizza', 'available', ['dinner']),
  entry('eggplant_rice', 'greengrocer', ['lunch']),
  entry('old_toast', 'available', ['breakfast'], false),
];
const ids = list => list.map(item => item.recipe.id);

test('it chooses among the ready recipes of the meal of the hour', () => {
  assert.deepEqual(ids(randomCandidates(RECIPES, 'breakfast', RANDOM_OFF)), ['toast', 'mate']);
  assert.deepEqual(ids(randomCandidates(RECIPES, 'dinner', RANDOM_OFF)), ['pasta', 'pizza']);
  assert.deepEqual(ids(randomCandidates(RECIPES, 'aftersnack', RANDOM_OFF)), ['toast']);
});

test('the checks of Ajustes add the greengrocer ones, or lunch and dinner at any hour', () => {
  assert.deepEqual(ids(randomCandidates(RECIPES, 'breakfast', { ...RANDOM_OFF, withGreengrocer: true })), ['toast', 'mate', 'avocado_toast']);
  assert.deepEqual(ids(randomCandidates(RECIPES, 'breakfast', { ...RANDOM_OFF, lunchOrDinner: true })), ['pasta', 'pizza']);
  assert.deepEqual(ids(randomCandidates(RECIPES, 'breakfast', { ...RANDOM_OFF, withGreengrocer: true, lunchOrDinner: true })), ['pasta', 'pizza', 'eggplant_rice']);
});

test('pressing again shows every candidate once before repeating, and never the one on screen while there is another', () => {
  const candidates = ['a', 'b', 'c'];
  let seen = [];
  let current = null;
  const shown = [];
  for (let press = 0; press < 3; press += 1) {
    ({ id: current, seen } = pickRecipe(candidates, seen, current, Math.random));
    shown.push(current);
  }
  assert.deepEqual([...shown].sort(), ['a', 'b', 'c']);
  for (let press = 0; press < 20; press += 1) {
    const before = current;
    ({ id: current, seen } = pickRecipe(candidates, seen, current, Math.random));
    assert.notEqual(current, before);
  }
});

test('with one candidate it is that one, and with none there is nothing', () => {
  assert.equal(pickRecipe(['a'], [], 'a', () => 0.5).id, 'a');
  assert.equal(pickRecipe([], ['a'], null, () => 0.5).id, null);
  // A random source at its very top still picks inside the list.
  assert.equal(pickRecipe(['a', 'b'], [], null, () => 0.9999999).id, 'b');
});

test('what the notice says it looked for', () => {
  assert.equal(mealWords('aftersnack', RANDOM_OFF), 'la merienda');
  assert.equal(mealWords('aftersnack', { ...RANDOM_OFF, lunchOrDinner: true }), 'el almuerzo o la cena');
});

test('«Rápidas» leaves only what takes 20 minutes or less; a recipe without its minutes stays out', () => {
  const timed = (id, time) => { const base = entry(id, 'available', ['dinner']); return { ...base, recipe: { ...base.recipe, time } }; };
  const recipes = [timed('soup', 45), timed('toast', 5), timed('pasta', 20), timed('unknown', null)];
  assert.deepEqual(ids(randomCandidates(recipes, 'dinner', RANDOM_OFF)), ['soup', 'toast', 'pasta', 'unknown']);
  assert.deepEqual(ids(randomCandidates(recipes, 'dinner', { ...RANDOM_OFF, quick: true })), ['toast', 'pasta']);
  assert.equal(lookedFor('dinner', { ...RANDOM_OFF, quick: true }), 'en 20 minutos o menos para la cena');
  assert.equal(lookedFor('breakfast', RANDOM_OFF), 'para el desayuno');
});
