import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readInstructions } from '../src/domain/instructions.ts';
import { combineRepeatedRows } from '../src/domain/recipeRows.ts';
import { buildEditFormValues, buildSaveRecipePayload, validateRecipeForm } from '../src/screens/recipeFormModel.ts';
import { kitchen, loadBackend, table } from './backend/harness.mjs';

// Sprint 5: editing recipes. The form starts from the recipe as the sheet has it, with each food once, and saves
// the whole recipe in one saveRecipe request.

const row = (itemId, overrides = {}) => ({ recipeId: 'r', itemId, quantity: 1, requirement: 'required', groupId: '', groupRule: '', notes: '', ...overrides });
const appData = tabs => loadBackend({ tabs }).get('getBootstrap').data;

test('rows that repeat a food become one: amounts add up, optional only if all were, a group only if all share it', () => {
  const combined = combineRepeatedRows([
    row('egg', { quantity: 1, notes: 'batido' }),
    row('salt', { quantity: null }),
    row('egg', { quantity: 2, notes: 'batido' }),
    // A row without an amount counts as one, as everywhere.
    row('egg', { quantity: null, requirement: 'optional', notes: 'uno más' }),
    row('pepper', { requirement: 'optional', quantity: null }),
    row('pepper', { requirement: 'optional', quantity: null }),
    row('onion', { groupId: 'cebollas', groupRule: 'one_of' }),
    row('onion', { groupId: 'cebollas', groupRule: 'one_of', quantity: 0.5 }),
    row('cream', { groupId: 'g1', groupRule: 'one_of' }),
    row('cream'),
  ]);
  assert.deepEqual(combined.map(entry => [entry.itemId, entry.quantity, entry.requirement, entry.groupId, entry.groupRule, entry.notes]), [
    ['egg', 4, 'required', '', '', 'batido · uno más'],
    ['salt', null, 'required', '', '', ''],
    ['pepper', null, 'optional', '', '', ''],
    ['onion', 1.5, 'required', 'cebollas', 'one_of', ''],
    ['cream', 2, 'required', '', '', ''],
  ]);
  // A recipe that repeats nothing comes back as it was, and the same food in two recipes is two rows.
  const single = [row('egg'), row('salt', { quantity: null })];
  assert.deepEqual(combineRepeatedRows(single), single);
  assert.equal(combineRepeatedRows([row('egg'), row('egg', { recipeId: 'other' })]).length, 2);
});

test('editing starts from the recipe as the sheet has it, each food once', () => {
  const data = appData(kitchen());
  const eggs = buildEditFormValues(data.recipes.find(entry => entry.id === 'egg_twice'), data.recipeItems);
  assert.deepEqual([eggs.id, eggs.name, eggs.servings, eggs.time], ['egg_twice', 'Huevos dobles', '1', '5']);
  assert.deepEqual(eggs.recipeItems.map(entry => [entry.itemId, entry.quantity, entry.requirement]), [['egg', '3', 'required']], 'egg 1 + 2 is one row of 3');
  const creamy = buildEditFormValues(data.recipes.find(entry => entry.id === 'creamy_pasta'), data.recipeItems);
  assert.deepEqual(creamy.servings, '', 'no value, an empty field');
  assert.deepEqual(creamy.recipeItems.map(entry => [entry.itemId, entry.quantity, entry.groupId]), [
    ['pasta', '0,3', ''], ['cream', '0,75', ''], ['onion', '1', 'cebollas'], ['red_onion', '1', 'cebollas'], ['pan', '', ''],
  ]);
});

test('saving an edit sends every column but the id, an emptied one as empty, and the whole list of ingredients', () => {
  const data = appData(kitchen());
  const itemById = new Map(data.items.map(item => [item.id, item]));
  const form = { ...buildEditFormValues(data.recipes.find(entry => entry.id === 'creamy_pasta'), data.recipeItems), time: '', name: ' Fideos con crema y ajo ' };
  form.recipeItems = form.recipeItems.filter(entry => entry.itemId !== 'cream');
  assert.deepEqual(validateRecipeForm(form, data.recipes, itemById, 'creamy_pasta'), [], 'its own id does not clash');
  assert.ok(validateRecipeForm(form, data.recipes, itemById).some(message => message.includes('ya lo tiene otra receta')), 'creating, the same id does');

  const payload = buildSaveRecipePayload(form, itemById, 'creamy_pasta');
  assert.equal(payload.originalId, 'creamy_pasta');
  assert.equal('id' in payload.recipe, false);
  assert.equal('active' in payload.recipe, false, 'archiving has its own button');
  assert.equal(payload.recipe.name, 'Fideos con crema y ajo');
  assert.equal(payload.recipe.time, null, 'emptied, so it is cleared');
  assert.deepEqual(payload.recipeItems.map(entry => [entry.itemId, entry.quantity, entry.requirement, entry.groupId, entry.groupRule]), [
    ['pasta', 0.3, 'required', '', ''],
    ['onion', 1, 'required', 'cebollas', 'one_of'],
    ['red_onion', 1, 'required', 'cebollas', 'one_of'],
    ['pan', null, 'required', '', ''],
  ]);

  const created = buildSaveRecipePayload({ ...form, id: 'fideos_con_ajo' }, itemById);
  assert.deepEqual([created.originalId, created.recipe.id, created.recipe.active], [undefined, 'fideos_con_ajo', true]);
});

test('the payload the form builds is what saveRecipe takes: the edit lands in the sheet as sent', () => {
  const tabs = kitchen();
  const backend = loadBackend({ tabs });
  const data = backend.get('getBootstrap').data;
  const itemById = new Map(data.items.map(item => [item.id, item]));
  const form = buildEditFormValues(data.recipes.find(entry => entry.id === 'egg_twice'), data.recipeItems);
  form.recipeItems = [{ ...form.recipeItems[0], quantity: '2,5', notes: 'revueltos' }];
  const response = backend.post('saveRecipe', buildSaveRecipePayload(form, itemById, 'egg_twice'));
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.deepEqual(backend.rows('RecipeItems').filter(entry => entry.recipeId === 'egg_twice').map(entry => [entry.itemId, entry.quantity, entry.notes]), [['egg', 2.5, 'revueltos']], 'the two egg rows are one now');
  assert.deepEqual(backend.get('getBootstrap').errors.map(issue => issue.code), [], 'and the sheet no longer warns about them');
});

test('an archived food in a recipe being edited is named, and has to go before saving', () => {
  const tabs = kitchen();
  tabs.Items.push(...table('Items', [{ id: 'old_jar', name: 'Frasco viejo', kind: 'ingredient', cat: 'pantry', unit: 'unit', active: false }]).slice(1));
  tabs.RecipeItems.push(...table('RecipeItems', [{ recipeId: 'butter_pasta', itemId: 'old_jar', quantity: 1, requirement: 'optional' }]).slice(1));
  const data = appData(tabs);
  const itemById = new Map(data.items.map(item => [item.id, item]));
  const form = buildEditFormValues(data.recipes.find(entry => entry.id === 'butter_pasta'), data.recipeItems);
  assert.deepEqual(validateRecipeForm(form, data.recipes, itemById, 'butter_pasta'), ['Frasco viejo está archivado: quitalo, o recuperalo desde Ajustes.']);
});

// 24/11: the steps Claude writes start with «(claude)», which says who wrote them and is not a step.
test('a first line all in parentheses signs the steps and is not one of them', () => {
  assert.deepEqual(readInstructions('(claude)\nHervir el agua.\n2. Echar los fideos.\n'), { byline: '(claude)', steps: ['Hervir el agua.', 'Echar los fideos.'] });
  // Only the first line, and only when the parentheses are all it has.
  assert.deepEqual(readInstructions('(Opcional) Rallar el queso.\nServir.'), { byline: '', steps: ['(Opcional) Rallar el queso.', 'Servir.'] });
  assert.deepEqual(readInstructions('Servir.\n(claude)'), { byline: '', steps: ['Servir.', '(claude)'] });
  assert.deepEqual(readInstructions('Poner el azúcar, mezclar (que no se queme).'), { byline: '', steps: ['Poner el azúcar, mezclar (que no se queme).'] });
  assert.deepEqual(readInstructions(''), { byline: '', steps: [] });
});
