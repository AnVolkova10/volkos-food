import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edit, kitchen, loadBackend, table } from './backend/harness.mjs';

// Sprint 4: how each food is followed (counted, measured or by state), the state of the stock, and the columns
// that carry them. Everything here is additive: rows without the new cells read exactly as before.

const OLD_ITEMS_HEADERS = ['id', 'name', 'kind', 'cat', 'unit', 'img', 'market', 'storage', 'diet', 'taste', 'base', 'low', 'notes', 'active'];
const OLD_INVENTORY_HEADERS = ['itemId', 'quantity', 'dueDate', 'notes', 'updatedAt', 'active'];

// The test kitchen with salt followed by state and pasta measured in grams, in packages of 500 g.
function measuredKitchen() {
  const tabs = kitchen();
  tabs.Items.push(...table('Items', [
    { id: 'salt', name: 'Sal', kind: 'ingredient', cat: 'seasoning', unit: 'unit', base: true, low: 0, active: true, track: 'state' },
    { id: 'rice', name: 'Arroz', kind: 'ingredient', cat: 'carbohydrates', unit: 'portion', low: 2, active: true, track: 'measure', container: 'big glass flask', content: 4 },
  ]).slice(1));
  tabs.Inventory.push(...table('Inventory', [
    { itemId: 'salt', quantity: 1300, active: true, state: 'ok' },
    { itemId: 'rice', quantity: 5.6, active: true },
  ]).slice(1));
  return tabs;
}

test('the new columns come back on every food and stock row, empty when the sheet has nothing in them', () => {
  const bootstrap = loadBackend({ tabs: measuredKitchen() }).get('getBootstrap');
  assert.equal(bootstrap.ok, true);
  const byId = Object.fromEntries(bootstrap.data.items.map(item => [item.id, item]));
  assert.deepEqual([byId.egg.track, byId.egg.container, byId.egg.content], ['', '', null]);
  assert.deepEqual([byId.salt.track, byId.rice.track, byId.rice.container, byId.rice.content], ['state', 'measure', 'big glass flask', 4]);
  const stock = Object.fromEntries(bootstrap.data.inventory.map(row => [row.itemId, row]));
  assert.equal(stock.salt.state, 'ok');
  assert.equal(stock.rice.state, '');
  assert.equal(stock.rice.quantity, 5.6, 'measured stock is stored in its measure');
  // The test kitchen repeats the egg of egg_twice on purpose; nothing else is reported.
  assert.deepEqual(bootstrap.errors.map(issue => issue.code), ['duplicate_relation']);
});

test('a wrong track or a measure without container size never hides the food: a warning, and it is counted', () => {
  const tabs = measuredKitchen();
  edit(tabs.Items, { id: 'egg' }, { track: 'weighed' });
  edit(tabs.Items, { id: 'rice' }, { content: '' });
  edit(tabs.Inventory, { itemId: 'salt' }, { state: 'mucho' });
  const bootstrap = loadBackend({ tabs }).get('getBootstrap');
  assert.equal(bootstrap.ok, true);
  const byId = Object.fromEntries(bootstrap.data.items.map(item => [item.id, item]));
  assert.equal(byId.egg.track, '');
  assert.equal(byId.rice.track, 'measure');
  assert.equal(bootstrap.data.inventory.find(row => row.itemId === 'salt').state, '');
  const codes = bootstrap.errors.filter(issue => issue.code !== 'duplicate_relation').map(issue => `${issue.severity}:${issue.field}:${issue.code}`).sort();
  assert.deepEqual(codes, ['warning:content:missing_content', 'warning:state:invalid_enum', 'warning:track:invalid_enum']);
});

test('migrateSchema adds the new columns at the end, and only then do the reads see the foods', () => {
  const tabs = kitchen();
  tabs.Items = table('Items', [{ id: 'egg', name: 'Huevo', kind: 'ingredient', cat: 'protein', unit: 'unit', active: true }], OLD_ITEMS_HEADERS);
  tabs.Inventory = table('Inventory', [{ itemId: 'egg', quantity: 22, active: true }], OLD_INVENTORY_HEADERS);
  tabs.RecipeItems = table('RecipeItems', []);
  const backend = loadBackend({ tabs });

  const before = backend.get('getBootstrap');
  assert.deepEqual(before.data.items, [], 'a missing header stops the tab');
  assert.ok(before.errors.some(issue => issue.code === 'missing_required_header' && issue.field === 'track'));

  const migrated = backend.get('migrateSchema');
  assert.equal(migrated.ok, true);
  // Since version 26 the migration also adds portion, after them.
  assert.deepEqual(migrated.data.addedHeaders, { Items: ['track', 'container', 'content', 'portion'], Inventory: ['state'] });
  assert.deepEqual(backend.spreadsheet.getSheetByName('Items').rows[0], [...OLD_ITEMS_HEADERS, 'track', 'container', 'content', 'portion']);

  const after = backend.get('getBootstrap');
  assert.deepEqual(after.errors, []);
  assert.equal(after.data.items[0].track, '');
  assert.equal(after.data.inventory[0].quantity, 22);
});

test('addItem saves how a food is followed, and refuses a measure without the size of its container', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const saved = backend.post('addItem', { id: 'milk', name: 'Leche', kind: 'ingredient', cat: 'dairy', unit: 'ml', track: 'measure', container: 'carton', content: '1000' });
  assert.equal(saved.ok, true, JSON.stringify(saved.errors));
  assert.deepEqual([saved.data.item.track, saved.data.item.container, saved.data.item.content], ['measure', 'carton', 1000]);
  const row = backend.rows('Items').find(entry => entry.id === 'milk');
  assert.deepEqual([row.track, row.container, row.content], ['measure', 'carton', 1000]);

  const refusals = [
    [{ track: 'measure', container: 'carton' }, 'content'],
    [{ track: 'measure', content: 0 }, 'content'],
    [{ track: 'weighed' }, 'track'],
    [{ content: -1 }, 'content'],
  ];
  for (const [extra, field] of refusals) {
    const response = backend.post('addItem', { id: `x_${field}_${Object.keys(extra).length}`, name: 'X', kind: 'ingredient', cat: 'other', unit: 'g', ...extra });
    assert.equal(response.ok, false, JSON.stringify(extra));
    assert.equal(response.errors[0].field, field, JSON.stringify(extra));
  }
  assert.equal(backend.rows('Items').filter(entry => entry.id.startsWith('x_')).length, 0);
});

test('updateItem changes only the measure fields it gets, and checks them against what stays', () => {
  const backend = loadBackend({ tabs: measuredKitchen() });
  const moved = backend.post('updateItem', { originalId: 'rice', content: 5 });
  assert.equal(moved.ok, true, JSON.stringify(moved.errors));
  assert.deepEqual([moved.data.item.track, moved.data.item.container, moved.data.item.content, moved.data.item.unit], ['measure', 'big glass flask', 5, 'portion']);

  const refused = backend.post('updateItem', { originalId: 'egg', track: 'measure' });
  assert.equal(refused.ok, false, 'measured without a container size');
  assert.equal(refused.errors[0].field, 'content');

  const byState = backend.post('updateItem', { originalId: 'egg', track: 'state', container: 'spice jar' });
  assert.equal(byState.ok, true, JSON.stringify(byState.errors));
  const row = backend.rows('Items').find(entry => entry.id === 'egg');
  assert.deepEqual([row.track, row.container, row.name, row.low], ['state', 'spice jar', 'Huevo', 5]);
});

test('updateInventoryItem saves a state alone and leaves the amount as it was', () => {
  const backend = loadBackend({ tabs: measuredKitchen() });
  const low = backend.post('updateInventoryItem', { itemId: 'salt', state: 'low' });
  assert.equal(low.ok, true, JSON.stringify(low.errors));
  assert.deepEqual([low.data.inventoryItem.state, low.data.inventoryItem.quantity], ['low', 1300]);
  const row = backend.rows('Inventory').find(entry => entry.itemId === 'salt');
  assert.deepEqual([row.state, row.quantity], ['low', 1300]);

  // A new row for something followed by state starts at 0, with its state.
  const created = backend.post('updateInventoryItem', { itemId: 'cooked_lentils', state: 'ok' });
  assert.equal(created.ok, true, JSON.stringify(created.errors));
  assert.deepEqual([created.data.inventoryItem.state, created.data.inventoryItem.quantity], ['ok', 0]);

  // An amount alone keeps the state, and the answer carries it.
  const amount = backend.post('updateInventoryItem', { itemId: 'salt', quantity: 900 });
  assert.deepEqual([amount.data.inventoryItem.state, amount.data.inventoryItem.quantity], ['low', 900]);

  for (const payload of [{ itemId: 'salt', state: 'poco' }, { itemId: 'salt', state: '' }, { itemId: 'salt' }, { itemId: 'salt', state: 'ok', quantity: -1 }]) {
    const refused = backend.post('updateInventoryItem', payload);
    assert.equal(refused.ok, false, JSON.stringify(payload));
  }
  assert.equal(backend.rows('Inventory').find(entry => entry.itemId === 'salt').state, 'low', 'the refusals wrote nothing');
});

test('consumeInventory refuses a food followed by state, and then writes nothing', () => {
  const backend = loadBackend({ tabs: measuredKitchen() });
  backend.clearWrites();
  const response = backend.post('consumeInventory', { recipeId: 'x', consumptions: [{ itemId: 'egg', quantity: 1 }, { itemId: 'salt', quantity: 1 }] });
  assert.equal(response.ok, false);
  assert.deepEqual(response.errors.map(issue => issue.code), ['not_deductible']);
  assert.deepEqual(backend.writes(), []);

  // A measured food is deducted in its measure: exact, with no container in between.
  const rice = backend.post('consumeInventory', { recipeId: 'x', consumptions: [{ itemId: 'rice', quantity: 1, unit: 'portion' }] });
  assert.equal(rice.ok, true, JSON.stringify(rice.errors));
  assert.equal(backend.rows('Inventory').find(entry => entry.itemId === 'rice').quantity, 4.6);
});

// Saved with saveRecipe since version 19, which replaced addRecipeItem.
test('a recipe row of a food followed by state goes without amount or unit; a measured one takes its measure', () => {
  const backend = loadBackend({ tabs: measuredKitchen() });
  const saved = backend.post('saveRecipe', { originalId: 'egg_twice', recipeItems: [{ itemId: 'egg', quantity: 3 }, { itemId: 'salt', quantity: 2, unit: 'g' }, { itemId: 'rice', quantity: 1 }] });
  assert.equal(saved.ok, true, JSON.stringify(saved.errors));
  const byId = Object.fromEntries(saved.data.recipeItems.map(row => [row.itemId, row]));
  assert.equal(byId.salt.quantity, null, 'what goes by state carries no amount');
  assert.equal(byId.rice.quantity, 1, 'in portions, the unit of the food: since version 20 the rows carry no unit');

  const wrong = backend.post('saveRecipe', { originalId: 'butter_pasta', recipeItems: [{ itemId: 'rice', quantity: 0.25, unit: 'big glass flask' }] });
  assert.equal(wrong.ok, false);
  assert.equal(wrong.errors[0].code, 'unit_mismatch');
});

test('an archived row of an archived food reads clean; an active row of one still warns', () => {
  const tabs = kitchen();
  tabs.Items.find(row => row[0] === 'cream')[13] = false;
  tabs.Inventory.find(row => row[0] === 'cream')[5] = false;
  const clean = loadBackend({ tabs }).get('getBootstrap');
  assert.equal(clean.errors.filter(issue => issue.tab === 'Inventory').length, 0);
  tabs.Inventory.find(row => row[0] === 'cream')[5] = true;
  const warned = loadBackend({ tabs }).get('getBootstrap');
  assert.deepEqual(warned.errors.filter(issue => issue.tab === 'Inventory').map(issue => issue.code), ['inactive_reference']);
});
