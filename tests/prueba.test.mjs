import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { backendSchema } from '../scripts/sheets.mjs';
import { runBackend } from '../src/demo/backendCore.ts';
import { freshTabs, startPrueba } from '../src/demo/prueba.ts';
import { loadBackend } from './backend/harness.mjs';

// Sprint 19: a visitor without the key uses the whole app on a copy of Ángela's kitchen, with the backend's own code
// running in their browser, and what they change stays there (Ángela, 19/12).

const SCRIPT_DIR = new URL('../apps-script/', import.meta.url);
const SOURCES = Object.fromEntries(readdirSync(SCRIPT_DIR).filter(name => name.endsWith('.gs')).map(name => [name, readFileSync(new URL(name, SCRIPT_DIR), 'utf8')]));
const COPY = JSON.parse(readFileSync(new URL('../src/demo/kitchen.json', import.meta.url), 'utf8'));
const TABS = ['Items', 'Inventory', 'ItemPrices', 'Recipes', 'RecipeItems'];
const clone = value => JSON.parse(JSON.stringify(value));

// A clock that stands still, so two runs of the backend write the same dates.
function withFixedClock(run) {
  const RealDate = globalThis.Date;
  const FIXED = RealDate.parse('2026-12-19T12:00:00.000Z');
  class FixedDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [FIXED])); }
    static now() { return FIXED; }
  }
  globalThis.Date = FixedDate;
  try { return run(); } finally { globalThis.Date = RealDate; }
}

const TOUR = [
  ['get', 'getBootstrap'],
  ['post', 'updateInventoryItem', { itemId: 'egg', quantity: 6 }],
  ['post', 'saveItem', { item: { id: 'cherry_tomato', name: 'Tomate cherry', kind: 'ingredient', cat: 'vegetable', unit: 'unit', track: 'count' } }],
  ['post', 'saveRecipe', { recipe: { id: 'scrambled_eggs', name: 'Huevos revueltos', servings: 1, time: 10, meal: ['breakfast'] }, recipeItems: [{ itemId: 'egg', quantity: 2, unit: 'unit', requirement: 'required' }] }],
  ['post', 'consumeInventory', { recipeId: 'butter_pasta', consumptions: [{ itemId: 'pasta', quantity: 175, unit: 'g' }, { itemId: 'butter', quantity: 30, unit: 'g' }] }],
  ['post', 'saveItem', { item: { id: 'nope', name: '' } }],
  ['get', 'getBootstrap'],
];

test('the prueba runs the same backend as the tests: the same answers and the same sheet after the five actions', () => {
  const { harness, core } = withFixedClock(() => {
    const harnessBackend = loadBackend({ tabs: clone(COPY.tabs) });
    const coreBackend = runBackend(SOURCES, clone(COPY.tabs));
    const run = backend => TOUR.map(([method, action, payload]) => (method === 'get' ? backend.get(action) : backend.post(action, payload)));
    return { harness: { answers: run(harnessBackend), tabs: harnessBackend.spreadsheet.tabs() }, core: { answers: run(coreBackend), tabs: coreBackend.spreadsheet.tabs() } };
  });
  assert.deepEqual(core.answers, harness.answers);
  assert.deepEqual(core.tabs, harness.tabs);
  assert.deepEqual(core.answers.map(answer => answer.ok), [true, true, true, true, true, false, true], 'the tour saves, cooks, and refuses what it should');
});

function memory() {
  let text = null;
  return { read: () => text, write: value => { text = value; }, clear: () => { text = null; } };
}
const stockOf = (answer, itemId) => answer.data.inventory.find(row => row.itemId === itemId)?.quantity;

test('what the visitor changes stays in their browser, and starting again brings the copy back', () => {
  const storage = memory();
  const first = startPrueba({ sources: SOURCES, copy: COPY, storage });
  assert.equal(stockOf(first.request('getBootstrap', 'GET'), 'egg'), 1, 'the copy has one egg');
  assert.equal(storage.read(), null, 'reading saves nothing');
  assert.equal(first.request('updateInventoryItem', 'POST', { itemId: 'egg', quantity: 6 }).ok, true);
  assert.ok(storage.read(), 'a save is kept');

  const again = startPrueba({ sources: SOURCES, copy: COPY, storage });
  assert.equal(stockOf(again.request('getBootstrap', 'GET'), 'egg'), 6, 'coming back, the visitor finds their kitchen');

  storage.clear();
  const restarted = startPrueba({ sources: SOURCES, copy: COPY, storage });
  assert.equal(stockOf(restarted.request('getBootstrap', 'GET'), 'egg'), 1, 'after «Empezar de nuevo», the copy');
});

test('a kept kitchen whose columns no longer match the copy gives way to the copy', () => {
  const storage = memory();
  const kept = clone(COPY.tabs);
  kept.Inventory[0] = [...kept.Inventory[0], 'oldColumn'];
  storage.write(JSON.stringify({ copiedAt: COPY.copiedAt, tabs: kept }));
  const prueba = startPrueba({ sources: SOURCES, copy: COPY, storage });
  assert.equal(stockOf(prueba.request('getBootstrap', 'GET'), 'egg'), 1);
  storage.write('not json');
  assert.equal(stockOf(startPrueba({ sources: SOURCES, copy: COPY, storage }).request('getBootstrap', 'GET'), 'egg'), 1, 'nor does a broken one break it');
});

test('the due dates move with the age of the copy, so the kitchen does not go off', () => {
  const copiedAt = new Date(COPY.copiedAt);
  const tenDaysLater = new Date(copiedAt.getFullYear(), copiedAt.getMonth(), copiedAt.getDate() + 10, 12);
  const [headers, ...rows] = freshTabs(COPY, tenDaysLater).Inventory;
  const [, ...original] = COPY.tabs.Inventory;
  const due = headers.indexOf('dueDate');
  const dated = original.filter(row => /^\d{4}-\d{2}-\d{2}/.test(String(row[due])));
  assert.ok(dated.length > 0, 'the copy has due dates');
  for (const row of dated) {
    const moved = rows.find(candidate => candidate[0] === row[0])[due];
    const days = (Date.parse(moved) - Date.parse(String(row[due]).slice(0, 10))) / 86_400_000;
    assert.equal(days, 10, `${row[0]}: ${row[due]} → ${moved}`);
  }
  assert.deepEqual(freshTabs(COPY, copiedAt), COPY.tabs, 'on the day of the copy, nothing moves');
});

test('the copy carries only the five tabs, with every column the backend reads', () => {
  assert.deepEqual(Object.keys(COPY), ['copiedAt', 'tabs']);
  assert.deepEqual(Object.keys(COPY.tabs), TABS);
  const schema = backendSchema();
  for (const tab of TABS) {
    const missing = schema[tab].filter(header => !COPY.tabs[tab][0].includes(header));
    assert.deepEqual(missing, [], `${tab} has every column`);
  }
});
