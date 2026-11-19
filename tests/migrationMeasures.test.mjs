import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { applyChanges, FOODS, invertChanges, planMeasures, rowsOf } from '../scripts/migrations/measures.mjs';

// The migration of Sprint 4 against the kitchen as it was on 19/11 (tests/fixtures/kitchen-before-measures.json).
const BEFORE = JSON.parse(readFileSync(new URL('./fixtures/kitchen-before-measures.json', import.meta.url), 'utf8')).tabs;
const CHANGES = planMeasures(BEFORE);
// Curry comes in through the app's API before the patch, already followed by state: as the API leaves it.
const AFTER = applyChanges(BEFORE, CHANGES);
AFTER.Items.push(AFTER.Items[0].map(column => ({ id: 'curry', name: 'Curry', kind: 'ingredient', cat: 'seasoning', unit: 'unit', active: true, track: 'state', container: 'spice jar', content: '', low: 0, base: false })[column] ?? ''));
AFTER.Inventory.push(AFTER.Inventory[0].map(column => ({ itemId: 'curry', quantity: 0, active: true, state: 'ok' })[column] ?? ''));

const byKey = (values, ...keys) => new Map(rowsOf(values).map(({ values: row }) => [keys.map(key => row[key]).join('::'), row]));
const items = { before: byKey(BEFORE.Items, 'id'), after: byKey(AFTER.Items, 'id') };
const stock = { before: byKey(BEFORE.Inventory, 'itemId'), after: byKey(AFTER.Inventory, 'itemId') };
const recipeRows = { before: byKey(BEFORE.RecipeItems, 'recipeId', 'itemId'), after: byKey(AFTER.RecipeItems, 'recipeId', 'itemId') };
const statusOf = (quantity, low) => (quantity <= 0 ? 'out' : quantity <= low ? 'low' : 'ok');

test('every active food ends counted, measured, by state or as a tool: 22, 10, 25 and 4', () => {
  const active = [...items.after.values()].filter(item => item.active !== false);
  const tally = { count: 0, measure: 0, state: 0, tool: 0 };
  for (const item of active) {
    if (item.kind === 'tool') tally.tool++;
    else tally[item.track]++;
  }
  assert.deepEqual(tally, { count: 22, measure: 10, state: 25, tool: 4 });
  assert.equal(active.length, 61);
  assert.deepEqual(Object.keys(FOODS).sort(), active.map(item => item.id).sort(), 'every food has its decision, and only active ones');
});

test('«Lata de lentejas» is archived in Items and in Inventory, and «Lentejas» counts cans', () => {
  assert.equal(items.after.get('canned_lentils').active, false);
  assert.equal(stock.after.get('canned_lentils').active, false);
  assert.deepEqual([items.after.get('lentils').unit, stock.after.get('lentils').quantity], ['can', 3]);
});

test('measured foods are stored in their measure: stored ÷ content is the old amount, minimum included', () => {
  for (const [id, spec] of Object.entries(FOODS).filter(([, spec]) => spec.track === 'measure')) {
    const before = items.before.get(id);
    const after = items.after.get(id);
    assert.deepEqual([after.unit, after.container, after.content], [spec.unit, spec.container, spec.content], id);
    assert.equal(Math.round((stock.after.get(id).quantity / spec.content) * 1e9) / 1e9, stock.before.get(id).quantity, `${id} stock`);
    assert.equal(Math.round((after.low / spec.content) * 1e9) / 1e9, before.low, `${id} minimum`);
  }
  assert.deepEqual(['pasta', 'milk', 'garlic', 'rice'].map(id => stock.after.get(id).quantity), [1200, 3000, 7, 5.6]);
  assert.deepEqual(['pasta', 'milk', 'garlic', 'rice'].map(id => items.after.get(id).low), [500, 1000, 1, 2]);
});

test('paper towels go from sheets to rolls, minimum included, so they do not sit in Compras', () => {
  assert.deepEqual([items.after.get('paper_towels').unit, stock.after.get('paper_towels').quantity, items.after.get('paper_towels').low], ['roll', 1.9, 0.25]);
});

test('every counted or measured food reads the same before and after: there is, little left or none', () => {
  for (const [id, after] of items.after) {
    if (after.active === false || after.kind === 'tool' || after.track === 'state' || !stock.before.has(id)) continue;
    const before = items.before.get(id);
    assert.equal(statusOf(stock.after.get(id).quantity, after.low), statusOf(stock.before.get(id).quantity, before.low), id);
  }
});

test('foods followed by state start at «hay», keep their old number, and carry their jar', () => {
  for (const [id, spec] of Object.entries(FOODS).filter(([, spec]) => spec.track === 'state')) {
    assert.equal(stock.after.get(id).state, 'ok', id);
    assert.equal(items.after.get(id).container, spec.container, id);
    if (stock.before.has(id)) assert.equal(stock.after.get(id).quantity, stock.before.get(id).quantity, `${id} keeps its number`);
  }
  assert.equal(items.after.get('crushed_red_pepper').container, 'big glass flask', 'ají molido lives in a big jar');
});

test('the 34 recipe rows keep their keys; amounts convert exactly, with one agreed exception', () => {
  assert.deepEqual([...recipeRows.after.keys()], [...recipeRows.before.keys()]);
  assert.equal(recipeRows.after.size, 34);
  for (const [key, after] of recipeRows.after) {
    const before = recipeRows.before.get(key);
    const spec = FOODS[after.itemId];
    const item = items.after.get(after.itemId);
    if (spec.track === 'state' || item.kind === 'tool') {
      assert.deepEqual([after.quantity, after.unit], ['', ''], `${key}: no amount`);
    } else if (spec.track === 'measure') {
      assert.equal(after.unit, spec.unit, key);
      const converted = Math.round((after.quantity / spec.content) * 1e9) / 1e9;
      if (key === 'cereal_pudding::chocolate_cereal') assert.equal(converted, Math.round(1e9 / 3) / 1e9, 'one portion: a third of the jar, where it used 0.3');
      else assert.equal(converted, before.quantity, key);
    } else {
      assert.deepEqual([after.quantity, after.unit], [before.quantity, spec.unit], key);
    }
    assert.notEqual(after.requirement, 'base', key);
    assert.equal(after.groupId, before.groupId, key);
  }
  const amounts = ['creamy_pasta::pasta', 'creamy_pasta::heavy_cream', 'creamy_pasta::grated_cheese', 'butter_pasta::grated_cheese', 'creamy_pasta::garlic', 'pop_corn::popcorn_kernels', 'toast::sliced_bread']
    .map(key => `${recipeRows.after.get(key).quantity} ${recipeRows.after.get(key).unit}`);
  assert.deepEqual(amounts, ['150 g', '150 ml', '17.5 g', '35 g', '1 clove', '1 portion', '2 slice']);
  assert.equal(recipeRows.after.get('avocado_toast::salt').requirement, 'required', 'the salt was «base»');
});

test('names are fixed and nothing else is touched', () => {
  const names = ['grated_cheese', 'red_onion', 'breaded_fish', 'milanesas_de_carne', 'cream_cheese'].map(id => items.after.get(id).name);
  assert.deepEqual(names, ['Queso rallado', 'Cebolla morada', 'Milanesa de pescado', 'Milanesa de carne', 'Queso crema']);
  assert.equal(rowsOf(AFTER.Recipes).find(({ values }) => values.id === 'toast_with_eggs').values.name, 'Tostadas con huevo');
  const touched = new Set(CHANGES.flatMap(change => Object.keys(change.set)));
  assert.deepEqual([...touched].sort(), ['active', 'container', 'content', 'low', 'name', 'quantity', 'requirement', 'state', 'track', 'unit']);
  for (const [id, before] of items.before) assert.equal(items.after.get(id).base, before.base, `${id}: base stays`);
});

test('running the plan on its own result changes nothing', () => {
  assert.deepEqual(planMeasures(applyChanges(BEFORE, CHANGES)), []);
});

test('the rollback puts back every cell the patch changed', () => {
  const rollback = invertChanges(BEFORE, CHANGES);
  assert.equal(rollback.length, CHANGES.length);
  const back = applyChanges(applyChanges(BEFORE, CHANGES), rollback);
  for (const tab of ['Items', 'Inventory', 'Recipes', 'RecipeItems']) {
    const columns = BEFORE[tab][0];
    const project = values => rowsOf(values).map(({ values: row }) => columns.map(column => row[column] ?? ''));
    assert.deepEqual(project(back[tab]), project(BEFORE[tab]), tab);
  }
});
