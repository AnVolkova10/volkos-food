import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { generateKeyPairSync, verify } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { backendSchema, columnName, toCell } from '../scripts/sheets.mjs';

// The script runs against a local stand-in for Google's token and Sheets endpoints. This proves the script
// keeps its own rules (keys, previews, backups, typed cells); it cannot prove Google answers the same way.
const SCRIPT = fileURLToPath(new URL('../scripts/sheets.mjs', import.meta.url));
const SPREADSHEET = 'fake_spreadsheet_id_0123456789';
const EMAIL = 'robot@test.iam.gserviceaccount.com';
const schema = backendSchema();
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const work = mkdtempSync(join(tmpdir(), 'sheets-test-'));
const backups = join(work, 'backups');
let tabs;
let requests;
let server;
let env;

function reset() {
  const table = (title, rows) => [schema[title], ...rows.map(row => schema[title].map(header => row[header] ?? ''))];
  tabs = {
    Items: { sheetId: 11, values: table('Items', [
      { id: 'egg', name: 'Huevo', kind: 'ingredient', cat: 'protein', unit: 'unit', low: 5, active: true },
      { id: 'butter', name: 'Manteca', kind: 'ingredient', cat: 'fat', unit: 'g', active: true },
    ]) },
    Inventory: { sheetId: 12, values: table('Inventory', [{ itemId: 'egg', quantity: 27, dueDate: '20/11/2026', active: true }]) },
    ItemPrices: { sheetId: 13, values: table('ItemPrices', []) },
    Recipes: { sheetId: 14, values: table('Recipes', [
      { id: 'toast', name: 'Tostadas', meal: 'breakfast, aftersnack', active: true },
      { id: 'pasta', name: 'Fideos', active: true },
    ]) },
    RecipeItems: { sheetId: 15, values: table('RecipeItems', [
      { recipeId: 'toast', itemId: 'egg', quantity: 1, unit: 'unit', requirement: 'required' },
      { recipeId: 'toast', itemId: 'butter', quantity: 4, unit: 'g', requirement: 'required' },
      { recipeId: 'pasta', itemId: 'butter', quantity: 10, unit: 'g', requirement: 'required' },
    ]) },
    Notas: { sheetId: 16, values: [['libre']] },
  };
  requests = [];
}

const cell = (title, row, header) => tabs[title].values[row - 1][schema[title].indexOf(header)];
const columnIndex = letters => [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;

async function handle(request, response) {
  const url = new URL(request.url, 'http://127.0.0.1');
  const raw = await new Promise(resolve => {
    let data = '';
    request.on('data', chunk => { data += chunk; });
    request.on('end', () => resolve(data));
  });
  const send = (status, body) => {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  };
  if (url.pathname === '/token') {
    const [header = '', claims = '', signature = ''] = (new URLSearchParams(raw).get('assertion') ?? '').split('.');
    const signed = verify('RSA-SHA256', Buffer.from(`${header}.${claims}`), publicKey, Buffer.from(signature, 'base64url'));
    const payload = JSON.parse(Buffer.from(claims, 'base64url').toString() || '{}');
    if (!signed || payload.iss !== EMAIL || payload.aud !== `${env.base}/token`) return send(400, { error: 'invalid_grant' });
    return send(200, { access_token: payload.scope.endsWith('.readonly') ? 'read-token' : 'write-token', expires_in: 3600 });
  }
  const prefix = `/v4/spreadsheets/${SPREADSHEET}`;
  if (!url.pathname.startsWith(prefix)) return send(404, { error: { message: 'Requested entity was not found.' } });
  const path = decodeURIComponent(url.pathname.slice(prefix.length));
  const token = (request.headers.authorization ?? '').replace('Bearer ', '');
  const body = raw ? JSON.parse(raw) : null;
  requests.push({ method: request.method, path, token, body, query: Object.fromEntries(url.searchParams) });
  if (!['read-token', 'write-token'].includes(token)) return send(401, { error: { message: 'Unauthenticated.' } });
  if (request.method === 'POST' && token !== 'write-token') return send(403, { error: { message: 'Insufficient scopes.' } });

  if (request.method === 'GET' && path === '') {
    return send(200, { properties: { title: 'Cocina de prueba' }, sheets: Object.entries(tabs).map(([title, tab]) => ({ properties: { sheetId: tab.sheetId, title } })) });
  }
  let match = path.match(/^\/values\/'(.+)'$/);
  if (request.method === 'GET' && match) {
    return tabs[match[1]] ? send(200, { values: tabs[match[1]].values }) : send(400, { error: { message: 'Unable to parse range.' } });
  }
  if (path === '/values:batchUpdate') {
    if (body.valueInputOption !== 'RAW') return send(400, { error: { message: 'RAW expected in this test.' } });
    for (const { range, values } of body.data) {
      const [, title, letters, row] = range.match(/^'(.+)'!([A-Z]+)(\d+)$/);
      tabs[title].values[Number(row) - 1][columnIndex(letters)] = values[0][0];
    }
    return send(200, { totalUpdatedCells: body.data.length });
  }
  match = path.match(/^\/values\/'(.+)':append$/);
  if (match) {
    if (url.searchParams.get('valueInputOption') !== 'RAW' || url.searchParams.get('insertDataOption') !== 'INSERT_ROWS') return send(400, { error: { message: 'Bad append options.' } });
    tabs[match[1]].values.push(...body.values);
    return send(200, { updates: { updatedRows: body.values.length } });
  }
  if (path === ':batchUpdate') {
    for (const { deleteDimension: { range } } of body.requests) {
      const tab = Object.values(tabs).find(entry => entry.sheetId === range.sheetId);
      tab.values.splice(range.startIndex, range.endIndex - range.startIndex);
    }
    return send(200, { replies: [] });
  }
  return send(404, { error: { message: 'Unknown endpoint.' } });
}

async function sheets(...args) {
  try {
    const { stdout } = await promisify(execFile)(process.execPath, [SCRIPT, ...args], { env: env.vars });
    return { ok: true, out: stdout };
  } catch (error) {
    return { ok: false, out: `${error.stdout ?? ''}${error.stderr ?? ''}` };
  }
}

const codeOf = output => output.match(/--expect (\w+)/)?.[1];
const posts = () => requests.filter(request => request.method === 'POST');

before(async () => {
  server = createServer((request, response) => { handle(request, response).catch(() => response.end()); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const keyFile = join(work, 'key.json');
  writeFileSync(keyFile, JSON.stringify({ type: 'service_account', client_email: EMAIL, private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: `${base}/token` }));
  const envFile = join(work, '.env.sheets');
  writeFileSync(envFile, `SHEETS_SPREADSHEET_ID=${SPREADSHEET}\nSHEETS_KEY_FILE=${keyFile.replace(/\\/g, '/')}\n`);
  env = { base, vars: { ...process.env, SHEETS_ENV_FILE: envFile, SHEETS_BACKUP_DIR: backups, SHEETS_API_BASE: `${base}/v4` } };
});

after(() => server?.close());
beforeEach(reset);

test('cells are written the way the backend writes them', () => {
  assert.deepEqual([columnName(1), columnName(12), columnName(26), columnName(27), columnName(53)], ['A', 'L', 'Z', 'AA', 'BA']);
  assert.equal(toCell(['breakfast', 'dinner']), 'breakfast, dinner');
  assert.equal(toCell(null), '');
  assert.equal(toCell(0), 0);
  assert.equal(toCell(false), false);
  assert.throws(() => toCell({ nested: true }, 'notes'));
  assert.deepEqual(Object.keys(schema), ['Items', 'Inventory', 'ItemPrices', 'Recipes', 'RecipeItems']);
});

test('check compares the spreadsheet with the backend using a read-only token', async () => {
  const result = await sheets('check');
  assert.ok(result.ok, result.out);
  assert.match(result.out, /Spreadsheet: Cocina de prueba/);
  assert.match(result.out, /✓ RecipeItems: 3 rows/);
  assert.match(result.out, /Other tabs: Notas/);
  assert.ok(requests.every(request => request.token === 'read-token'));

  tabs.Recipes.values[0] = tabs.Recipes.values[0].filter(header => header !== 'active');
  const broken = await sheets('check');
  assert.equal(broken.ok, false);
  assert.match(broken.out, /✗ Recipes: .*missing active/);
});

test('read finds rows by column and says which sheet row they are', async () => {
  const result = await sheets('read', 'RecipeItems', 'recipeId=toast');
  const rows = JSON.parse(result.out);
  assert.deepEqual(rows.map(row => [row.row, row.itemId]), [[2, 'egg'], [3, 'butter']]);
});

test('backup copies every tab into the backups folder', async () => {
  const result = await sheets('backup');
  assert.ok(result.ok, result.out);
  const file = readdirSync(backups).find(name => name.endsWith('-all.json'));
  const saved = JSON.parse(readFileSync(join(backups, file), 'utf8'));
  assert.deepEqual(Object.keys(saved.tabs), Object.keys(tabs));
  assert.equal(saved.title, 'Cocina de prueba');
});

test('set previews, then applies only the reviewed change and only the cells that change', async () => {
  const preview = await sheets('set', 'Recipes', 'id=toast', '{"active":false,"name":"Tostadas"}');
  assert.ok(preview.ok, preview.out);
  assert.match(preview.out, /active: true → false/);
  assert.doesNotMatch(preview.out, /name:/, 'unchanged cells are not written');
  assert.equal(posts().length, 0);
  assert.equal(cell('Recipes', 2, 'active'), true);

  const wrong = await sheets('set', 'Recipes', 'id=toast', '{"active":false}', '--yes', '--expect', '0000000000');
  assert.equal(wrong.ok, false);
  assert.match(wrong.out, /differ from the preview/);
  assert.equal(cell('Recipes', 2, 'active'), true);

  const applied = await sheets('set', 'Recipes', 'id=toast', '{"active":false,"name":"Tostadas"}', '--yes', '--expect', codeOf(preview.out));
  assert.ok(applied.ok, applied.out);
  assert.equal(cell('Recipes', 2, 'active'), false);
  assert.equal(cell('Recipes', 2, 'name'), 'Tostadas');
  const [write] = posts();
  assert.equal(write.token, 'write-token');
  assert.deepEqual(write.body.data.map(entry => entry.range), ["'Recipes'!L2"]);
  assert.ok(readdirSync(backups).some(name => name.endsWith('Recipes-before-set.json')));
});

test('a change previewed on a row that moved or changed is not applied', async () => {
  const preview = await sheets('set', 'RecipeItems', 'recipeId=pasta', 'itemId=butter', '{"quantity":12}');
  tabs.RecipeItems.values.splice(1, 1);
  const moved = await sheets('set', 'RecipeItems', 'recipeId=pasta', 'itemId=butter', '{"quantity":12}', '--yes', '--expect', codeOf(preview.out));
  assert.equal(moved.ok, false);
  assert.equal(posts().length, 0);

  reset();
  const again = await sheets('set', 'Items', 'id=egg', '{"low":6}');
  tabs.Items.values[1][schema.Items.indexOf('name')] = 'Huevos';
  const edited = await sheets('set', 'Items', 'id=egg', '{"low":6}', '--yes', '--expect', codeOf(again.out));
  assert.equal(edited.ok, false);
  assert.equal(cell('Items', 2, 'low'), 5);
});

test('set refuses anything that could land on the wrong row', async () => {
  const cases = [
    [['set', 'RecipeItems', 'recipeId=toast', '{"quantity":2}'], /found by recipeId=… itemId=…/],
    [['set', 'Items', 'id=egg', '{"colour":"white"}'], /no column "colour"/],
    [['set', 'Items', 'id=egg', '{"id":"huevo"}'], /identifies the row/],
    [['set', 'Notas', 'libre=x', '{"libre":"y"}'], /Only these tabs can be written/],
    [['set', 'Items', 'id=egg', '{"low":6}', '--yes'], /--yes needs --expect/],
    [['set', 'Items', 'id=nothing', '{"low":6}'], /0 rows match/],
  ];
  for (const [args, message] of cases) {
    const result = await sheets(...args);
    assert.equal(result.ok, false, args.join(' '));
    assert.match(result.out, message, args.join(' '));
  }
  tabs.Inventory.values.push(schema.Inventory.map(header => ({ itemId: 'egg', quantity: 99, active: false })[header] ?? ''));
  const ambiguous = await sheets('set', 'Inventory', 'itemId=egg', '{"quantity":3}');
  assert.match(ambiguous.out, /2 rows match/);
  const narrowed = await sheets('set', 'Inventory', 'itemId=egg', 'active=true', '{"quantity":3}');
  assert.ok(narrowed.ok, narrowed.out);
  assert.equal(posts().length, 0);
});

test('append writes typed cells and lists like the backend, and never repeats a key', async () => {
  const duplicate = await sheets('append', 'Recipes', '{"id":"toast","name":"Otra"}');
  assert.match(duplicate.out, /already has id=toast/);
  const keyless = await sheets('append', 'RecipeItems', '{"recipeId":"toast","quantity":1}');
  assert.match(keyless.out, /needs recipeId and itemId/);

  const rows = '[{"id":"omelette","name":"Omelette","meal":["breakfast","dinner"],"time":10,"servings":null,"active":true}]';
  const preview = await sheets('append', 'Recipes', rows);
  assert.equal(posts().length, 0);
  const applied = await sheets('append', 'Recipes', rows, '--yes', '--expect', codeOf(preview.out));
  assert.ok(applied.ok, applied.out);
  assert.match(applied.out, /Saved in row\(s\) 4/);
  assert.equal(cell('Recipes', 4, 'meal'), 'breakfast, dinner');
  assert.equal(cell('Recipes', 4, 'time'), 10);
  assert.equal(cell('Recipes', 4, 'servings'), '');
  assert.equal(cell('Recipes', 4, 'active'), true);
});

test('delete removes only the matching row; tabs with an active column archive first', async () => {
  const guarded = await sheets('delete', 'Recipes', 'id=pasta');
  assert.match(guarded.out, /archive with set/);
  const partial = await sheets('delete', 'RecipeItems', 'recipeId=toast');
  assert.match(partial.out, /found by recipeId=… itemId=…/);

  const preview = await sheets('delete', 'RecipeItems', 'recipeId=toast', 'itemId=butter');
  assert.match(preview.out, /row 3/);
  const applied = await sheets('delete', 'RecipeItems', 'recipeId=toast', 'itemId=butter', '--yes', '--expect', codeOf(preview.out));
  assert.ok(applied.ok, applied.out);
  assert.deepEqual(tabs.RecipeItems.values.slice(1).map(row => `${row[0]}/${row[1]}`), ['toast/egg', 'pasta/butter']);

  const several = await sheets('delete', 'RecipeItems', 'itemId=butter', '--all');
  assert.match(several.out, /remove 1 row/);
});

test('the script cannot leave loopback or fall back to the real config under the test runner', async () => {
  const outside = { ...env.vars, SHEETS_API_BASE: 'https://example.com/v4' };
  const withoutConfig = { ...env.vars };
  delete withoutConfig.SHEETS_ENV_FILE;
  for (const vars of [outside, withoutConfig]) {
    const result = await promisify(execFile)(process.execPath, [SCRIPT, 'check'], { env: vars }).then(() => null, error => `${error.stdout}${error.stderr}`);
    assert.ok(result, 'the run must fail');
    assert.match(result, /loopback|Under the test runner/);
  }
  assert.equal(requests.length, 0);
});

test('patch changes many rows of several tabs with one preview, one backup and one write', async () => {
  const file = join(work, 'patch.json');
  const changes = [
    { tab: 'Items', key: { id: 'egg' }, set: { low: 6, name: 'Huevo' } },
    { tab: 'Items', key: { id: 'butter' }, set: { unit: 'unit' } },
    { tab: 'RecipeItems', key: { recipeId: 'toast', itemId: 'butter' }, set: { quantity: '', notes: 'a gusto' } },
    { tab: 'Inventory', key: { itemId: 'egg' }, set: { quantity: 30 } },
  ];
  writeFileSync(file, JSON.stringify({ changes }));
  const preview = await sheets('patch', file);
  assert.ok(preview.ok, preview.out);
  assert.match(preview.out, /5 cell\(s\) in 4 row\(s\)/);
  assert.match(preview.out, /low: 5 → 6/);
  assert.doesNotMatch(preview.out, /name:/, 'unchanged cells are left out');
  assert.equal(posts().length, 0);

  const applied = await sheets('patch', file, '--yes', '--expect', codeOf(preview.out));
  assert.ok(applied.ok, applied.out);
  assert.match(applied.out, /Saved 5 cell\(s\)/);
  assert.deepEqual([cell('Items', 2, 'low'), cell('Items', 3, 'unit'), cell('RecipeItems', 3, 'quantity'), cell('RecipeItems', 3, 'notes'), cell('Inventory', 2, 'quantity')], [6, 'unit', '', 'a gusto', 30]);
  const writes = posts();
  assert.equal(writes.length, 1, 'every cell in one call');
  assert.equal(writes[0].body.data.length, 5);
  assert.ok(readdirSync(backups).some(name => name.endsWith('-before-patch.json')));

  const again = await sheets('patch', file);
  assert.match(again.out, /Nothing to change/);
});

test('patch refuses a change that cannot find exactly one row, and then writes nothing', async () => {
  const file = join(work, 'bad-patch.json');
  const cases = [
    [[{ tab: 'Items', key: { id: 'ghost' }, set: { low: 1 } }], /0 rows match/],
    [[{ tab: 'RecipeItems', key: { recipeId: 'toast' }, set: { quantity: 1 } }], /found by recipeId and itemId/],
    [[{ tab: 'Items', key: { id: 'egg' }, set: { colour: 'white' } }], /no column "colour"/],
    [[{ tab: 'Notas', key: { libre: 'x' }, set: { libre: 'y' } }], /Only these tabs/],
    [[{ tab: 'Items', key: { id: 'egg' }, set: { low: 1 } }, { tab: 'Items', key: { id: 'egg' }, set: { low: 2 } }], /appears twice/],
  ];
  for (const [changes, message] of cases) {
    writeFileSync(file, JSON.stringify({ changes }));
    const result = await sheets('patch', file);
    assert.equal(result.ok, false, JSON.stringify(changes));
    assert.match(result.out, message);
  }

  writeFileSync(file, JSON.stringify({ changes: [{ tab: 'Items', key: { id: 'egg' }, set: { low: 7 } }] }));
  const preview = await sheets('patch', file);
  tabs.Items.values[1][schema.Items.indexOf('name')] = 'Huevos';
  const moved = await sheets('patch', file, '--yes', '--expect', codeOf(preview.out));
  assert.equal(moved.ok, false);
  assert.match(moved.out, /differ from the preview/);
  assert.equal(posts().length, 0);
  assert.equal(cell('Items', 2, 'low'), 5);
});

test('patch renames an id together with every row that points to it, in the same write', async () => {
  const file = join(work, 'rename.json');
  writeFileSync(file, JSON.stringify({
    changes: [{ tab: 'Items', key: { id: 'butter' }, set: { cat: 'dairy' } }],
    renames: [{ tab: 'Items', from: 'butter', to: 'ghee' }, { tab: 'Recipes', from: 'pasta', to: 'noodles' }],
  }));
  const preview = await sheets('patch', file);
  assert.ok(preview.ok, preview.out);
  assert.match(preview.out, /Rename Items butter → ghee/);
  assert.match(preview.out, /6 cell\(s\) in 4 row\(s\)/, 'the food, its two recipe rows and the recipe');
  assert.equal(posts().length, 0);

  const applied = await sheets('patch', file, '--yes', '--expect', codeOf(preview.out));
  assert.ok(applied.ok, applied.out);
  assert.equal(posts().length, 1, 'ids and references in one call');
  assert.deepEqual([cell('Items', 3, 'id'), cell('Items', 3, 'cat')], ['ghee', 'dairy']);
  assert.deepEqual(tabs.RecipeItems.values.slice(1).map(cells => [cells[0], cells[1]]), [['toast', 'egg'], ['toast', 'ghee'], ['noodles', 'ghee']]);
  assert.equal(cell('Recipes', 3, 'id'), 'noodles');

  // The same file again finds no butter to rename: a stale plan stops instead of writing.
  const again = await sheets('patch', file);
  assert.equal(again.ok, false);
  assert.match(again.out, /exactly one row to rename/);
});

test('patch refuses a rename onto an id that exists, or of a tab without ids to rename', async () => {
  const file = join(work, 'bad-rename.json');
  const cases = [
    [[{ tab: 'Items', from: 'butter', to: 'egg' }], /already exists/],
    [[{ tab: 'Items', from: 'ghost', to: 'spirit' }], /exactly one row to rename/],
    [[{ tab: 'Inventory', from: 'egg', to: 'eggs' }], /Only these ids can be renamed/],
    [[{ tab: 'Items', from: 'egg', to: 'egg' }], /two different ids/],
    [[{ tab: 'Items', from: 'egg', to: 'yolk' }, { tab: 'Items', from: 'butter', to: 'yolk' }], /renamed twice/],
  ];
  for (const [renames, message] of cases) {
    writeFileSync(file, JSON.stringify({ renames }));
    const result = await sheets('patch', file);
    assert.equal(result.ok, false, JSON.stringify(renames));
    assert.match(result.out, message);
  }
  assert.equal(posts().length, 0);
});
