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
import { backendSchema, columnName, drawingsNotice, movesFor, rowOrder, toCell } from '../scripts/sheets.mjs';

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
// Runs when a batchUpdate arrives, before it applies: a save from the app landing in the middle of a script run.
let duringBatch;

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
  duringBatch = null;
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
    // Like Google: trailing blank cells of a row, and trailing blank rows, are not sent.
    const sent = (tabs[match[1]]?.values ?? []).map(cells => {
      const copy = [...cells];
      while (copy.length && copy.at(-1) === '') copy.pop();
      return copy;
    });
    while (sent.length && !sent.at(-1).length) sent.pop();
    return tabs[match[1]] ? send(200, { values: sent }) : send(400, { error: { message: 'Unable to parse range.' } });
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
    duringBatch?.(body.requests);
    for (const request of body.requests) {
      const [type, spec] = Object.entries(request)[0];
      if (!['deleteDimension', 'moveDimension'].includes(type)) return send(400, { error: { message: `${type} is not handled by this fake.` } });
      const range = type === 'deleteDimension' ? spec.range : spec.source;
      const tab = Object.values(tabs).find(entry => entry.sheetId === range.sheetId);
      const count = range.endIndex - range.startIndex;
      const width = Math.max(...tab.values.map(cells => cells.length));
      if (range.dimension === 'COLUMNS') tab.values.forEach(cells => { while (cells.length < width) cells.push(''); });
      // Google reads the destination of a move as if the source were still in place.
      const to = spec.destinationIndex > range.startIndex ? spec.destinationIndex - count : spec.destinationIndex;
      const apply = list => (type === 'deleteDimension' ? list.splice(range.startIndex, count) : list.splice(to, 0, ...list.splice(range.startIndex, count)));
      if (range.dimension === 'ROWS') apply(tab.values);
      else tab.values.forEach(apply);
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

test('the drawings notice: active foods without a drawing, and drawings whose food is gone', () => {
  const items = [
    { id: 'egg', name: 'Huevo', active: true },
    { id: 'oven', name: 'Horno', active: true },
    { id: 'lime', name: 'Lima', active: false },
    { id: 'old_jar', name: 'Frasco viejo', active: 'FALSE' },
  ];
  const { missing, orphans } = drawingsNotice(items, ['egg', 'lime', 'pumpkin']);
  assert.deepEqual(missing.map(item => item.id), ['oven'], 'an archived food without a drawing is not counted');
  assert.deepEqual(orphans, ['pumpkin'], 'renamed to butternut_squash on 22/11: its drawing no longer had a food');
  assert.deepEqual(drawingsNotice(items, ['egg', 'recipe_book', 'pizza']).orphans, [], 'the drawings of the app itself are no food');
});

test('check lists the active foods without a drawing and still passes', async () => {
  const row = values => schema.Items.map(header => values[header] ?? '');
  tabs.Items.values.push(row({ id: 'not_drawn_yet', name: 'Sin dibujo', kind: 'ingredient', cat: 'other', active: true }));
  tabs.Items.values.push(row({ id: 'archived_one', name: 'Archivado', kind: 'ingredient', cat: 'other', active: false }));
  const result = await sheets('check');
  assert.ok(result.ok, result.out);
  assert.match(result.out, /Drawings: 1 active food\(s\) without one.*: Sin dibujo \(not_drawn_yet\)$/m);
  assert.doesNotMatch(result.out, /Archivado/);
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

// The tabs as they were before version 20: the retired columns in the middle, another column order, rows as they came.
function oldKitchen() {
  const old = (headers, rows) => [headers, ...rows.map(row => headers.map(header => row[header] ?? ''))];
  const items = ['id', 'name', 'img', 'kind', 'cat', 'taste', 'unit', 'track', 'container', 'content', 'low', 'market', 'storage', 'diet', 'base', 'notes', 'active', 'extra', 'portion'];
  tabs.Items.values = old(items, [
    { id: 'butter', name: 'Manteca', kind: 'ingredient', cat: 'dairy', unit: 'g', active: true },
    { id: 'knife', name: 'Cuchillo', kind: 'tool', cat: 'other', unit: 'unit', active: true, extra: 'suelto' },
    {},
    { id: 'egg', name: 'Huevo', img: 'huevo.png', kind: 'ingredient', cat: 'protein', taste: 'salty', unit: 'unit', low: 5, base: true, active: true },
    { id: 'lemon', name: 'Limón', img: 'limon.png', kind: 'ingredient', cat: 'fruit', unit: 'unit', diet: 'vegan', active: true },
  ]);
  tabs.Inventory.values = old(['itemId', 'quantity', 'notes', 'state', 'dueDate', 'updatedAt', 'active'], [
    { itemId: 'butter', quantity: 200, active: true },
    { itemId: 'egg', quantity: 27, notes: 'abrir primero', dueDate: '20/11/2026', active: true },
  ]);
  tabs.ItemPrices.values = old(['itemId', 'market', 'price', 'currency', 'quantity', 'unit', 'updatedAt', 'notes', 'active'], [
    { itemId: 'egg', market: 'coto', price: 3000, currency: 'ARS', quantity: 12, unit: 'unit', active: true },
  ]);
  tabs.Recipes.values = old([...schema.Recipes.slice(0, 2), 'img', ...schema.Recipes.slice(2)], [
    { id: 'toast', name: 'Tostadas', img: 'tostadas.png', active: true },
    { id: 'pasta', name: 'Fideos', active: true },
  ]);
  tabs.RecipeItems.values = old(['recipeId', 'itemId', 'quantity', 'unit', 'requirement', 'groupId', 'groupRule', 'notes'], [
    { recipeId: 'toast', itemId: 'egg', quantity: 1, unit: 'unit', requirement: 'required' },
    { recipeId: 'toast', itemId: 'butter', quantity: 4, unit: 'g', requirement: 'required' },
    { recipeId: 'pasta', itemId: 'butter', quantity: 10, unit: 'g', requirement: 'required' },
  ]);
}

// Each row of a tab as { header: value }, the way the backend reads it.
const objects = title => {
  const [headers, ...rows] = tabs[title].values;
  return rows.map(cells => Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ''])));
};

test('movesFor turns one order into the other, every move going up or left', () => {
  const apply = (list, moves) => moves.reduce((now, { from, to }) => {
    const next = [...now];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  }, list);
  assert.deepEqual(movesFor(['a', 'b', 'c'], ['a', 'b', 'c']), []);
  const rows = Array.from({ length: 60 }, (_, index) => index + 2);
  const shuffled = [...rows].sort((a, b) => ((a * 37) % 61) - ((b * 37) % 61));
  for (const [current, target] of [[['c', 'a', 'b'], ['a', 'b', 'c']], [[5, 4, 3, 2, 1], [1, 2, 3, 4, 5]], [shuffled, rows]]) {
    const moves = movesFor(current, target);
    assert.deepEqual(apply(current, moves), target);
    assert.ok(moves.every(({ from, to }) => from > to), 'up or left: the destination is the same before and after the source leaves');
  }
});

test('rowOrder sorts the foods like the table, and the other tabs after them', () => {
  const tab = list => ({ rows: list.map((values, index) => ({ row: index + 2, values })) });
  const order = rowOrder({
    Items: tab([
      { id: 'knife', name: 'Cuchillo', kind: 'tool', cat: 'other', active: true },
      { id: 'jam', name: 'Mermelada', kind: 'ingredient', cat: 'sweet', active: false },
      { id: 'rice', name: 'Arroz', kind: 'ingredient', cat: 'carbohydrates', active: true },
      { id: '', name: '', kind: '', cat: '', active: '', img: 'limon.png' },
      { id: 'lemon', name: 'Limón', kind: 'ingredient', cat: 'fruit', active: true },
      { id: 'foil', name: 'Aluminio', kind: 'supply', cat: 'other', active: true },
      { id: 'eggplant', name: 'Berenjena', kind: 'ingredient', cat: 'vegetable', active: true },
      { id: 'sauce', name: 'Salsa', kind: 'prep', cat: 'dressing', active: true },
      { id: 'apple', name: 'Manzana', kind: 'ingredient', cat: 'fruit', active: true },
    ]),
    Inventory: tab([
      { itemId: 'apple', active: true },
      { itemId: 'eggplant', active: false },
      { itemId: 'ghost', active: true },
      { itemId: 'eggplant', active: true },
    ]),
    ItemPrices: tab([{ itemId: 'rice', market: 'coto' }, { itemId: 'eggplant', market: 'verduleria' }, { itemId: 'rice', market: 'carrefour' }]),
    Recipes: tab([
      { id: 'toast', name: 'Tostadas', active: true },
      { id: 'old', name: 'Antigua', active: false },
      { id: 'rice_with_eggplant', name: 'Arroz con berenjena', active: true },
    ]),
    RecipeItems: tab([
      { recipeId: 'toast', itemId: 'egg' },
      { recipeId: 'rice_with_eggplant', itemId: 'rice' },
      { recipeId: 'toast', itemId: 'butter' },
      { recipeId: 'old', itemId: 'jam' },
      { recipeId: 'rice_with_eggplant', itemId: 'eggplant' },
    ]),
  });
  // Vegetables, fruit (by name), carbohydrates; then preps, tools and supplies; the archived; a row with only a retired cell.
  assert.deepEqual(order.Items, [8, 6, 10, 4, 9, 2, 7, 3, 5]);
  assert.deepEqual(order.Inventory, [5, 3, 2, 4], 'by food, the archived row after the active one, unknown foods last');
  assert.deepEqual(order.ItemPrices, [3, 4, 2]);
  assert.deepEqual(order.Recipes, [4, 2, 3]);
  assert.deepEqual(order.RecipeItems, [3, 6, 2, 4, 5], 'by recipe, each keeping its own order');
});

test('layout removes the retired columns, puts the rest in the backend order and sorts the rows, and nothing else changes', async () => {
  oldKitchen();
  const kept = title => objects(title).filter(row => Object.values(row).some(value => value !== '')).map(row => {
    const copy = { ...row };
    for (const header of ['img', 'taste', 'base', 'currency']) delete copy[header];
    if (title === 'Inventory') delete copy.notes;
    if (title === 'RecipeItems') delete copy.unit;
    return copy;
  });
  const before = Object.fromEntries(Object.keys(schema).map(title => [title, kept(title)]));

  const preview = await sheets('layout');
  assert.ok(preview.ok, preview.out);
  assert.match(preview.out, /Items: remove img \(2 filled\), taste \(1 filled\), base \(1 filled\); \d+ column move\(s\): id, name, kind, .*, active, portion, extra; \d+ row move\(s\)/);
  assert.match(preview.out, /Inventory: remove notes \(1 filled\)/);
  assert.match(preview.out, /RecipeItems: remove unit \(3 filled\); 1 row move\(s\)/, 'without unit the columns are already in order');
  assert.equal(posts().length, 0);

  const wrong = await sheets('layout', '--yes', '--expect', '0000000000');
  assert.match(wrong.out, /differ from the preview/);
  assert.equal(posts().length, 0);

  const applied = await sheets('layout', '--yes', '--expect', codeOf(preview.out));
  assert.ok(applied.ok, applied.out);
  assert.match(applied.out, /Laid out/);
  assert.equal(posts().length, 5, 'one batch per tab');
  assert.ok(readdirSync(backups).some(name => name.endsWith('-before-layout.json')));

  for (const title of Object.keys(schema)) assert.deepEqual(tabs[title].values[0].filter(Boolean), title === 'Items' ? [...schema.Items, 'extra'] : schema[title], title);
  assert.deepEqual(objects('Items').map(row => row.id), ['lemon', 'egg', 'butter', 'knife', ''], 'fruit, protein, dairy, the tool; the blank row last');
  assert.deepEqual(objects('Inventory').map(row => row.itemId), ['egg', 'butter']);
  assert.deepEqual(objects('Recipes').map(row => row.id), ['pasta', 'toast']);
  assert.deepEqual(objects('RecipeItems').map(row => `${row.recipeId}/${row.itemId}`), ['pasta/butter', 'toast/egg', 'toast/butter']);
  const byKey = rows => [...rows].map(row => JSON.stringify(Object.keys(row).sort().map(key => [key, row[key]]))).sort();
  for (const title of Object.keys(schema)) assert.deepEqual(byKey(kept(title)), byKey(before[title]), `${title}: every cell, in its new place`);
  assert.equal(objects('Items').find(row => row.id === 'knife').extra, 'suelto', 'a column nobody listed stays, at the end');

  const again = await sheets('layout');
  assert.match(again.out, /Nothing to change/);
});

test('layout leaves alone a tab that changed after the preview: a save from the app lands on rows that move', async () => {
  oldKitchen();
  const preview = await sheets('layout');
  duringBatch = () => {
    // The first batch is the foods: meanwhile the app saves an amount.
    tabs.Inventory.values[2][1] = 26;
    duringBatch = null;
  };
  const applied = await sheets('layout', '--yes', '--expect', codeOf(preview.out));
  assert.equal(applied.ok, false);
  assert.match(applied.out, /Inventory changed since the preview .* already laid out: Items\. Run the preview again/);
  assert.equal(posts().length, 1, 'only the foods moved');
  assert.ok(tabs.Inventory.values[0].includes('notes'), 'the stock kept its columns');
  assert.equal(objects('Inventory').find(row => row.itemId === 'egg').quantity, 26);

  const next = await sheets('layout');
  assert.match(next.out, /Items: already in order/);
  assert.match(next.out, /Inventory: remove notes/);
});

test('layout refuses tabs it cannot place by their headers, and writes nothing', async () => {
  tabs.Recipes.values[0] = tabs.Recipes.values[0].filter(header => header !== 'flavor');
  const missing = await sheets('layout');
  assert.equal(missing.ok, false);
  assert.match(missing.out, /Recipes has no flavor\. Run migrateSchema first/);

  reset();
  tabs.Items.values[0][3] = '';
  const blank = await sheets('layout');
  assert.equal(blank.ok, false);
  assert.match(blank.out, /Items: a column has no header/);
  assert.equal(posts().length, 0);
});
