import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen, loadBackend, table } from './backend/harness.mjs';

// Version 21: a group takes one, two or three of its options (one_of, two_of, three_of), and a whole group can be
// optional: «uno de estos, o ninguno». Version 22 adds one_or_more: «uno o más de estos». saveRecipe checks that a group's rows agree and that it has enough options;
// the reads keep what a hand-typed sheet says and warn about it, and the app goes by the group's first row.

const codes = response => response.errors.map(issue => issue.code);
const STIR_FRY = {
  recipe: { id: 'stir_fry', name: 'Salteado' },
  recipeItems: [
    { itemId: 'pasta', quantity: 1 },
    { itemId: 'onion', quantity: 1, groupId: 'verduras', groupRule: 'two_of' },
    { itemId: 'red_onion', quantity: 1, groupId: 'verduras', groupRule: 'two_of' },
    { itemId: 'cream', quantity: 1, groupId: 'verduras', groupRule: 'two_of' },
    { itemId: 'soy_sauce', quantity: 1, groupId: 'arriba', groupRule: 'one_of', requirement: 'optional' },
    { itemId: 'butter', quantity: 10, groupId: 'arriba', groupRule: 'one_of', requirement: 'optional' },
  ],
};

test('saveRecipe keeps a «two of» group and an optional group, and the reads give them back as saved', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const saved = backend.post('saveRecipe', STIR_FRY);
  assert.equal(saved.ok, true, JSON.stringify(saved.errors));
  assert.deepEqual(saved.data.recipeItems.map(row => [row.itemId, row.groupRule, row.requirement]), [
    ['pasta', '', 'required'],
    ['onion', 'two_of', 'required'],
    ['red_onion', 'two_of', 'required'],
    ['cream', 'two_of', 'required'],
    ['soy_sauce', 'one_of', 'optional'],
    ['butter', 'one_of', 'optional'],
  ]);
  const read = backend.get('getBootstrap');
  assert.deepEqual(
    read.data.recipeItems.filter(row => row.recipeId === 'stir_fry').map(row => [row.itemId, row.groupId, row.groupRule, row.requirement]),
    STIR_FRY.recipeItems.map(row => [row.itemId, row.groupId ?? '', row.groupRule ?? '', row.requirement ?? 'required']),
  );
  assert.deepEqual(read.errors.filter(issue => String(issue.id).startsWith('stir_fry')), [], 'each group has more options than it takes');

  // An edit that changes only the name leaves the groups as they were.
  const renamed = backend.post('saveRecipe', { originalId: 'stir_fry', recipe: { name: 'Salteado de verduras' } });
  assert.equal(renamed.ok, true);
  assert.deepEqual(backend.rows('RecipeItems').filter(row => row.recipeId === 'stir_fry').map(row => row.groupRule), ['', 'two_of', 'two_of', 'two_of', 'one_of', 'one_of']);
});

test('version 22: saveRecipe keeps «uno o más de estos», the reads give it back, and it does not mix with another rule', () => {
  const side = (rule = 'one_or_more') => [
    { itemId: 'onion', quantity: 1, groupId: 'al_lado', groupRule: 'one_or_more' },
    { itemId: 'cream', quantity: 1, groupId: 'al_lado', groupRule: rule },
  ];
  const create = recipeItems => ({ recipe: { id: 'milanesa', name: 'Milanesa con algo al lado' }, recipeItems: [{ itemId: 'egg', quantity: 1 }, ...recipeItems] });
  const backend = loadBackend({ tabs: kitchen() });
  const saved = backend.post('saveRecipe', create(side()));
  assert.equal(saved.ok, true, JSON.stringify(saved.errors));
  assert.deepEqual(saved.data.recipeItems.map(row => [row.itemId, row.groupRule, row.requirement]), [
    ['egg', '', 'required'], ['onion', 'one_or_more', 'required'], ['cream', 'one_or_more', 'required'],
  ]);
  const read = backend.get('getBootstrap');
  assert.deepEqual(read.data.recipeItems.filter(row => row.recipeId === 'milanesa').map(row => row.groupRule), ['', 'one_or_more', 'one_or_more']);
  assert.deepEqual(read.errors.filter(issue => String(issue.id).startsWith('milanesa')), [], 'two options: something to choose');

  // One option is no choice: saved, and the reads warn, as with «uno de estos».
  const single = loadBackend({ tabs: kitchen() });
  assert.equal(single.post('saveRecipe', create(side().slice(0, 1))).ok, true);
  assert.ok(single.get('getBootstrap').errors.some(issue => issue.code === 'group_without_choice' && issue.id === 'milanesa::al_lado'));

  const mixed = loadBackend({ tabs: kitchen() });
  const refused = mixed.post('saveRecipe', create(side('one_of')));
  assert.equal(refused.ok, false);
  assert.ok(codes(refused).includes('invalid_group_rule'), JSON.stringify(refused.errors));
  assert.deepEqual(mixed.writes(), []);
});

test('saveRecipe refuses a group whose rows disagree or that has fewer options than it takes, and writes nothing', () => {
  const group = (rule, ...ids) => ids.map(itemId => ({ itemId, quantity: 1, groupId: 'verduras', groupRule: rule }));
  const create = recipeItems => ({ recipe: { id: 'stir_fry', name: 'Salteado' }, recipeItems: [{ itemId: 'pasta', quantity: 1 }, ...recipeItems] });
  const cases = [
    ['two rules in one group', create([...group('two_of', 'onion', 'red_onion'), ...group('one_of', 'cream')]), 'invalid_group_rule'],
    ['an optional row in a required group', create([...group('one_of', 'onion'), { ...group('one_of', 'red_onion')[0], requirement: 'optional' }]), 'invalid_group_requirement'],
    ['«two of» with one option', create(group('two_of', 'onion')), 'group_too_few_options'],
    ['«three of» with two', create(group('three_of', 'onion', 'red_onion')), 'group_too_few_options'],
    ['a rule that does not exist', create(group('four_of', 'onion', 'red_onion', 'cream')), 'invalid_enum'],
  ];
  for (const [label, payload, code] of cases) {
    const backend = loadBackend({ tabs: kitchen() });
    const response = backend.post('saveRecipe', payload);
    assert.equal(response.ok, false, label);
    assert.ok(codes(response).includes(code), `${label}: ${JSON.stringify(response.errors)}`);
    assert.deepEqual(backend.writes(), [], `${label}: nothing written`);
  }

  // As many options as it takes is no choice at all, but it can be cooked: it is saved, and the reads warn.
  const backend = loadBackend({ tabs: kitchen() });
  assert.equal(backend.post('saveRecipe', create(group('two_of', 'onion', 'red_onion'))).ok, true);
  assert.ok(backend.get('getBootstrap').errors.some(issue => issue.code === 'group_without_choice' && issue.id === 'stir_fry::verduras'));
});

test('the reads keep what a hand-typed sheet says, and warn about groups that disagree or leave nothing to choose', () => {
  const tabs = kitchen();
  tabs.Recipes.push(...table('Recipes', [
    { id: 'salad', name: 'Ensalada', active: true },
    { id: 'old_salad', name: 'Ensalada vieja', active: false },
  ]).slice(1));
  tabs.RecipeItems.push(...table('RecipeItems', [
    { recipeId: 'salad', itemId: 'onion', quantity: 1, requirement: 'required', groupId: 'justo', groupRule: 'two_of' },
    { recipeId: 'salad', itemId: 'red_onion', quantity: 1, requirement: 'required', groupId: 'justo', groupRule: 'two_of' },
    { recipeId: 'salad', itemId: 'egg', quantity: 1, requirement: 'optional', groupId: 'pocas', groupRule: 'three_of' },
    { recipeId: 'salad', itemId: 'cream', quantity: 1, requirement: 'required', groupId: 'pocas', groupRule: 'one_of' },
    { recipeId: 'salad', itemId: 'soy_sauce', quantity: 1, requirement: 'optional', groupId: 'arriba', groupRule: 'one_of' },
    { recipeId: 'salad', itemId: 'butter', quantity: 5, requirement: 'optional', groupId: 'arriba', groupRule: 'one_of' },
    { recipeId: 'old_salad', itemId: 'egg', quantity: 1, requirement: 'required', groupId: 'sola', groupRule: 'one_of' },
  ]).slice(1));
  const read = loadBackend({ tabs }).get('getBootstrap');
  assert.equal(read.ok, true);
  assert.deepEqual(read.errors.filter(issue => String(issue.code).startsWith('group_')).map(issue => `${issue.code} ${issue.id}`).sort(), [
    'group_mismatch salad::pocas',
    'group_mismatch salad::pocas',
    'group_too_few_options salad::pocas',
    'group_without_choice salad::justo',
  ], 'an archived recipe is not reported');
  assert.equal(read.data.recipeItems.filter(row => row.recipeId === 'salad').length, 6, 'every row reads, the optional group too');
  assert.deepEqual(read.errors.filter(issue => issue.severity === 'error'), []);
});
