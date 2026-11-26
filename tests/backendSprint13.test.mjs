import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen, loadBackend, row, SCHEMA, table } from './backend/harness.mjs';

// Sprint 13, backend 26: how much one portion is of a food measured in grams or millilitres, so its card moves one
// portion at a time: a kilo of cheese in five portions of 200 g (Ángela, 24/11). One new column in Items, at the end;
// every way of saving a food keeps it, and an edit that does not send it leaves it as it was.

const codes = response => response.errors.map(issue => issue.code);
const read = (backend, id) => backend.get('getBootstrap').data.items.find(candidate => candidate.id === id);
const sheetRow = (backend, id) => backend.rows('Items').find(candidate => candidate.id === id);

function withCheese() {
  const tabs = kitchen();
  tabs.Items.push(row(tabs.Items, { id: 'cheese', name: 'Queso cremoso', kind: 'ingredient', cat: 'dairy', unit: 'g', track: 'measure', container: 'kg', content: 1000, portion: 200, low: 0, active: true }));
  return tabs;
}

test('Items gains portion at the end; a sheet without it gets it from migrateSchema, empty', () => {
  assert.equal(SCHEMA.Items.at(-1), 'portion');
  const tabs = kitchen();
  tabs.Items = table('Items', [{ id: 'egg', name: 'Huevo', kind: 'ingredient', cat: 'protein', unit: 'unit', low: 0, active: true }], SCHEMA.Items.slice(0, -1));
  const backend = loadBackend({ tabs });
  assert.ok(codes(backend.get('getBootstrap')).includes('missing_required_header'), 'until it is migrated, the read says what is missing');
  assert.deepEqual(backend.get('migrateSchema').data.addedHeaders, { Items: ['portion'] });
  assert.equal(backend.spreadsheet.getSheetByName('Items').rows[0].at(-1), 'portion');
  assert.equal(read(backend, 'egg').portion, null);
});

test('the reads give the portion, and none for a food without one', () => {
  const backend = loadBackend({ tabs: withCheese() });
  assert.equal(read(backend, 'cheese').portion, 200);
  assert.equal(read(backend, 'egg').portion, null);
});

test('saveItem keeps the portion: creating, editing it, an edit without it, and taking it away', () => {
  const backend = loadBackend({ tabs: withCheese() });
  const created = backend.post('saveItem', { item: { id: 'mozzarella', name: 'Muzzarella', kind: 'ingredient', cat: 'dairy', unit: 'g', track: 'measure', container: 'kg', content: 1000, portion: 250 } });
  assert.equal(created.ok, true);
  assert.equal(created.data.item.portion, 250);
  assert.equal(sheetRow(backend, 'mozzarella').portion, 250);
  assert.equal(backend.post('saveItem', { originalId: 'cheese', item: { portion: 125 } }).data.item.portion, 125);
  const renamed = backend.post('saveItem', { originalId: 'cheese', item: { name: 'Queso cremoso light' } });
  assert.equal(renamed.data.item.portion, 125, 'an edit that does not send it leaves it');
  assert.equal(sheetRow(backend, 'cheese').portion, 125);
  const cleared = backend.post('saveItem', { originalId: 'cheese', item: { portion: null } });
  assert.equal(cleared.data.item.portion, null);
  assert.equal(sheetRow(backend, 'cheese').portion, '');
});

test('a portion of 0 or less is refused, and the refusal writes nothing', () => {
  const backend = loadBackend({ tabs: withCheese() });
  for (const portion of [0, -50]) {
    const refused = backend.post('saveItem', { originalId: 'cheese', item: { portion, name: 'Otro nombre' } });
    assert.equal(refused.ok, false, String(portion));
    assert.deepEqual(codes(refused), ['invalid_number']);
  }
  assert.equal(backend.post('saveItem', { item: { id: 'zz', name: 'ZZ', kind: 'ingredient', cat: 'other', unit: 'g', track: 'measure', container: 'bag', content: 100, portion: 0 } }).ok, false);
  assert.deepEqual([sheetRow(backend, 'cheese').name, sheetRow(backend, 'cheese').portion], ['Queso cremoso', 200]);
  assert.equal(sheetRow(backend, 'zz'), undefined);
});

test('the older actions keep it too: addItem saves it, updateItem leaves it unless it is sent', () => {
  const backend = loadBackend({ tabs: withCheese() });
  assert.equal(backend.post('addItem', { id: 'yogurt', name: 'Yogur', kind: 'ingredient', cat: 'dairy', unit: 'ml', track: 'measure', container: 'bottle', content: 1000, portion: 200 }).data.item.portion, 200);
  assert.equal(backend.post('updateItem', { originalId: 'cheese', name: 'Queso' }).data.item.portion, 200);
  assert.equal(backend.post('updateItem', { originalId: 'cheese', portion: 100 }).data.item.portion, 100);
  assert.deepEqual(codes(backend.post('updateItem', { originalId: 'cheese', portion: -1 })), ['invalid_number']);
});

test('a portion of 0 or less written by hand reads as none, with a warning', () => {
  const tabs = withCheese();
  tabs.Items.push(row(tabs.Items, { id: 'butter', name: 'Manteca', kind: 'ingredient', cat: 'dairy', unit: 'g', track: 'measure', container: 'package', content: 200, portion: -10, low: 0, active: true }));
  const backend = loadBackend({ tabs });
  const bootstrap = backend.get('getBootstrap');
  assert.equal(bootstrap.data.items.find(item => item.id === 'butter').portion, null);
  assert.ok(bootstrap.errors.some(issue => issue.field === 'portion' && issue.severity === 'warning'));
});
