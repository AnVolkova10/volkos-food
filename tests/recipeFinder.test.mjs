import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countFilters, mealAt, NO_FILTERS, passesFilters, sortRecipes } from '../src/domain/recipeFinder.ts';

// Sprint 9: the filters and the order of the recipe book, agreed with Ángela on 25/11.

const recipe = (id, overrides = {}) => ({
  id, name: id, description: '', servings: 1, time: null, difficulty: null, meal: [], occasion: [], flavor: [],
  instructions: '', notes: '', active: true, ...overrides,
});
const ids = entries => entries.map(entry => entry.recipe.id);

test('each hour belongs to a meal: breakfast until 12, lunch until 16, merienda until 20, then dinner until 5', () => {
  const meals = Array.from({ length: 24 }, (_, hour) => mealAt(hour));
  assert.deepEqual(meals, [
    'dinner', 'dinner', 'dinner', 'dinner', 'dinner',
    'breakfast', 'breakfast', 'breakfast', 'breakfast', 'breakfast', 'breakfast', 'breakfast',
    'lunch', 'lunch', 'lunch', 'lunch',
    'aftersnack', 'aftersnack', 'aftersnack', 'aftersnack',
    'dinner', 'dinner', 'dinner', 'dinner',
  ]);
});

test('inside a filter the options add up; across filters a recipe has to meet them all', () => {
  const pasta = recipe('pasta', { meal: ['lunch', 'dinner'], occasion: ['everyday'], flavor: ['salty'], time: 25, difficulty: 2 });
  const toast = recipe('toast', { meal: ['breakfast'], occasion: ['everyday'], flavor: ['sweet'], time: 5, difficulty: 1 });
  const pass = (entry, filters) => passesFilters(entry, 'vegetarian', { ...NO_FILTERS, ...filters });
  assert.equal(pass(pasta, {}), true, 'no filters, every recipe');
  assert.equal(pass(pasta, { meal: ['breakfast', 'dinner'] }), true, 'breakfast or dinner');
  assert.equal(pass(toast, { meal: ['lunch', 'dinner'] }), false);
  assert.equal(pass(pasta, { meal: ['dinner'], flavor: ['sweet'] }), false, 'dinner and sweet');
  assert.equal(pass(toast, { occasion: ['everyday'], flavor: ['sweet', 'sour'], difficulty: [1, 2] }), true);
  assert.equal(pass(pasta, { difficulty: [1] }), false);
});

test('time is a top: up to 10 or up to 30 minutes', () => {
  const at = minutes => passesFilters(recipe('r', { time: minutes }), null, { ...NO_FILTERS, maxTime: 10 });
  assert.equal(at(10), true);
  assert.equal(at(7), true);
  assert.equal(at(11), false);
});

test('a recipe without the data a filter asks about does not pass it', () => {
  const blank = recipe('blank');
  for (const filters of [{ meal: ['lunch'] }, { occasion: ['everyday'] }, { flavor: ['salty'] }, { maxTime: 30 }, { difficulty: [2] }, { veg: true }]) {
    assert.equal(passesFilters(blank, null, { ...NO_FILTERS, ...filters }), false, JSON.stringify(filters));
  }
});

test('«Veg» brings the vegetarian and the vegan recipes', () => {
  const veg = diet => passesFilters(recipe('r'), diet, { ...NO_FILTERS, veg: true });
  assert.deepEqual([veg('vegan'), veg('vegetarian'), veg('omnivorous'), veg(null)], [true, true, false, false]);
});

test('the filters count what is chosen', () => {
  assert.equal(countFilters(NO_FILTERS), 0);
  assert.equal(countFilters({ ...NO_FILTERS, meal: ['lunch', 'dinner'], veg: true, maxTime: 30 }), 4);
});

test('«Según la hora» puts the meal of the hour first and keeps the order of the sheet otherwise', () => {
  const entries = [
    { recipe: recipe('pizza', { meal: ['dinner'] }) },
    { recipe: recipe('toast', { meal: ['breakfast', 'aftersnack'] }) },
    { recipe: recipe('pasta', { meal: ['lunch', 'dinner'] }) },
    { recipe: recipe('mate', { meal: ['breakfast'] }) },
  ];
  assert.deepEqual(ids(sortRecipes(entries, ['hour'], 'breakfast')), ['toast', 'mate', 'pizza', 'pasta']);
  assert.deepEqual(ids(sortRecipes(entries, ['hour'], 'lunch')), ['pasta', 'pizza', 'toast', 'mate']);
  assert.deepEqual(ids(sortRecipes(entries, [], 'lunch')), ['pizza', 'toast', 'pasta', 'mate'], 'with no order on, the sheet\'s');
  assert.deepEqual(ids(entries), ['pizza', 'toast', 'pasta', 'mate'], 'the list it got stays as it was');
});

test('«Más rápidas» and «Más fáciles» leave what is not known for last', () => {
  const entries = [
    { recipe: recipe('slow', { time: 45, difficulty: 3 }) },
    { recipe: recipe('unknown') },
    { recipe: recipe('quick', { time: 5, difficulty: 2 }) },
    { recipe: recipe('medium', { time: 25, difficulty: 1 }) },
  ];
  assert.deepEqual(ids(sortRecipes(entries, ['quickest'], 'lunch')), ['quick', 'medium', 'slow', 'unknown']);
  assert.deepEqual(ids(sortRecipes(entries, ['easiest'], 'lunch')), ['medium', 'quick', 'slow', 'unknown']);
});

test('the orders combine, always by the hour first, then the quickest, then the easiest (Ángela, 25/11)', () => {
  const entries = [
    { recipe: recipe('pizza', { meal: ['dinner'], time: 45, difficulty: 3 }) },
    { recipe: recipe('soup', { meal: ['dinner'], time: 30, difficulty: 2 }) },
    { recipe: recipe('mate', { meal: ['breakfast'], time: 5, difficulty: 1 }) },
    { recipe: recipe('omelette', { meal: ['dinner'], time: 30, difficulty: 1 }) },
    { recipe: recipe('toast', { meal: ['breakfast'], time: 5, difficulty: 2 }) },
  ];
  assert.deepEqual(ids(sortRecipes(entries, ['hour', 'quickest'], 'dinner')), ['soup', 'omelette', 'pizza', 'mate', 'toast'], 'dinner first, and inside it the quickest');
  assert.deepEqual(ids(sortRecipes(entries, ['hour', 'quickest', 'easiest'], 'dinner')), ['omelette', 'soup', 'pizza', 'mate', 'toast'], 'at the same minutes, the easiest');
  assert.deepEqual(ids(sortRecipes(entries, ['easiest', 'hour'], 'dinner')), ['omelette', 'soup', 'pizza', 'mate', 'toast'], 'the order they were turned on does not matter');
  assert.deepEqual(ids(sortRecipes(entries, ['quickest', 'easiest'], 'dinner')), ['mate', 'toast', 'omelette', 'soup', 'pizza']);
});
