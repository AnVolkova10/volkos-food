import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardNote, portionOf, stepByPortion } from '../src/domain/measures.ts';
import { buildEditFormValues, buildSaveItemPayload, portionToSave, takesPortion, validateItemForm } from '../src/screens/itemFormModel.ts';
import { suggestedQuantity } from '../src/screens/recipeFormModel.ts';

// Sprint 13, item 3: how much one portion is of what is measured in grams or millilitres, so the − and + of its card go
// one portion at a time: a kilo of cheese in five portions of 200 g goes from 0,6 to 0,4 (Ángela, 24/11). It also
// starts a new ingredient of a recipe at one portion. Backend 26 keeps it in Items.portion.

const food = (id, overrides = {}) => ({
  id, name: id, kind: 'ingredient', cat: 'dairy', track: 'measure', unit: 'g', container: 'kg', content: 1000, portion: null, low: 0,
  market: [], storage: '', diet: [], notes: '', active: true, ...overrides,
});
const CHEESE = food('soft_cheese', { portion: 200 });
const SAUCE = food('tomato_sauce', { cat: 'dressing', container: 'box', content: 520, portion: 60 });
const GRATED = food('grated_cheese', { container: 'bag', content: 175, portion: 50 });

test('only what is measured in grams or millilitres has a portion', () => {
  assert.equal(portionOf(CHEESE), 200);
  assert.equal(portionOf(food('milk', { unit: 'ml', container: 'carton', portion: 250 })), 250);
  assert.equal(portionOf(food('buns', { unit: 'unit', container: 'package', content: 6, portion: 2 })), null, 'units count their own pieces');
  assert.equal(portionOf(food('egg', { track: 'count', unit: 'unit', content: null, portion: 2 })), null);
  assert.equal(portionOf(food('butter')), null, 'none loaded');
  assert.equal(portionOf(food('odd', { portion: 0 })), null);
});

test('− and + move one portion in grams, landing on whole portions: 600 → 400, and 650 → 600', () => {
  assert.equal(stepByPortion(600, 200, -1), 400);
  assert.equal(stepByPortion(650, 200, -1), 600);
  assert.equal(stepByPortion(650, 200, 1), 800);
  assert.equal(stepByPortion(0, 200, 1), 200);
  assert.equal(stepByPortion(100, 200, -1), 0);
  assert.equal(stepByPortion(0, 200, -1), 0);
});

test('sizes that do not divide stay exact: 60 g of a 520 g box, 50 g of a 175 g bag', () => {
  let sauce = 520;
  const seen = [];
  for (let press = 0; press < 9; press += 1) { sauce = stepByPortion(sauce, 60, -1); seen.push(sauce); }
  assert.deepEqual(seen, [480, 420, 360, 300, 240, 180, 120, 60, 0], 'from a full box, whole portions, never 59,8');
  assert.equal(stepByPortion(690, 60, -1), 660);
  assert.deepEqual([stepByPortion(175, 50, -1), stepByPortion(150, 50, -1), stepByPortion(35, 50, 1)], [150, 100, 50]);
  assert.equal(portionOf(SAUCE), 60);
  assert.equal(portionOf(GRATED), 50);
});

test('under the amount, the measure and its portions', () => {
  assert.equal(cardNote(CHEESE, 600), '600 g · 3 porciones');
  assert.equal(cardNote(CHEESE, 200), '200 g · 1 porción');
  assert.equal(cardNote(CHEESE, 650), '650 g · 3,25 porciones');
  assert.equal(cardNote(CHEESE, 1000), '1 kg · 5 porciones');
  assert.equal(cardNote(food('butter'), 600), '600 g', 'without a portion, only the measure');
});

test('the form takes a portion only for grams and millilitres, and checks it', () => {
  const base = buildEditFormValues(CHEESE, null, []);
  assert.equal(base.portion, '200');
  assert.equal(takesPortion(base), true);
  assert.equal(takesPortion({ ...base, unit: 'unit' }), false);
  assert.equal(portionToSave({ ...base, portion: '250' }), 250);
  assert.equal(portionToSave({ ...base, portion: '' }), null);
  assert.equal(portionToSave({ ...base, unit: 'unit', portion: '250' }), null);
  assert.ok(validateItemForm({ ...base, portion: '0' }, [], 'soft_cheese').some(error => error.includes('porción')));
  assert.ok(validateItemForm({ ...base, portion: 'mucho' }, [], 'soft_cheese').some(error => error.includes('porción')));
  assert.equal(validateItemForm({ ...base, portion: '' }, [], 'soft_cheese').some(error => error.includes('porción')), false, 'empty is fine');
});

test('an edit sends the portion only when it changes; a measure that stops being grams takes it away', () => {
  const opened = () => buildEditFormValues(CHEESE, null, []);
  const edit = changes => buildSaveItemPayload({ ...opened(), ...changes }, { originalId: 'soft_cheese', baseline: opened() });
  assert.equal(edit({}), null);
  assert.deepEqual(edit({ portion: '250' }), { originalId: 'soft_cheese', item: { portion: 250 } });
  assert.deepEqual(edit({ portion: '' }), { originalId: 'soft_cheese', item: { portion: null } });
  assert.deepEqual(edit({ unit: 'unit' }), { originalId: 'soft_cheese', item: { unit: 'unit', portion: null } });
});

test('a new ingredient starts at one portion when it has one; else as before', () => {
  const recipeItems = [{ recipeId: 'pizza', itemId: 'soft_cheese', quantity: 300, requirement: 'required', groupId: '', groupRule: '', notes: '' }];
  const active = new Set(['pizza']);
  assert.equal(suggestedQuantity(CHEESE, recipeItems, active), 200, 'its portion, before what the other recipes use');
  assert.equal(suggestedQuantity({ ...CHEESE, portion: null }, recipeItems, active), 300);
  assert.equal(suggestedQuantity({ ...CHEESE, portion: null }, [], active), null, 'grams with nothing to go by stay empty');
});
