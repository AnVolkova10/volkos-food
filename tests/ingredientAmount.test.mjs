import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRecipeItemFormRow, suggestedQuantity } from '../src/screens/recipeFormModel.ts';

// Sprint 11: a new ingredient starts with the amount the other recipes use most, or 1, and not empty (Ángela, 24/11).
// On a tie, the smaller; grams and millilitres with no recipe to go by stay empty until Sprint 13 (Ángela, 25/11).

const item = (id, track, unit, kind = 'ingredient') => ({ id, name: id, kind, cat: '', track, unit, container: '', content: null, low: 0, market: [], storage: '', diet: [], notes: '', active: true });
const row = (recipeId, itemId, quantity) => ({ recipeId, itemId, quantity, requirement: 'required', groupId: '', groupRule: '', notes: '' });
const ACTIVE = new Set(['a', 'b', 'c', 'd']);

const LEMON = item('lemon', 'count', 'unit');
const BUTTER = item('butter', 'measure', 'g');
const MILK = item('milk', 'measure', 'ml');
const RICE = item('rice', 'measure', 'portion');
const EGG = item('egg', 'count', 'unit');
const ROWS = [
  row('a', 'lemon', 0.25), row('b', 'lemon', 0.5), row('c', 'lemon', 1), row('d', 'lemon', 0.5),
  row('a', 'butter', 30), row('b', 'butter', 10),
  row('a', 'egg', 1), row('a', 'egg', 2), row('b', 'egg', 3), row('c', 'egg', 1),
  row('archived', 'rice', 2),
];

test('the amount the other recipes use most', () => {
  assert.equal(suggestedQuantity(LEMON, ROWS, ACTIVE), 0.5);
});

test('two amounts used as often: the smaller', () => {
  assert.equal(suggestedQuantity(BUTTER, ROWS, ACTIVE), 10);
});

test('a recipe with the food in two rows counts their total', () => {
  assert.equal(suggestedQuantity(EGG, ROWS, ACTIVE), 3, 'a: 1 + 2, b: 3, c: 1');
});

test('with no recipe to go by, 1; archived recipes do not count', () => {
  assert.equal(suggestedQuantity(item('tomato', 'count', 'unit'), ROWS, ACTIVE), 1);
  assert.equal(suggestedQuantity(RICE, ROWS, ACTIVE), 1, 'a portion');
  assert.equal(suggestedQuantity(item('garlic', 'measure', 'clove'), ROWS, ACTIVE), 1, 'a clove');
});

test('grams and millilitres with no recipe to go by stay empty: 1 would be 1 gram', () => {
  assert.equal(suggestedQuantity(MILK, ROWS, ACTIVE), null);
  assert.equal(suggestedQuantity(MILK, [row('a', 'milk', 50), row('b', 'milk', 50)], ACTIVE), 50);
});

test('what goes by state, utensils and supplies take no amount', () => {
  assert.equal(suggestedQuantity(item('salt', 'state', 'unit'), ROWS, ACTIVE), null);
  assert.equal(suggestedQuantity(item('pot', 'count', 'unit', 'tool'), ROWS, ACTIVE), null);
  assert.equal(suggestedQuantity(item('foil', 'count', 'roll', 'supply'), ROWS, ACTIVE), null);
});

test('the form row shows it with a decimal comma', () => {
  assert.equal(createRecipeItemFormRow(LEMON, 0.5).quantity, '0,5');
  assert.equal(createRecipeItemFormRow(MILK, null).quantity, '');
  assert.equal(createRecipeItemFormRow(MILK).quantity, '');
});
