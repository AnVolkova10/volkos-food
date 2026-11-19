import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deploymentIdFromEnv, diffBackups, maskIds, writeKeyFrom, WRITES } from '../scripts/release-backend.mjs';
import { kitchen, loadBackend } from './backend/harness.mjs';

const tabs = overrides => ({
  Items: [['id', 'name', 'low'], ['egg', 'Huevo', 6], ['rice', 'Arroz', 1]],
  Inventory: [['itemId', 'quantity'], ['egg', 12]],
  ItemPrices: [['itemId', 'market', 'price'], ['egg', 'coto', 100], ['egg', 'dia', 90]],
  Recipes: [['id', 'name']],
  RecipeItems: [['recipeId', 'itemId', 'quantity']],
  ...overrides,
});

test('two equal backups have no changes', () => {
  assert.deepEqual(diffBackups(tabs(), tabs()), { Items: [], Inventory: [], ItemPrices: [], Recipes: [], RecipeItems: [] });
});

test('rows are matched by their key columns, not by position', () => {
  const after = tabs({
    Items: [['id', 'name', 'low'], ['rice', 'Arroz', 2], ['zz_prueba', 'ZZ', 1]],
    ItemPrices: [['itemId', 'market', 'price'], ['egg', 'dia', 90], ['egg', 'coto', 120]],
  });
  const changes = diffBackups(tabs(), after);
  assert.deepEqual(changes.Items, ['~ rice low: 1 -> 2', '+ zz_prueba', '- egg']);
  assert.deepEqual(changes.ItemPrices, ['~ egg | coto price: 100 -> 120']);
  assert.deepEqual(changes.Inventory, []);
});

test('repeated keys and header changes show up', () => {
  const after = tabs({
    Inventory: [['itemId', 'quantity', 'notes'], ['egg', 12, ''], ['egg', 3, '']],
  });
  assert.deepEqual(diffBackups(tabs(), after).Inventory, [
    'headers: ["itemId","quantity"] -> ["itemId","quantity","notes"]',
    '~ egg notes: undefined -> ""',
    '+ egg #2',
  ]);
});

test('ids never reach the output', () => {
  const id = 'AKfycbx1234567890abcdefghijklmnopqrstuvwxyz_-';
  assert.equal(maskIds(`app deployment ${id} -> version 12`), 'app deployment <id> -> version 12');
  assert.equal(maskIds('getBootstrap: ok=true items=61'), 'getBootstrap: ok=true items=61');
});

test('the write key comes from the environment first, then from .env.release', () => {
  assert.equal(writeKeyFrom({ BACKEND_WRITE_KEY: 'de-la-terminal' }, 'BACKEND_WRITE_KEY=del-archivo\n'), 'de-la-terminal');
  assert.equal(writeKeyFrom({}, 'BACKEND_WRITE_KEY= del-archivo \n'), 'del-archivo');
  assert.equal(writeKeyFrom({}, ''), '');
  assert.equal(writeKeyFrom({}, 'OTRA=1\n'), '');
});

test("the app's deployment comes from VITE_APPS_SCRIPT_URL", () => {
  assert.equal(deploymentIdFromEnv('VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/AKfy-cb_1/exec\n'), 'AKfy-cb_1');
  assert.equal(deploymentIdFromEnv('VITE_APPS_SCRIPT_URL=http://localhost:8787/exec\n'), '');
  assert.equal(deploymentIdFromEnv('OTHER=1\n'), '');
});

test('the write check passes, call by call, against the backend in this repo', () => {
  // The same sequence the release runs on a temporary deployment; here against the code about to be pushed.
  const backend = loadBackend({ tabs: kitchen() });
  for (const [action, payload, expected] of WRITES) {
    const response = backend.post(action, payload);
    assert.ok(expected(response), `${action} ${JSON.stringify(payload)} -> ${JSON.stringify(response.errors)}`);
  }
});
