import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { applyAudit, ITEM_RENAMES, JARS, planAudit, RECIPE_RENAMES } from '../scripts/migrations/audit.mjs';
import { rowsOf } from '../scripts/migrations/measures.mjs';
import { buildAvailableRecipes } from '../src/domain/availability.ts';
import { artworkFor, familyOf } from '../src/utils/foodArtwork.ts';
import { loadBackend } from './backend/harness.mjs';

// The audit of 19/11 on the real kitchen of that day (tests/fixtures/kitchen-before-audit.json), whose `before` says
// how the app showed it then. The cleanup changes data, never what the app shows: every food in the same tray with the
// same drawing, every recipe in the same group.

const fixture = JSON.parse(readFileSync(new URL('./fixtures/kitchen-before-audit.json', import.meta.url), 'utf8'));
const plan = planAudit(fixture.tabs);
const migrated = applyAudit(fixture.tabs, plan);
const rows = tab => rowsOf(migrated[tab]).map(({ values }) => values);
const itemId = id => ITEM_RENAMES[id] ?? id;
const recipeId = id => RECIPE_RENAMES[id] ?? id;
// The sheet still has its columns of before (img, taste, base…) and not flavor, which migrateSchema adds first, as in
// every release. Version 20 reads it like that, and after the layout too.
function read(tabs) {
  const backend = loadBackend({ tabs: structuredClone(tabs) });
  assert.equal(backend.get('migrateSchema').ok, true);
  return backend.get('getBootstrap');
}

test('the ids go to English, each with every row that points to it', () => {
  const label = ({ tab, from, to }) => `${tab}: ${from} → ${to}`;
  assert.deepEqual(plan.renames.map(label).sort(), [
    ...Object.entries(ITEM_RENAMES).map(([from, to]) => label({ tab: 'Items', from, to })),
    ...Object.entries(RECIPE_RENAMES).map(([from, to]) => label({ tab: 'Recipes', from, to })),
  ].sort());
  const old = new Set([...Object.keys(ITEM_RENAMES), ...Object.keys(RECIPE_RENAMES)]);
  for (const tab of ['Items', 'Inventory', 'ItemPrices', 'Recipes', 'RecipeItems']) {
    for (const row of rows(tab)) {
      for (const column of ['id', 'itemId', 'recipeId']) assert.equal(old.has(row[column]), false, `${tab} still points to ${row[column]}`);
    }
  }
  assert.equal(rows('RecipeItems').filter(row => row.recipeId === 'rice_with_eggplant').length, 16);
  assert.ok(rows('RecipeItems').some(row => row.recipeId === 'rice_with_eggplant' && row.itemId === 'eggplant'));
  const answer = read(migrated);
  assert.equal(answer.ok, true);
  assert.deepEqual(answer.errors, [], 'no broken reference, nothing to review');
});

test('nothing on screen moves: same tray, same drawing, same group for every recipe', () => {
  const data = read(migrated).data;
  const trays = Object.fromEntries(Object.entries(fixture.before.trays).map(([id, tray]) => [itemId(id), tray]));
  assert.deepEqual(Object.fromEntries(data.items.map(item => [item.id, familyOf(item)])), trays, 'the tray now comes from the category');
  // Every food that had a drawing still has one. Since 24/11 the drawings go by id, one per food; when the atlas was
  // rebuilt that day, each food's picture was compared with the one it had.
  for (const id of Object.keys(fixture.before.drawings)) assert.equal(artworkFor(itemId(id))?.key, itemId(id), `${id} keeps a drawing`);
  // These had none and got theirs on 22/11, with pumpkin, which is butternut_squash since then.
  for (const id of ['eggplant', 'curry']) assert.equal(artworkFor(id)?.key, id);
  const states = Object.fromEntries(Object.entries(fixture.before.states).map(([id, state]) => [recipeId(id), state]));
  assert.deepEqual(Object.fromEntries(buildAvailableRecipes(data).map(entry => [entry.recipe.id, entry.availabilityState])), states);
});

test('what goes by state loses the old unit, minimum and amount, and keeps its state', () => {
  const before = rowsOf(fixture.tabs.Inventory).map(({ values }) => values);
  const items = rows('Items');
  const byState = items.filter(item => item.track === 'state');
  assert.equal(byState.length, 24);
  for (const item of byState) {
    assert.deepEqual([item.unit, item.low], ['unit', 0], item.id);
    const stock = rows('Inventory').find(row => row.itemId === item.id);
    if (!stock) continue;
    assert.equal(stock.quantity, 0, item.id);
    const oldId = Object.keys(ITEM_RENAMES).find(old => ITEM_RENAMES[old] === item.id) ?? item.id;
    assert.equal(stock.state, before.find(row => row.itemId === oldId).state, `${item.id} keeps its state`);
  }
});

test('yerba and coffee are measured in portions of a big jar, start at 0 and ask for more at a quarter jar', () => {
  for (const [id, content] of Object.entries(JARS)) {
    const item = rows('Items').find(row => row.id === id);
    assert.deepEqual([item.track, item.unit, item.container, item.content, item.low], ['measure', 'portion', 'big glass flask', content, content / 4]);
    const stock = rows('Inventory').find(row => row.itemId === id);
    assert.deepEqual([stock.quantity, stock.state], [0, '']);
  }
});

test('the categories follow the aisle, the stock notes join their food and the recipes get their new fields', () => {
  const item = id => rows('Items').find(row => row.id === id);
  assert.deepEqual(['avocado', 'lemon', 'potato', 'butter', 'oil', 'capers', 'walnuts', 'yerba_mate', 'pie_crust'].map(id => item(id).cat),
    ['fruit', 'fruit', 'vegetable', 'dairy', 'oil', 'preserves', 'nuts', 'drink', 'bakery']);
  assert.equal(rows('Items').some(row => ['fat', 'dough', 'pasta'].includes(row.cat)), false);
  assert.equal(item('heavy_cream').notes, 'Intentar la liviana. Las livianas son de 200ml.');
  assert.equal(item('grated_cheese').notes, '175g. Una vez abierto va en la heladera.');

  const recipe = id => rows('Recipes').find(row => row.id === id);
  assert.deepEqual(rows('Recipes').map(row => [row.id, row.difficulty, row.occasion]).slice(0, 3), [['toast', 2, ''], ['toast_with_eggs', 2, ''], ['avocado_toast', 2, '']]);
  assert.equal(recipe('toast').instructions.split('\n').length, 3);
  assert.deepEqual([recipe('rice_with_eggplant').name, recipe('rice_with_eggplant').description, recipe('rice_with_eggplant').difficulty], ['Arroz con berenjena', 'Asada, con milanesa de soja y verduras', '']);
});

test('planning again on the result finds nothing to do', () => {
  assert.deepEqual(planAudit(migrated), { changes: [], renames: [] });
});
