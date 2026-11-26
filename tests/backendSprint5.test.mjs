import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen, loadBackend, table } from './backend/harness.mjs';

// Sprint 5: a recipe and all its ingredients in one request (saveRecipe, version 18), to create it, edit it or
// archive it. Everything is checked before the first write, so a refusal leaves the sheet as it was.

// The test kitchen with salt followed by state, rice measured in portions, and toast's rows apart from each other,
// as in the real sheet: butter_pasta's sit between them (rows 2, 3 and 6).
function recipeKitchen() {
  const tabs = kitchen();
  tabs.Items.push(...table('Items', [
    { id: 'salt', name: 'Sal', kind: 'ingredient', cat: 'seasoning', unit: 'unit', low: 0, active: true, track: 'state' },
    { id: 'rice', name: 'Arroz', kind: 'ingredient', cat: 'carbohydrates', unit: 'portion', low: 2, active: true, track: 'measure', container: 'big glass flask', content: 4 },
  ]).slice(1));
  tabs.Recipes.push(...table('Recipes', [
    { id: 'toast', name: 'Tostadas', description: 'Simples', time: 5, difficulty: 'easy', meal: 'breakfast, aftersnack', occasion: 'quick', instructions: 'Tostar el pan.', active: true },
  ]).slice(1));
  tabs.RecipeItems = table('RecipeItems', [
    { recipeId: 'toast', itemId: 'egg', quantity: 1, unit: 'unit', requirement: 'required' },
    { recipeId: 'toast', itemId: 'butter', quantity: 10, unit: 'g', requirement: 'required' },
    { recipeId: 'butter_pasta', itemId: 'pasta', quantity: 0.3, unit: 'unit', requirement: 'required' },
    { recipeId: 'butter_pasta', itemId: 'butter', quantity: 10, unit: 'g', requirement: 'required' },
    { recipeId: 'toast', itemId: 'pan', requirement: 'required' },
    { recipeId: 'creamy_pasta', itemId: 'pasta', quantity: 0.3, unit: 'unit', requirement: 'required' },
    { recipeId: 'creamy_pasta', itemId: 'cream', quantity: 0.75, unit: 'unit', requirement: 'required' },
    { recipeId: 'egg_twice', itemId: 'egg', quantity: 1, unit: 'unit', requirement: 'required' },
    { recipeId: 'egg_twice', itemId: 'egg', quantity: 2, unit: 'unit', requirement: 'required' },
  ]);
  return tabs;
}

const rowsOf = (backend, recipeId) => backend.rows('RecipeItems').filter(row => row.recipeId === recipeId);
const othersOf = (backend, recipeId) => backend.rows('RecipeItems').filter(row => row.recipeId !== recipeId);
const recipeRow = (backend, id) => backend.rows('Recipes').find(row => row.id === id);
const codes = response => response.errors.map(issue => issue.code);

const NEW_RECIPE = {
  recipe: { id: 'rice_bowl', name: 'Arroz con huevo', servings: '1', time: 20, difficulty: 2, meal: ['lunch', 'dinner'], occasion: ['everyday'], flavor: ['salty', 'umami'], instructions: 'Hervir el arroz.\nFreír el huevo.' },
  recipeItems: [
    { itemId: 'rice', quantity: 1 },
    { itemId: 'egg', quantity: '2', notes: 'fritos' },
    { itemId: 'salt', quantity: 3 },
    { itemId: 'onion', quantity: 1, groupId: 'cebollas' },
    { itemId: 'red_onion', quantity: 0.5, groupId: 'cebollas' },
    { itemId: 'pan', requirement: 'optional' },
  ],
};

test('a new recipe and all its ingredients are saved in one request, the recipe row last', () => {
  const backend = loadBackend({ tabs: recipeKitchen() });
  const before = backend.rows('RecipeItems');
  const response = backend.post('saveRecipe', NEW_RECIPE);
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  // The answer is the recipe as the reads give it: the level and the occasions as text, the flavours as a list.
  assert.deepEqual(response.data.recipe, {
    id: 'rice_bowl', name: 'Arroz con huevo', description: '', servings: 1, time: 20, difficulty: '2', meal: ['lunch', 'dinner'],
    occasion: 'everyday', flavor: ['salty', 'umami'], instructions: 'Hervir el arroz.\nFreír el huevo.', notes: '', active: true, img: '',
    // Version 25: what it leaves to keep, nothing here.
    yieldItemId: '', yieldQuantity: null,
  });
  // Amounts in each food's own unit; what goes by state and the tools carry none; a group is «one of».
  assert.deepEqual(response.data.recipeItems.map(row => [row.itemId, row.quantity, row.requirement, row.groupId, row.groupRule, row.notes]), [
    ['rice', 1, 'required', '', '', ''],
    ['egg', 2, 'required', '', '', 'fritos'],
    ['salt', null, 'required', '', '', ''],
    ['onion', 1, 'required', 'cebollas', 'one_of', ''],
    ['red_onion', 0.5, 'required', 'cebollas', 'one_of', ''],
    ['pan', null, 'optional', '', '', ''],
  ]);
  assert.deepEqual(backend.rows('RecipeItems').slice(0, before.length), before, 'the rows already there stay as they were');
  assert.deepEqual(rowsOf(backend, 'rice_bowl').map(row => [row.itemId, row.quantity]), [
    ['rice', 1], ['egg', 2], ['salt', ''], ['onion', 1], ['red_onion', 0.5], ['pan', ''],
  ]);
  assert.deepEqual([recipeRow(backend, 'rice_bowl').difficulty, recipeRow(backend, 'rice_bowl').occasion, recipeRow(backend, 'rice_bowl').flavor], [2, 'everyday', 'salty, umami']);
  assert.equal(recipeRow(backend, 'rice_bowl').meal, 'lunch, dinner');
  // The six rows go in one write, before the recipe row.
  assert.deepEqual(backend.writes().map(entry => [entry.sheet, entry.op, entry.numRows]), [['RecipeItems', 'setValues', 6], ['Recipes', 'appendRow', 1]]);
  const bootstrap = backend.get('getBootstrap');
  assert.deepEqual(bootstrap.errors.map(issue => issue.code), ['duplicate_relation'], 'only the repeated egg of egg_twice, as before');
  assert.equal(bootstrap.data.recipeItems.filter(row => row.recipeId === 'rice_bowl').length, 6);
});

test('a resend after a cut in the middle converges: the rows it left are replaced, not added twice', () => {
  const tabs = recipeKitchen();
  // What a first try could leave if the connection dropped after the rows and before the recipe row.
  tabs.RecipeItems.push(...table('RecipeItems', [
    { recipeId: 'rice_bowl', itemId: 'rice', quantity: 1, unit: 'portion', requirement: 'required' },
    { recipeId: 'rice_bowl', itemId: 'egg', quantity: 2, unit: 'unit', requirement: 'required' },
  ]).slice(1));
  const backend = loadBackend({ tabs });
  const response = backend.post('saveRecipe', NEW_RECIPE);
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.deepEqual(rowsOf(backend, 'rice_bowl').map(row => row.itemId), ['rice', 'egg', 'salt', 'onion', 'red_onion', 'pan']);
  assert.equal(backend.rows('Recipes').filter(row => row.id === 'rice_bowl').length, 1);
  // Sent again once the recipe exists, it is refused: creating never overwrites.
  const again = backend.post('saveRecipe', NEW_RECIPE);
  assert.deepEqual([again.ok, codes(again)], [false, ['duplicate_id']]);
});

test('every refusal names the problem and leaves the sheet untouched', () => {
  const create = (recipe, recipeItems) => ({ recipe: { id: 'rice_bowl', name: 'Arroz con huevo', ...recipe }, recipeItems });
  const egg = { itemId: 'egg', quantity: 1 };
  const cases = [
    ['an id that exists', create({ id: 'toast' }, [egg]), 'duplicate_id'],
    ['no name', create({ name: ' ' }, [egg]), 'missing_required_field'],
    ['no ingredients', create({}, []), 'missing_required_field'],
    ['the same food twice', create({}, [egg, { itemId: 'egg', quantity: 2 }]), 'duplicate_relation'],
    ['a food that does not exist, next to a good one', create({}, [egg, { itemId: 'tofu', quantity: 1 }]), 'broken_reference'],
    ['a unit that is not the food’s', create({}, [{ itemId: 'butter', quantity: 1, unit: 'unit' }]), 'unit_mismatch'],
    ['an ingredient without its amount', create({}, [{ itemId: 'rice' }]), 'missing_required_field'],
    ['an amount of 0', create({}, [{ itemId: 'rice', quantity: 0 }]), 'invalid_number'],
    ['an amount that is not a number', create({}, [{ itemId: 'rice', quantity: 'un poco' }]), 'invalid_number'],
    ['a negative amount', create({}, [{ itemId: 'rice', quantity: -1 }]), 'invalid_number'],
    ['the old «base»', create({}, [{ itemId: 'egg', quantity: 1, requirement: 'base' }]), 'invalid_enum'],
    // Since version 21 a whole group can be optional; one optional row in a required group is still a mix-up.
    ['an optional row in a required group', create({}, [{ itemId: 'onion', quantity: 1, groupId: 'cebollas', requirement: 'optional' }, { itemId: 'red_onion', quantity: 1, groupId: 'cebollas' }]), 'invalid_group_requirement'],
    ['negative minutes', create({ time: -5 }, [egg]), 'invalid_number'],
    ['editing a recipe that does not exist', { originalId: 'nope', recipe: { name: 'X' } }, 'missing_recipe'],
    ['renaming a recipe’s id', { originalId: 'toast', recipe: { id: 'tostadas' } }, 'id_change_unsupported'],
    ['an edit that leaves no ingredients', { originalId: 'toast', recipeItems: [] }, 'missing_required_field'],
    ['an edit that empties the name', { originalId: 'toast', recipe: { name: '' } }, 'missing_required_field'],
  ];
  for (const [label, payload, code] of cases) {
    const backend = loadBackend({ tabs: recipeKitchen() });
    const response = backend.post('saveRecipe', payload);
    assert.equal(response.ok, false, label);
    assert.ok(codes(response).includes(code), `${label}: ${JSON.stringify(response.errors)}`);
    assert.deepEqual(backend.writes(), [], `${label}: nothing written`);
  }
});

test('an edit rewrites the recipe’s rows where they are, adds the new ones at the end and removes the ones left over', () => {
  // Shrinking: toast's rows are 2, 3 and 6; the rows of the other recipes must not change a cell.
  let backend = loadBackend({ tabs: recipeKitchen() });
  const others = othersOf(backend, 'toast');
  let response = backend.post('saveRecipe', { originalId: 'toast', recipeItems: [{ itemId: 'butter', quantity: 5 }] });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.deepEqual(rowsOf(backend, 'toast').map(row => [row.itemId, row.quantity]), [['butter', 5]]);
  assert.equal(backend.rows('RecipeItems')[0].itemId, 'butter', 'the first row stays where it was');
  assert.deepEqual(othersOf(backend, 'toast'), others);
  assert.deepEqual(backend.writes().filter(entry => entry.op === 'deleteRows').map(entry => [entry.row, entry.numRows]), [[6, 1], [3, 1]], 'from the bottom up');

  // Growing: the three rows rewritten in place, two more at the end.
  backend = loadBackend({ tabs: recipeKitchen() });
  response = backend.post('saveRecipe', {
    originalId: 'toast',
    recipeItems: [{ itemId: 'egg', quantity: 2 }, { itemId: 'butter', quantity: 10 }, { itemId: 'pan' }, { itemId: 'salt' }, { itemId: 'rice', quantity: 1, requirement: 'optional' }],
  });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  const all = backend.rows('RecipeItems');
  assert.deepEqual([0, 1, 4].map(index => [all[index].itemId, all[index].quantity]), [['egg', 2], ['butter', 10], ['pan', '']], 'rows 2, 3 and 6 rewritten in place');
  assert.deepEqual(all.slice(-2).map(row => [row.recipeId, row.itemId, row.requirement]), [['toast', 'salt', 'required'], ['toast', 'rice', 'optional']]);
  assert.deepEqual(othersOf(backend, 'toast'), others);
  assert.equal(backend.writes().some(entry => entry.op === 'deleteRows'), false);
  assert.deepEqual(response.data.recipeItems.map(row => row.itemId), ['egg', 'butter', 'pan', 'salt', 'rice']);
});

test('an edit changes only what it sends: the name alone leaves the other columns and the rows alone', () => {
  const backend = loadBackend({ tabs: recipeKitchen() });
  const rowsBefore = backend.rows('RecipeItems');
  const before = recipeRow(backend, 'toast');
  const response = backend.post('saveRecipe', { originalId: 'toast', recipe: { id: 'toast', name: 'Tostadas ricas' } });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.deepEqual(recipeRow(backend, 'toast'), { ...before, name: 'Tostadas ricas' });
  assert.deepEqual(backend.rows('RecipeItems'), rowsBefore);
  assert.equal(response.data.recipe.name, 'Tostadas ricas');
  assert.equal(response.data.recipe.time, 5);
  assert.deepEqual(response.data.recipe.meal, ['breakfast', 'aftersnack']);
  assert.equal(response.data.recipeItems, null, 'rows not sent, rows not touched');
  assert.deepEqual(backend.writes().map(entry => entry.sheet), ['Recipes']);
});

test('archiving changes only «active»; the rows of an archived recipe raise no warnings, and restoring brings it back', () => {
  const backend = loadBackend({ tabs: recipeKitchen() });
  const rowsBefore = backend.rows('RecipeItems');
  const archived = backend.post('saveRecipe', { originalId: 'butter_pasta', recipe: { active: false } });
  assert.equal(archived.ok, true, JSON.stringify(archived.errors));
  assert.equal(archived.data.recipe.active, false);
  assert.equal(archived.data.recipe.name, 'Fideos con manteca');
  assert.equal(recipeRow(backend, 'butter_pasta').active, false);
  assert.deepEqual(backend.rows('RecipeItems'), rowsBefore);
  const bootstrap = backend.get('getBootstrap');
  assert.deepEqual(bootstrap.errors.filter(issue => String(issue.id).startsWith('butter_pasta')), [], 'archiving is not a problem to report');
  assert.equal(bootstrap.data.recipes.find(recipe => recipe.id === 'butter_pasta').active, false);
  const restored = backend.post('saveRecipe', { originalId: 'butter_pasta', recipe: { active: true } });
  assert.equal(restored.ok, true, JSON.stringify(restored.errors));
  assert.equal(recipeRow(backend, 'butter_pasta').active, true);
});

test('rows are found by their recipeId cell: a broken row of the recipe is replaced, one of another recipe does not stop the save (E17)', () => {
  const tabs = recipeKitchen();
  tabs.RecipeItems.push(...table('RecipeItems', [
    { recipeId: 'toast', itemId: 'salt', quantity: 'mucho', requirement: 'required' },
    { recipeId: 'butter_pasta', itemId: 'salt', quantity: 'poco', requirement: 'required' },
  ]).slice(1));
  const backend = loadBackend({ tabs });
  const read = backend.get('getBootstrap');
  assert.equal(read.data.recipeItems.some(row => row.itemId === 'salt'), false, 'the reads skip both rows');
  const response = backend.post('saveRecipe', { originalId: 'toast', recipeItems: [{ itemId: 'egg', quantity: 1 }] });
  assert.equal(response.ok, true, JSON.stringify(response.errors));
  assert.deepEqual(rowsOf(backend, 'toast').map(row => row.itemId), ['egg']);
  assert.equal(rowsOf(backend, 'butter_pasta').find(row => row.itemId === 'salt').quantity, 'poco');
});

test('saveRecipe saves under the lock, and needs the key like every save', () => {
  const backend = loadBackend({ tabs: recipeKitchen() });
  assert.equal(backend.post('saveRecipe', NEW_RECIPE).ok, true);
  assert.equal(backend.lock.writesWithoutLock, 0);
  assert.ok(backend.lock.writesWhileHeld > 0);

  const guarded = loadBackend({ tabs: recipeKitchen(), properties: { SPREADSHEET_ID: 'sheet-under-test', WRITE_KEY: 'llave' } });
  const refused = guarded.post('saveRecipe', NEW_RECIPE);
  assert.deepEqual([refused.ok, codes(refused)], [false, ['unauthorized']]);
  assert.deepEqual(guarded.writes(), []);
  assert.equal(guarded.post('saveRecipe', NEW_RECIPE, { key: 'llave' }).ok, true);
});
