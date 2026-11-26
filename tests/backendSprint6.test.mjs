import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { kitchen, loadBackend } from './backend/harness.mjs';

// Sprint 6, backend 20 (docs/AUDITORIA_PLANILLA.md): img, taste, base, the stock notes, currency and the recipe-row
// unit are no columns any more; recipes gain flavor, a level from 1 to 5 and occasions as a list. The version reads
// the sheet with and without the old columns, and answers the dropped fields with neutral values for tabs of the app
// opened before it.

const before = JSON.parse(readFileSync(new URL('./fixtures/kitchen-before-audit.json', import.meta.url), 'utf8')).tabs;

test('the sheet as it was, with its old columns and without flavor, reads whole once migrateSchema adds flavor', () => {
  const backend = loadBackend({ tabs: structuredClone(before) });
  const first = backend.get('getBootstrap');
  assert.ok(first.errors.some(issue => issue.code === 'missing_required_header' && issue.field === 'flavor'), 'flavor comes first, as in every release');

  const migrated = backend.get('migrateSchema');
  assert.equal(migrated.ok, true);
  // Since version 25 it also adds what a recipe leaves to keep, and since version 26 the portion of a food.
  assert.deepEqual(migrated.data.addedHeaders, { Items: ['portion'], Recipes: ['flavor', 'yieldItemId', 'yieldQuantity'] });
  const read = backend.get('getBootstrap');
  assert.equal(read.ok, true);
  assert.deepEqual(read.errors.filter(issue => issue.severity === 'error'), []);
  const rows = tab => before[tab].length - 1;
  assert.deepEqual(
    Object.fromEntries(Object.entries(read.data).map(([key, list]) => [key, list.length])),
    { items: rows('Items'), inventory: rows('Inventory'), itemPrices: rows('ItemPrices'), recipes: rows('Recipes'), recipeItems: rows('RecipeItems') },
    'every row of every tab',
  );
  // What tabs of before version 20 still read: neutral, never undefined.
  const egg = read.data.items.find(item => item.id === 'egg');
  assert.deepEqual([egg.img, egg.taste, egg.base], ['', [], false]);
  assert.equal(read.data.inventory.find(row => row.itemId === 'egg').notes, '');
  assert.equal(read.data.itemPrices[0].currency, 'ARS');
  assert.equal(read.data.recipes[0].img, '');
  assert.equal(read.data.recipeItems[0].unit, '');
  // The level and the occasions come as the sheet's text.
  assert.deepEqual([read.data.recipes[0].difficulty, read.data.recipes[0].occasion, read.data.recipes[0].flavor], ['easy', 'quick', []]);
});

test('the sheet laid out for version 20 reads the same, and saves write no retired column', () => {
  const backend = loadBackend({ tabs: kitchen() });
  assert.equal(backend.get('getBootstrap').ok, true);
  assert.equal(backend.post('addItem', { id: 'carrot', name: 'Zanahoria', kind: 'ingredient', cat: 'vegetable', unit: 'unit', img: '🥕', taste: ['sweet'], base: true }).ok, true);
  assert.deepEqual(Object.keys(backend.rows('Items').find(row => row.id === 'carrot')).filter(column => ['img', 'taste', 'base'].includes(column)), []);
  const saved = backend.post('updateInventoryItem', { itemId: 'egg', quantity: 10, notes: 'una nota de antes' });
  assert.equal(saved.ok, true);
  assert.equal(saved.data.inventoryItem.notes, '');
  const price = backend.post('upsertItemPrice', { itemId: 'egg', market: 'coto', price: 1500, quantity: 12, currency: 'USD' });
  assert.equal(price.ok, true);
  assert.equal(backend.rows('ItemPrices')[0].price, 1500);
});

test('saveRecipe takes a level from 1 to 5, occasions and flavours; old words still arrive from old tabs', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const edit = recipe => backend.post('saveRecipe', { originalId: 'butter_pasta', recipe });
  const row = () => backend.rows('Recipes').find(entry => entry.id === 'butter_pasta');

  let answer = edit({ difficulty: 4, occasion: ['everyday', 'to_go'], flavor: ['salty', 'umami'] });
  assert.equal(answer.ok, true, JSON.stringify(answer.errors));
  assert.deepEqual([row().difficulty, row().occasion, row().flavor], [4, 'everyday, to_go', 'salty, umami']);
  assert.deepEqual([answer.data.recipe.difficulty, answer.data.recipe.occasion, answer.data.recipe.flavor], ['4', 'everyday, to_go', ['salty', 'umami']]);

  // A tab opened before version 20 sends «easy» and «quick»: read as level 2, and the occasion that is gone dropped.
  answer = edit({ difficulty: 'easy', occasion: 'quick, regular' });
  assert.equal(answer.ok, true, JSON.stringify(answer.errors));
  assert.deepEqual([row().difficulty, row().occasion], [2, '']);

  for (const [recipe, code] of [[{ difficulty: 6 }, 'invalid_number'], [{ difficulty: 'mucha' }, 'invalid_number'], [{ flavor: ['crunchy'] }, 'invalid_enum']]) {
    backend.clearWrites();
    const refused = edit(recipe);
    assert.equal(refused.ok, false, JSON.stringify(recipe));
    assert.equal(refused.errors[0].code, code);
    assert.deepEqual(backend.writes(), []);
  }
  assert.equal(edit({ difficulty: '' }).ok, true, 'and it can stay unchosen');
  assert.equal(row().difficulty, '');
});
