import assert from 'node:assert/strict';
import { test } from 'node:test';
import { producedPayload, startingYield, yieldFood, yieldShown, yieldStored, yieldView } from '../src/domain/yield.ts';
import { buildCopyFormValues, buildEditFormValues, buildSaveRecipePayload, createInitialFormValues, validateRecipeForm } from '../src/screens/recipeFormModel.ts';

// Sprint 11: what a recipe leaves to keep, shown as the food's card shows it (Ángela, 25/11: the hummus in jars, a
// quarter at a time, until Sprint 13 gives what is measured in grams its portions).

const food = (id, overrides = {}) => ({
  id, name: id, kind: 'ingredient', cat: 'other', unit: 'unit', market: [], storage: '', diet: [], low: 0, notes: '', active: true, track: 'count', container: '', content: null, ...overrides,
});
const HUMMUS = food('hummus', { kind: 'prep', track: 'measure', unit: 'g', container: 'plastic flask', content: 250 });
const LENTILS = food('cooked_lentils', { kind: 'prep', track: 'count', unit: 'portion' });
const RICE = food('rice', { track: 'measure', unit: 'portion', container: 'big jar', content: 4 });
const DIP = food('dip', { track: 'state' });
const byId = new Map([HUMMUS, LENTILS, RICE, DIP, food('pan', { kind: 'tool' }), food('gone', { active: false })].map(item => [item.id, item]));

test('the food a recipe leaves: active, and an ingredient or a preparation', () => {
  assert.equal(yieldFood({ yieldItemId: 'hummus' }, byId), HUMMUS);
  assert.equal(yieldFood({ yieldItemId: '' }, byId), null);
  assert.equal(yieldFood({ yieldItemId: 'pan' }, byId), null);
  assert.equal(yieldFood({ yieldItemId: 'gone' }, byId), null);
  assert.equal(yieldFood({ yieldItemId: 'nope' }, byId), null);
  assert.equal(yieldFood(undefined, byId), null);
});

test('hummus in jars of 250 g, a quarter at a time; rice in portions, one at a time; lentils in their unit', () => {
  assert.deepEqual(yieldView(HUMMUS), { unit: 'plastic flask', step: 0.25, scale: 250 });
  assert.equal(yieldShown(HUMMUS, 250), 1);
  assert.equal(yieldStored(HUMMUS, 1.5), 375);
  assert.deepEqual([yieldView(RICE).unit, yieldView(RICE).step, yieldShown(RICE, 4)], ['portion', 1, 4]);
  assert.deepEqual([yieldView(LENTILS).unit, yieldShown(LENTILS, 3)], ['portion', 3]);
});

test('cooking starts at what the recipe yields, times the portions; with nothing written, one container', () => {
  assert.equal(startingYield(HUMMUS, 250), 1);
  assert.equal(startingYield(HUMMUS, 250, 2), 2);
  assert.equal(startingYield(HUMMUS, null), 1);
  assert.equal(startingYield(LENTILS, 4, 0.5), 2);
});

test('what the cook request adds: in the food unit, nothing at 0, only «hay» for what goes by state', () => {
  assert.deepEqual(producedPayload(HUMMUS, 1.25), [{ itemId: 'hummus', quantity: 312.5, unit: 'g' }]);
  assert.deepEqual(producedPayload(HUMMUS, 0), []);
  assert.deepEqual(producedPayload(HUMMUS, null), []);
  assert.deepEqual(producedPayload(DIP, null), [{ itemId: 'dip' }]);
  assert.deepEqual(producedPayload(null, 2), []);
});

// The recipe form: in jars on screen, in grams in the sheet.
const RECIPE = { id: 'make_hummus', name: 'Hummus', description: '', servings: 1, time: 7, difficulty: null, meal: [], occasion: [], flavor: [], instructions: '', notes: '', active: true, yieldItemId: 'hummus', yieldQuantity: 250 };
const EGG_ROW = { recipeId: 'make_hummus', itemId: 'egg', quantity: 1, requirement: 'required', groupId: '', groupRule: '', notes: '' };
const kitchen = new Map([...byId, ['egg', food('egg')]]);

test('the form shows what the recipe leaves in jars, and saves it in grams', () => {
  const form = buildEditFormValues(RECIPE, [EGG_ROW], kitchen);
  assert.deepEqual([form.yieldItemId, form.yieldQuantity], ['hummus', '1']);
  assert.deepEqual(validateRecipeForm(form, [RECIPE], kitchen, 'make_hummus'), []);
  const fields = buildSaveRecipePayload({ ...form, yieldQuantity: '1,5' }, kitchen, 'make_hummus').recipe;
  assert.deepEqual([fields.yieldItemId, fields.yieldQuantity], ['hummus', 375]);
  // A copy keeps it; a recipe of before version 25 has nothing.
  assert.equal(buildCopyFormValues(RECIPE, [EGG_ROW], [RECIPE], kitchen).yieldQuantity, '1');
  const old = buildEditFormValues({ ...RECIPE, yieldItemId: undefined, yieldQuantity: undefined }, [EGG_ROW], kitchen);
  assert.deepEqual([old.yieldItemId, old.yieldQuantity], ['', '']);
  assert.deepEqual([createInitialFormValues().yieldItemId, createInitialFormValues().yieldQuantity], ['', '']);
});

test('the form asks how much it yields, takes nothing for what goes by state, and clears with «Nada»', () => {
  const form = buildEditFormValues(RECIPE, [EGG_ROW], kitchen);
  assert.deepEqual(validateRecipeForm({ ...form, yieldQuantity: '' }, [RECIPE], kitchen, 'make_hummus'), ['Poné cuánto hummus rinde la receta.']);
  assert.deepEqual(validateRecipeForm({ ...form, yieldItemId: 'gone' }, [RECIPE], kitchen, 'make_hummus'), ['Lo que deja para guardar ya no está en tu cocina: elegí otro, o nada.']);
  const dip = buildSaveRecipePayload({ ...form, yieldItemId: 'dip', yieldQuantity: '' }, kitchen, 'make_hummus').recipe;
  assert.deepEqual([dip.yieldItemId, dip.yieldQuantity], ['dip', null]);
  assert.deepEqual(validateRecipeForm({ ...form, yieldItemId: 'dip', yieldQuantity: '' }, [RECIPE], kitchen, 'make_hummus'), []);
  const none = buildSaveRecipePayload({ ...form, yieldItemId: '', yieldQuantity: '' }, kitchen, 'make_hummus').recipe;
  assert.deepEqual([none.yieldItemId, none.yieldQuantity], ['', null]);
});
