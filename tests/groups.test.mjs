import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAvailableRecipes } from '../src/domain/availability.ts';
import {
  buildConsumptionOverrides, buildCookReviewModel, buildInitialAlternativeSelectionState, buildInitialOptionalSelectionState,
  buildInitialQuantityState, consumptionsToSend, cookGroupHeading, stateItemsToMark, toggleGroupOption, validateCookReview,
} from '../src/domain/cooking.ts';
import { dietLabel, recipeDiet } from '../src/domain/diet.ts';
import { groupHeading } from '../src/domain/groups.ts';
import { combineRepeatedRows } from '../src/domain/recipeRows.ts';
import { buildEditFormValues, buildSaveRecipePayload, moveRowToGroup, updateGroupSettings, validateRecipeForm } from '../src/screens/recipeFormModel.ts';
import { kitchen, loadBackend, row as cells, table } from './backend/harness.mjs';

// Version 21: «dos de estos» and optional groups, and version 22: «uno o más de estos», from the sheet to the cook
// panel. The kitchen goes through the backend's reads, as the app gets it.

// A stir-fry: pasta, two of three to sauté, and something on top if there is (an optional group).
function stirFry({ stock = {} } = {}) {
  const tabs = kitchen();
  tabs.Items.push(...table('Items', [
    { id: 'zucchini', name: 'Zucchini', kind: 'ingredient', cat: 'vegetable', unit: 'unit', market: 'verdulería', diet: 'vegan', low: 0, active: true },
    { id: 'carrot', name: 'Zanahoria', kind: 'ingredient', cat: 'vegetable', unit: 'unit', market: 'verdulería', diet: 'vegan', low: 0, active: true },
    { id: 'tofu', name: 'Tofu', kind: 'ingredient', cat: 'protein', unit: 'unit', diet: 'vegan', low: 0, active: true },
    { id: 'cheese', name: 'Queso', kind: 'ingredient', cat: 'dairy', unit: 'unit', diet: 'vegetarian', low: 0, active: true },
    { id: 'ham', name: 'Jamón', kind: 'ingredient', cat: 'protein', unit: 'unit', diet: 'omnivorous', low: 0, active: true },
  ]).slice(1));
  const amounts = { zucchini: 1, carrot: 1, tofu: 1, cheese: 0, ...stock };
  tabs.Inventory.push(...table('Inventory', Object.entries(amounts).map(([itemId, quantity]) => ({ itemId, quantity, active: true }))).slice(1));
  tabs.Recipes.push(...table('Recipes', [
    { id: 'stir_fry', name: 'Salteado', active: true },
    { id: 'bowl', name: 'Bowl', active: true },
  ]).slice(1));
  const add = values => tabs.RecipeItems.push(cells(tabs.RecipeItems, { recipeId: 'stir_fry', requirement: 'required', quantity: 1, ...values }));
  add({ itemId: 'pasta', quantity: 0.3 });
  for (const itemId of ['zucchini', 'carrot', 'tofu']) add({ itemId, groupId: 'verduras', groupRule: 'two_of' });
  for (const itemId of ['cheese', 'ham']) add({ itemId, groupId: 'arriba', groupRule: 'one_of', requirement: 'optional' });
  for (const itemId of ['tofu', 'egg', 'ham']) tabs.RecipeItems.push(cells(tabs.RecipeItems, { recipeId: 'bowl', itemId, quantity: 1, requirement: 'required', groupId: 'proteinas', groupRule: 'two_of' }));
  return tabs;
}

const appData = tabs => loadBackend({ tabs }).get('getBootstrap').data;
const availability = (tabs, recipeId) => buildAvailableRecipes(appData(tabs)).find(entry => entry.recipe.id === recipeId);

function panel(data, recipeId, alternatives = {}) {
  const reviewModel = buildCookReviewModel(recipeId, data.recipes.find(recipe => recipe.id === recipeId) ?? null, data);
  const selection = {
    reviewModel,
    quantityByItemId: buildInitialQuantityState(reviewModel),
    optionalSelectionByItemId: buildInitialOptionalSelectionState(reviewModel),
    alternativeSelectionByGroupId: { ...buildInitialAlternativeSelectionState(reviewModel), ...alternatives },
  };
  const sent = consumptionsToSend(buildConsumptionOverrides(selection)).map(entry => [entry.itemId, entry.quantity]);
  return { model: reviewModel, initial: buildInitialAlternativeSelectionState(reviewModel), errors: validateCookReview({ ...selection, isCookable: true }), sent };
}

test('«dos de estos» is there with two options on hand; each one it lacks counts, and fruit and vegetables send you across the street', () => {
  const fine = availability(stirFry(), 'stir_fry');
  assert.equal(fine.availabilityState, 'missing_optional_only', 'nothing on top, and that never holds it back');
  assert.deepEqual(fine.alternativeGroups.map(group => [group.groupId, group.groupRule, group.count, group.availableOptions.length]), [['verduras', 'two_of', 2, 3]]);
  assert.deepEqual(fine.missingOptionalGroups.map(group => [group.groupId, group.requirement, group.missingOptions.map(option => option.itemId)]), [['arriba', 'optional', ['cheese', 'ham']]]);
  assert.deepEqual(fine.missingAlternativeGroups, []);

  // Only the zucchini: one missing, and the carrot is sold across the street.
  const greengrocer = availability(stirFry({ stock: { carrot: 0, tofu: 0 } }), 'stir_fry');
  assert.equal(greengrocer.availabilityState, 'greengrocer');
  assert.deepEqual(greengrocer.missingAlternativeGroups.map(group => [group.shortfall, group.greengrocer]), [[1, true]]);

  // The bowl takes two proteins: with one on hand it lacks one, with none it lacks two.
  assert.equal(availability(stirFry(), 'bowl').availabilityState, 'available');
  assert.equal(availability(stirFry({ stock: { tofu: 0 } }), 'bowl').availabilityState, 'missing_few');
  const none = stirFry({ stock: { tofu: 0 } });
  none.Inventory.find(row => row[0] === 'egg')[1] = 0;
  const blocked = availability(none, 'bowl');
  assert.equal(blocked.availabilityState, 'blocked', 'two things missing, not «falta poco»');
  assert.deepEqual(blocked.missingAlternativeGroups.map(group => group.shortfall), [2]);

  // An optional group with one option on hand can be used; it is there, not missing.
  const withCheese = availability(stirFry({ stock: { cheese: 1 } }), 'stir_fry');
  assert.equal(withCheese.availabilityState, 'available');
  assert.deepEqual(withCheese.alternativeGroups.map(group => [group.groupId, group.requirement]), [['verduras', 'required'], ['arriba', 'optional']]);
});

test('the cook panel asks for two, starts on them when there are just two, and an optional group starts with none', () => {
  const data = appData(stirFry());
  const undecided = panel(data, 'stir_fry');
  const [verduras, arriba] = undecided.model.alternativeGroups;
  assert.deepEqual([verduras.min, verduras.max, verduras.optional, cookGroupHeading(verduras)], [2, 2, false, 'Elegí dos']);
  assert.deepEqual([arriba.min, arriba.max, arriba.optional, cookGroupHeading(arriba)], [0, 1, true, 'Opcional: uno de estos']);
  assert.deepEqual(undecided.initial, { verduras: [], arriba: [] }, 'three on hand: the person chooses');
  assert.deepEqual(undecided.errors, ['Elegí dos opciones: Zucchini, Zanahoria o Tofu.']);

  const chosen = panel(data, 'stir_fry', { verduras: ['zucchini', 'tofu'] });
  assert.deepEqual(chosen.errors, []);
  assert.deepEqual(chosen.sent, [['pasta', 0.3], ['zucchini', 1], ['tofu', 1]], 'nothing on top: it is optional');
  assert.deepEqual(panel(data, 'stir_fry', { verduras: ['zucchini', 'tofu'], arriba: ['ham'] }).errors, ['Jamón: no hay stock activo.'], 'there is no ham to take');

  // A third tick makes room by dropping the first one chosen.
  assert.deepEqual(toggleGroupOption(verduras, ['zucchini', 'tofu'], 'carrot', true), ['tofu', 'carrot']);
  assert.deepEqual(toggleGroupOption(verduras, ['zucchini', 'tofu'], 'zucchini', false), ['tofu']);
  assert.deepEqual(toggleGroupOption(arriba, ['cheese'], 'ham', true), ['ham']);

  // Just two on hand: they are the ones.
  const two = panel(appData(stirFry({ stock: { carrot: 0 } })), 'stir_fry');
  assert.deepEqual(two.initial.verduras, ['zucchini', 'tofu']);
  assert.deepEqual(two.errors, []);
  // The rule is part of what resets the panel.
  const tabs = stirFry();
  tabs.RecipeItems.filter(cells => cells[0] === 'stir_fry' && cells.includes('verduras')).forEach(cells => { cells[cells.indexOf('two_of')] = 'one_of'; });
  assert.notEqual(buildCookReviewModel('stir_fry', null, appData(tabs)).signature, undecided.model.signature);
});

test('a group whose options partly go by state can be left with fewer ticks: those deduct nothing', () => {
  const tabs = stirFry();
  tabs.Items.find(cells => cells[0] === 'carrot')[tabs.Items[0].indexOf('track')] = 'state';
  tabs.Inventory.find(cells => cells[0] === 'carrot')[tabs.Inventory[0].indexOf('state')] = 'ok';
  const { model, errors } = panel(appData(tabs), 'stir_fry', { verduras: ['zucchini'] });
  const [verduras] = model.alternativeGroups;
  assert.deepEqual(verduras.options.map(entry => entry.item.id), ['zucchini', 'tofu']);
  assert.deepEqual([verduras.min, verduras.max, cookGroupHeading(verduras)], [1, 2, 'Elegí hasta dos']);
  assert.deepEqual(errors, [], 'the carrot was the other one');
});

test('a group where an option goes by state starts with nothing ticked: on toast, the cream cheese can stand in for the butter', () => {
  const tabs = kitchen();
  tabs.Items.push(...table('Items', [
    { id: 'cream_cheese', name: 'Queso crema', kind: 'ingredient', cat: 'dairy', unit: 'unit', track: 'state', diet: 'vegetarian', low: 0, active: true },
    { id: 'bread', name: 'Pan', kind: 'ingredient', cat: 'bakery', unit: 'slice', low: 0, active: true },
  ]).slice(1));
  tabs.Inventory.push(...table('Inventory', [
    { itemId: 'cream_cheese', quantity: 0, state: 'ok', active: true },
    { itemId: 'bread', quantity: 10, active: true },
  ]).slice(1));
  tabs.Recipes.push(...table('Recipes', [{ id: 'toast', name: 'Tostadas', active: true }]).slice(1));
  tabs.RecipeItems.push(...table('RecipeItems', [
    { recipeId: 'toast', itemId: 'bread', quantity: 2, requirement: 'required' },
    { recipeId: 'toast', itemId: 'cream_cheese', requirement: 'required', groupId: 'spread', groupRule: 'one_of' },
    { recipeId: 'toast', itemId: 'butter', quantity: 10, requirement: 'required', groupId: 'spread', groupRule: 'one_of' },
  ]).slice(1));
  const data = appData(tabs);
  const { model, initial, errors, sent } = panel(data, 'toast');
  const [spread] = model.alternativeGroups;
  assert.deepEqual([spread.options.map(entry => entry.item.id), spread.min, spread.max, cookGroupHeading(spread)], [['butter'], 0, 1, 'Elegí hasta uno']);
  assert.deepEqual([initial, errors, sent], [{ spread: [] }, [], [['bread', 2]]], 'with the cream cheese, nothing else leaves the stock');
  assert.deepEqual(panel(data, 'toast', { spread: ['butter'] }).sent, [['bread', 2], ['butter', 10]]);
});

test('the diet counts the options that can be chosen; an optional group only says «sin» when none of its options fits', () => {
  const data = appData(stirFry());
  const itemById = new Map(data.items.map(item => [item.id, item]));
  const diet = recipeId => recipeDiet(recipeId, data.recipeItems, itemById);
  // Pasta has no diet in the test kitchen: give it one.
  itemById.set('pasta', { ...itemById.get('pasta'), diet: ['vegan'] });
  assert.equal(dietLabel(diet('stir_fry')), 'Vegana sin queso y jamón');
  assert.equal(dietLabel(diet('bowl')), 'Vegetariana', 'tofu and egg are the two friendliest');
  // Without the egg's diet, the two known options decide, as «uno de estos» does with its known ones.
  itemById.set('egg', { ...itemById.get('egg'), diet: [] });
  assert.equal(diet('bowl').diet, 'omnivorous');
  itemById.set('ham', { ...itemById.get('ham'), diet: [] });
  assert.equal(diet('bowl').diet, null, 'two of three with only one known: nothing is claimed');
  itemById.set('ham', { ...itemById.get('ham'), diet: ['vegan'] });
  assert.equal(dietLabel(diet('stir_fry')), 'Vegana', 'an option on top that fits: nothing to leave out');
});

test('the form keeps each group as it is: an edit of the name saves «dos de estos» and the optional group again', () => {
  const tabs = stirFry();
  const backend = loadBackend({ tabs });
  const data = backend.get('getBootstrap').data;
  const itemById = new Map(data.items.map(item => [item.id, item]));
  const recipe = data.recipes.find(entry => entry.id === 'stir_fry');
  const form = { ...buildEditFormValues(recipe, data.recipeItems), name: 'Salteado de verduras' };
  assert.deepEqual(form.recipeItems.map(row => [row.itemId, row.groupRule, row.requirement]), [
    ['pasta', '', 'required'], ['zucchini', 'two_of', 'required'], ['carrot', 'two_of', 'required'], ['tofu', 'two_of', 'required'],
    ['cheese', 'one_of', 'optional'], ['ham', 'one_of', 'optional'],
  ]);
  assert.deepEqual(validateRecipeForm(form, data.recipes, itemById, 'stir_fry'), []);
  const saved = backend.post('saveRecipe', buildSaveRecipePayload(form, itemById, 'stir_fry'));
  assert.equal(saved.ok, true, JSON.stringify(saved.errors));
  assert.deepEqual(backend.rows('RecipeItems').filter(row => row.recipeId === 'stir_fry').map(row => [row.itemId, row.groupRule, row.requirement]), [
    ['pasta', '', 'required'], ['zucchini', 'two_of', 'required'], ['carrot', 'two_of', 'required'], ['tofu', 'two_of', 'required'],
    ['cheese', 'one_of', 'optional'], ['ham', 'one_of', 'optional'],
  ]);
});

test('in the form a row takes its group’s rule when it joins, and the rule changes for the whole group', () => {
  const data = appData(stirFry());
  const itemById = new Map(data.items.map(item => [item.id, item]));
  const form = buildEditFormValues(data.recipes.find(entry => entry.id === 'stir_fry'), data.recipeItems);
  const rowsOf = rows => rows.map(row => [row.itemId, row.groupId, row.groupRule, row.requirement]);

  const joined = moveRowToGroup(form.recipeItems, 'pasta', 'arriba');
  assert.deepEqual(rowsOf(joined)[0], ['pasta', 'arriba', 'one_of', 'optional']);
  assert.deepEqual(rowsOf(moveRowToGroup(form.recipeItems, 'pasta', 'verduras'))[0], ['pasta', 'verduras', 'two_of', 'required']);
  assert.deepEqual(rowsOf(moveRowToGroup(form.recipeItems, 'tofu', 'alternativa_1', true)).find(row => row[0] === 'tofu'), ['tofu', 'alternativa_1', 'one_of', 'required']);
  assert.deepEqual(rowsOf(moveRowToGroup(joined, 'pasta', ''))[0], ['pasta', '', '', 'optional'], 'leaving keeps whether it was optional, to see and change');

  const three = updateGroupSettings(form.recipeItems, 'verduras', { groupRule: 'three_of' });
  assert.deepEqual(three.filter(row => row.groupId === 'verduras').map(row => row.groupRule), ['three_of', 'three_of', 'three_of']);
  assert.deepEqual(validateRecipeForm({ ...form, recipeItems: three }, data.recipes, itemById, 'stir_fry'), []);
  const lonely = moveRowToGroup(moveRowToGroup(form.recipeItems, 'carrot', ''), 'tofu', '');
  assert.deepEqual(validateRecipeForm({ ...form, recipeItems: lonely }, data.recipes, itemById, 'stir_fry'), ['El grupo de Zucchini pide dos y tiene una opción: sumale opciones o pedí menos.']);
});

test('a group typed by hand that disagrees goes by its first row, in the form and everywhere else', () => {
  const tabs = stirFry();
  const carrot = tabs.RecipeItems.find(cells => cells[0] === 'stir_fry' && cells[1] === 'carrot');
  carrot[tabs.RecipeItems[0].indexOf('groupRule')] = 'one_of';
  carrot[tabs.RecipeItems[0].indexOf('requirement')] = 'optional';
  const data = appData(tabs);
  const form = buildEditFormValues(data.recipes.find(entry => entry.id === 'stir_fry'), data.recipeItems);
  assert.deepEqual(form.recipeItems.filter(row => row.groupId === 'verduras').map(row => [row.groupRule, row.requirement]), [['two_of', 'required'], ['two_of', 'required'], ['two_of', 'required']]);
  assert.equal(availability(tabs, 'stir_fry').alternativeGroups[0].groupRule, 'two_of');

  // A food repeated in a group keeps the group's rule.
  const row = (itemId, quantity) => ({ recipeId: 'r', itemId, quantity, requirement: 'required', groupId: 'g', groupRule: 'two_of', notes: '' });
  assert.deepEqual(combineRepeatedRows([row('egg', 1), row('egg', 2)]).map(entry => [entry.quantity, entry.groupRule]), [[3, 'two_of']]);
  assert.deepEqual([groupHeading({ count: 2, optional: false }), groupHeading({ count: 1, optional: true }), groupHeading({ count: 3, optional: true })], ['Dos de estos', 'Opcional: uno de estos', 'Opcional: hasta tres de estos']);
});

// Version 22: «uno o más de estos». Ángela's example: a milanesa with arugula, mash or both, instead of two recipes.
function milanesa({ stock = {}, requirement = 'required', arugulaByState = false } = {}) {
  const tabs = kitchen();
  tabs.Items.push(...table('Items', [
    { id: 'breaded_soy', name: 'Milanesa de soja', kind: 'ingredient', cat: 'protein', unit: 'unit', diet: 'vegan', low: 0, active: true },
    { id: 'arugula', name: 'Rúcula', kind: 'ingredient', cat: 'vegetable', unit: 'unit', market: 'verdulería', diet: 'vegan', low: 0, active: true, track: arugulaByState ? 'state' : '' },
    { id: 'mash', name: 'Puré', kind: 'prep', cat: 'batch', unit: 'unit', diet: 'vegetarian', low: 0, active: true },
  ]).slice(1));
  const amounts = { breaded_soy: 2, arugula: 1, mash: 2, ...stock };
  // Arugula that goes by state has no amount: 1 reads as «hay», 0 as «no hay».
  const byState = itemId => arugulaByState && itemId === 'arugula';
  tabs.Inventory.push(...table('Inventory', Object.entries(amounts).map(([itemId, quantity]) => ({
    itemId, quantity: byState(itemId) ? 0 : quantity, state: byState(itemId) ? (quantity ? 'ok' : 'out') : '', active: true,
  }))).slice(1));
  tabs.Recipes.push(...table('Recipes', [{ id: 'milanesa', name: 'Milanesa con rúcula o puré', active: true }]).slice(1));
  tabs.RecipeItems.push(...table('RecipeItems', [
    { recipeId: 'milanesa', itemId: 'breaded_soy', quantity: 1, requirement: 'required' },
    { recipeId: 'milanesa', itemId: 'arugula', quantity: 0.5, requirement, groupId: 'al_lado', groupRule: 'one_or_more' },
    { recipeId: 'milanesa', itemId: 'mash', quantity: 1, requirement, groupId: 'al_lado', groupRule: 'one_or_more' },
  ]).slice(1));
  return tabs;
}

test('«uno o más de estos» is there with one option on hand, and with none the arugula sends you across the street', () => {
  const both = availability(milanesa(), 'milanesa');
  assert.equal(both.availabilityState, 'available');
  assert.deepEqual(both.alternativeGroups.map(group => [group.groupId, group.groupRule, group.count, group.availableOptions.length]), [['al_lado', 'one_or_more', 1, 2]]);
  assert.equal(availability(milanesa({ stock: { arugula: 0 } }), 'milanesa').availabilityState, 'available', 'the mash is enough');
  const none = availability(milanesa({ stock: { arugula: 0, mash: 0 } }), 'milanesa');
  assert.equal(none.availabilityState, 'greengrocer');
  assert.deepEqual(none.missingAlternativeGroups.map(group => [group.shortfall, group.greengrocer]), [[1, true]]);
});

test('the cook panel takes one or both, never none, and starts on the one on hand when it is the only one', () => {
  const data = appData(milanesa());
  const undecided = panel(data, 'milanesa');
  const [side] = undecided.model.alternativeGroups;
  assert.deepEqual([side.rule, side.min, side.max, side.optional, cookGroupHeading(side)], ['one_or_more', 1, 2, false, 'Elegí uno o más']);
  assert.deepEqual(undecided.initial, { al_lado: [] }, 'both on hand: the person chooses');
  assert.deepEqual(undecided.errors, ['Elegí al menos una opción: Rúcula o Puré.']);

  const both = panel(data, 'milanesa', { al_lado: ['arugula', 'mash'] });
  assert.deepEqual(both.errors, []);
  assert.deepEqual(both.sent, [['breaded_soy', 1], ['arugula', 0.5], ['mash', 1]]);
  assert.deepEqual(panel(data, 'milanesa', { al_lado: ['mash'] }).sent, [['breaded_soy', 1], ['mash', 1]]);
  // A second tick adds to the first: nothing makes room.
  assert.deepEqual(toggleGroupOption(side, ['arugula'], 'mash', true), ['arugula', 'mash']);
  assert.deepEqual(toggleGroupOption(side, ['arugula', 'mash'], 'arugula', false), ['mash']);

  const onlyMash = panel(appData(milanesa({ stock: { arugula: 0 } })), 'milanesa');
  assert.deepEqual(onlyMash.initial, { al_lado: ['mash'] });
  assert.deepEqual(onlyMash.errors, []);

  // The rule is part of what resets the panel.
  const tabs = milanesa();
  tabs.RecipeItems.filter(cells => cells[0] === 'milanesa' && cells.includes('al_lado')).forEach(cells => { cells[cells.indexOf('one_or_more')] = 'one_of'; });
  assert.notEqual(buildCookReviewModel('milanesa', null, appData(tabs)).signature, undecided.model.signature);
});

test('«uno o más» with arugula that goes by state: the mash can be ticked or not, and the arugula is marked after cooking', () => {
  const data = appData(milanesa({ arugulaByState: true }));
  const { model, initial, errors, sent } = panel(data, 'milanesa');
  const [side] = model.alternativeGroups;
  assert.deepEqual(side.options.map(entry => entry.item.id), ['mash']);
  assert.deepEqual([side.min, side.max, cookGroupHeading(side)], [0, 1, 'Elegí hasta uno']);
  assert.deepEqual([initial, errors, sent], [{ al_lado: [] }, [], [['breaded_soy', 1]]], 'only the arugula: nothing more leaves the stock');
  assert.deepEqual(stateItemsToMark(model).map(entry => entry.item.id), ['arugula']);
  assert.deepEqual(panel(data, 'milanesa', { al_lado: ['mash'] }).sent, [['breaded_soy', 1], ['mash', 1]]);
});

test('an optional «uno o más» goes from none to all of them', () => {
  const { model, initial, errors, sent } = panel(appData(milanesa({ requirement: 'optional' })), 'milanesa');
  const [side] = model.alternativeGroups;
  assert.deepEqual([side.min, side.max, side.optional, cookGroupHeading(side)], [0, 2, true, 'Opcional: hasta dos de estos']);
  assert.deepEqual([initial, errors, sent], [{ al_lado: [] }, [], [['breaded_soy', 1]]]);
  assert.deepEqual(toggleGroupOption(side, ['arugula'], 'mash', true), ['arugula', 'mash']);
  assert.equal(availability(milanesa({ requirement: 'optional', stock: { arugula: 0, mash: 0 } }), 'milanesa').availabilityState, 'missing_optional_only');
});

test('«uno o más» reads like «uno de estos» for the diet, and the form saves it again as it is', () => {
  const tabs = milanesa();
  const backend = loadBackend({ tabs });
  const data = backend.get('getBootstrap').data;
  const itemById = new Map(data.items.map(item => [item.id, item]));
  assert.equal(dietLabel(recipeDiet('milanesa', data.recipeItems, itemById)), 'Vegana', 'the arugula alone can be chosen');

  const recipe = data.recipes.find(entry => entry.id === 'milanesa');
  const form = { ...buildEditFormValues(recipe, data.recipeItems), name: 'Milanesa con rúcula y puré' };
  assert.deepEqual(form.recipeItems.map(row => [row.itemId, row.groupRule, row.requirement]), [
    ['breaded_soy', '', 'required'], ['arugula', 'one_or_more', 'required'], ['mash', 'one_or_more', 'required'],
  ]);
  assert.deepEqual(validateRecipeForm(form, data.recipes, itemById, 'milanesa'), []);
  const saved = backend.post('saveRecipe', buildSaveRecipePayload(form, itemById, 'milanesa'));
  assert.equal(saved.ok, true, JSON.stringify(saved.errors));
  assert.deepEqual(backend.rows('RecipeItems').filter(row => row.recipeId === 'milanesa').map(row => row.groupRule), ['', 'one_or_more', 'one_or_more']);

  // A row that joins the group takes the rule; the rule changes for the whole group.
  assert.equal(moveRowToGroup(form.recipeItems, 'breaded_soy', 'al_lado').find(row => row.itemId === 'breaded_soy').groupRule, 'one_or_more');
  assert.deepEqual(updateGroupSettings(form.recipeItems, 'al_lado', { groupRule: 'one_of' }).map(row => row.groupRule), ['', 'one_of', 'one_of']);
  assert.deepEqual(
    [groupHeading({ count: 1, optional: false, orMore: true }), groupHeading({ count: 1, optional: true, orMore: true })],
    ['Uno o más de estos', 'Opcional: uno o más de estos'],
  );
});
