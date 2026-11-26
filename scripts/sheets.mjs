// Direct access to the Volko's Food spreadsheet through a Google service account, without Apps Script.
// Create things through the app's API, which validates them; use this to read, back up and fix.
//
//   npm run sheets -- check                                 title, tabs and headers against the backend, and the
//                                                           active foods without a drawing (read only)
//   npm run sheets -- read <Tab> [column=value ...]         rows as JSON with their sheet row (read only)
//   npm run sheets -- backup                                every tab into .sheets-backups/ (read only)
//   npm run sheets -- set <Tab> <key=value ...> '<json>'    change cells of the one row the keys match
//   npm run sheets -- append <Tab> '<json | json[]>'        add rows at the end
//   npm run sheets -- delete <Tab> <key=value ...>          remove the matching row (--all for several)
//   npm run sheets -- patch <file.json>                     change cells of many rows at once: { "changes": [{ tab, key, set }] }
//                                                           and rename ids: { "renames": [{ tab, from, to }] }
//   npm run sheets -- layout                                columns in the backend's order (the retired ones removed)
//                                                           and rows sorted: run it again whenever new rows pile up
//
// Writes only preview. The preview prints a check code; `--yes --expect <code>` applies it. Applying re-reads
// the tab and stops if the rows or the change differ from the preview, backs the tab up, and then writes only
// the cells that change, typed the way the backend writes them (lists as "a, b", empty for null). Rows are always
// found by their key columns, never by position: positions shift after any delete or manual edit.
//
// Config lives in .env.sheets (gitignored): SHEETS_KEY_FILE, the service account key kept outside the repo,
// and SHEETS_SPREADSHEET_ID. Only that file is read, so a GOOGLE_APPLICATION_CREDENTIALS left in the
// environment by another project is never used.
import { createHash, createSign } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { APP_DRAWINGS, DRAWN_IDS } from '../src/utils/foodArtwork.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GOOGLE_API = 'https://sheets.googleapis.com/v4';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const READ_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const WRITE_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const READ_OPTIONS = 'valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING';
// The columns that identify a row in each tab the backend owns. Only these tabs can be written.
export const KEYS = {
  Items: ['id'],
  Inventory: ['itemId'],
  ItemPrices: ['itemId', 'market'],
  Recipes: ['id'],
  RecipeItems: ['recipeId', 'itemId'],
};
// Where an id is written: renaming one rewrites all of these cells in the same call, so nothing points to the old id.
export const REFERENCES = {
  Items: [['Items', 'id'], ['Inventory', 'itemId'], ['ItemPrices', 'itemId'], ['RecipeItems', 'itemId'], ['Recipes', 'yieldItemId']],
  Recipes: [['Recipes', 'id'], ['RecipeItems', 'recipeId']],
};
// Columns the backend stopped asking for in version 20 (docs/AUDITORIA_PLANILLA.md): layout removes them, data and all.
// Only these: a column nobody listed is kept, at the end.
export const RETIRED_COLUMNS = {
  Items: ['img', 'taste', 'base'],
  Inventory: ['notes'],
  ItemPrices: ['currency'],
  Recipes: ['img'],
  RecipeItems: ['unit'],
};
// Rows by kind and category, in the order of the table's trays, then by name; what is archived goes last.
const KIND_ORDER = ['ingredient', 'prep', 'tool', 'supply'];
const CATEGORY_ORDER = ['vegetable', 'fruit', 'protein', 'dairy', 'carbohydrates', 'legume', 'bakery', 'nuts', 'other', 'seasoning', 'dressing', 'oil', 'sweet', 'drink'];
const USAGE = `Usage:
  node scripts/sheets.mjs check | backup
  node scripts/sheets.mjs read <Tab> [column=value ...]
  node scripts/sheets.mjs set <Tab> <key=value ...> '<json>' [--yes --expect <code>]
  node scripts/sheets.mjs append <Tab> '<json | json[]>' [--yes --expect <code>]
  node scripts/sheets.mjs delete <Tab> <key=value ...> [--all] [--force] [--yes --expect <code>]
  node scripts/sheets.mjs patch <file.json> [--yes --expect <code>]
  node scripts/sheets.mjs layout [--yes --expect <code>]`;

class Stop extends Error {}
const fail = message => {
  throw new Stop(message);
};

function isLoopback(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(hostname);
  } catch {
    return false;
  }
}

function loadConfig() {
  const apiBase = process.env.SHEETS_API_BASE ?? GOOGLE_API;
  if (apiBase !== GOOGLE_API && !isLoopback(apiBase)) fail('SHEETS_API_BASE only takes a loopback address (for tests).');
  // Under the test runner nothing may fall back to the real config, the real backups or Google.
  if (process.env.NODE_TEST_CONTEXT && !(process.env.SHEETS_ENV_FILE && process.env.SHEETS_BACKUP_DIR && isLoopback(apiBase))) {
    fail('Under the test runner, SHEETS_ENV_FILE, SHEETS_BACKUP_DIR and a loopback SHEETS_API_BASE are required.');
  }
  const envFile = process.env.SHEETS_ENV_FILE ?? join(ROOT, '.env.sheets');
  if (!existsSync(envFile)) fail(`Missing ${relative(ROOT, envFile)}: it holds SHEETS_KEY_FILE and SHEETS_SPREADSHEET_ID.`);
  const env = parseEnv(readFileSync(envFile, 'utf8'));
  const spreadsheetId = env.SHEETS_SPREADSHEET_ID?.trim() ?? '';
  const keyFile = env.SHEETS_KEY_FILE?.trim() ?? '';
  if (!/^[\w-]{20,}$/.test(spreadsheetId)) fail('SHEETS_SPREADSHEET_ID is missing or is not a spreadsheet id.');
  if (!keyFile || !existsSync(keyFile)) fail(`The key file in SHEETS_KEY_FILE does not exist: ${keyFile || '(empty)'}`);
  return { apiBase, spreadsheetId, keyFile, backupDir: process.env.SHEETS_BACKUP_DIR ?? join(ROOT, '.sheets-backups') };
}

async function getToken(config, scope) {
  let key;
  try {
    key = JSON.parse(readFileSync(config.keyFile, 'utf8'));
  } catch {
    fail('The key file is not valid JSON.');
  }
  if (key.type !== 'service_account' || !key.client_email || !key.private_key) fail('The key file is not a service account key.');
  const tokenUri = key.token_uri || GOOGLE_TOKEN;
  if (tokenUri !== GOOGLE_TOKEN && !isLoopback(tokenUri)) fail('The key file points at an unexpected token address.');
  const now = Math.floor(Date.now() / 1000);
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({ iss: key.client_email, scope, aud: tokenUri, iat: now, exp: now + 3600 })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key.private_key).toString('base64url');
  const response = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.access_token) fail(`Google did not accept the key (${response.status}${body.error ? ` ${body.error}` : ''}).`);
  return body.access_token;
}

export function columnName(number) {
  let name = '';
  for (let rest = number; rest > 0; rest = Math.floor((rest - 1) / 26)) name = String.fromCharCode(65 + ((rest - 1) % 26)) + name;
  return name;
}

const quoteTab = title => `'${title.replace(/'/g, "''")}'`;

function sheetsClient(config, token) {
  const call = async (path, { method = 'GET', body } = {}) => {
    const response = await fetch(`${config.apiBase}/spreadsheets/${config.spreadsheetId}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    // Only the status and Google's message are shown: the request itself carries the spreadsheet id.
    if (!response.ok) fail(`Google Sheets answered ${response.status}: ${data.error?.message ?? 'no details'}`);
    return data;
  };
  return {
    async meta() {
      const data = await call('?fields=properties.title,sheets.properties(sheetId,title)');
      return { title: data.properties?.title ?? '', tabs: (data.sheets ?? []).map(sheet => sheet.properties) };
    },
    async tab(title) {
      const data = await call(`/values/${encodeURIComponent(quoteTab(title))}?${READ_OPTIONS}`);
      const raw = data.values ?? [];
      const headers = (raw[0] ?? []).map(String);
      const rows = raw.slice(1).map((cells, index) => ({
        row: index + 2,
        values: Object.fromEntries(headers.map((header, column) => [header, cells[column] ?? ''])),
      }));
      return { headers, rows, raw };
    },
    setCells(cells) {
      return call('/values:batchUpdate', {
        method: 'POST',
        body: {
          valueInputOption: 'RAW',
          data: cells.map(cell => ({ range: `${quoteTab(cell.tab)}!${columnName(cell.column)}${cell.row}`, values: [[cell.value]] })),
        },
      });
    },
    append(tab, rows) {
      return call(`/values/${encodeURIComponent(quoteTab(tab))}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
        method: 'POST',
        body: { values: rows },
      });
    },
    batch(requests) {
      return call(':batchUpdate', { method: 'POST', body: { requests } });
    },
    deleteRows(sheetId, rows) {
      // Bottom-up, so each removal leaves the rows still to remove where they were.
      const requests = [...rows].sort((a, b) => b - a).map(row => ({
        deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: row - 1, endIndex: row } },
      }));
      return call(':batchUpdate', { method: 'POST', body: { requests } });
    },
  };
}

// Every .gs file of the backend, in one string: Apps Script shares one global scope across them.
function backendSource() {
  const dir = join(ROOT, 'apps-script');
  return readdirSync(dir).filter(name => name.endsWith('.gs')).sort().map(name => readFileSync(join(dir, name), 'utf8')).join('\n');
}

// The tabs and headers the backend works with, read from its *_SHEET_NAME and *_HEADERS constants.
export function backendSchema(code = backendSource()) {
  const names = Object.fromEntries([...code.matchAll(/const (\w+)_SHEET_NAME = '([^']+)';/g)].map(([, prefix, name]) => [prefix, name]));
  const schema = {};
  for (const [, prefix, list] of code.matchAll(/const (\w+)_HEADERS = \[([\s\S]*?)\];/g)) {
    if (names[prefix]) schema[names[prefix]] = [...list.matchAll(/'([^']+)'/g)].map(match => match[1]);
  }
  return schema;
}

// Same rules as formatCellValue in apps-script/Values.gs.
export function toCell(value, column) {
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (value === null || value === undefined) return '';
  if (['string', 'number', 'boolean'].includes(typeof value)) return value;
  return fail(`${column}: a cell takes text, a number, true/false or a list.`);
}

const checkCode = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 10);
const keyLabel = (tab, values) => KEYS[tab].map(key => `${key}=${values[key]}`).join(' ');

function parseJson(text, what) {
  try {
    return JSON.parse(text ?? '');
  } catch {
    return fail(`${what} must be valid JSON.`);
  }
}

function parseSelector(args, headers, tab, { all }) {
  const selector = {};
  for (const arg of args) {
    const at = arg.indexOf('=');
    if (at < 1) fail(`Expected column=value, got "${arg}".`);
    const column = arg.slice(0, at);
    if (!headers.includes(column)) fail(`${tab} has no column "${column}".`);
    selector[column] = arg.slice(at + 1);
  }
  const keys = KEYS[tab] ?? [];
  if (!all && keys.some(key => !(key in selector))) fail(`Rows of ${tab} are found by ${keys.map(key => `${key}=…`).join(' ')}.`);
  return selector;
}

const matching = (rows, selector) => rows.filter(({ values }) => Object.entries(selector).every(([column, value]) => String(values[column]) === value));

async function backup(client, config, titles, label) {
  const meta = await client.meta();
  const tabs = {};
  for (const title of titles ?? meta.tabs.map(tab => tab.title)) tabs[title] = (await client.tab(title)).raw;
  mkdirSync(config.backupDir, { recursive: true });
  const file = join(config.backupDir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${label}.json`);
  writeFileSync(file, `${JSON.stringify({ takenAt: new Date().toISOString(), title: meta.title, tabs }, null, 2)}\n`);
  return relative(ROOT, file) || file;
}

function confirm(flags, code) {
  if (!flags.yes) {
    console.log(`Preview only. To apply: --yes --expect ${code}`);
    return false;
  }
  if (flags.expect !== code) fail('The rows or the change differ from the preview. Run the preview again.');
  return true;
}

async function check(client) {
  const schema = backendSchema();
  const meta = await client.meta();
  console.log(`Spreadsheet: ${meta.title}`);
  let problems = 0;
  let items = null;
  for (const [title, expected] of Object.entries(schema)) {
    if (!meta.tabs.some(tab => tab.title === title)) {
      console.log(`  ✗ ${title}: missing tab`);
      problems++;
      continue;
    }
    const { headers, rows } = await client.tab(title);
    if (title === 'Items') items = rows.map(({ values }) => values);
    const missing = expected.filter(header => !headers.includes(header));
    const extra = headers.filter(header => header && !expected.includes(header));
    const filled = rows.filter(({ values }) => Object.values(values).some(value => value !== '')).length;
    if (missing.length) problems++;
    const notes = [missing.length && `missing ${missing.join(', ')}`, extra.length && `extra ${extra.join(', ')}`].filter(Boolean).join('; ');
    console.log(`  ${missing.length ? '✗' : '✓'} ${title}: ${filled} rows${notes ? ` (${notes})` : ''}`);
  }
  const others = meta.tabs.map(tab => tab.title).filter(title => !schema[title]);
  if (others.length) console.log(`  Other tabs: ${others.join(', ')}`);
  if (items) {
    const { missing, orphans } = drawingsNotice(items);
    console.log(missing.length
      ? `Drawings: ${missing.length} active food(s) without one, shown with their category's symbol (the next batch for Astra goes at about 10): ${missing.map(item => `${item.name} (${item.id})`).join(', ')}`
      : 'Drawings: every active food has one');
    if (orphans.length) console.log(`  Drawings whose id is in no row (renamed or deleted?): ${orphans.join(', ')}`);
  }
  if (problems) fail(`${problems} tab(s) do not match the backend.`);
}

// The drawings (docs/DESIGN_DIRECTION.md, «Ilustraciones») go by id: the active foods that have none, and drawings
// whose food is no longer in the sheet, as when an id is renamed; the app's own drawings (Sprint 14) are no food. A
// notice, never a failure: new foods wait for the next batch, which Ángela asks for at about 10 (24/11).
export function drawingsNotice(items, drawn = DRAWN_IDS) {
  const has = new Set(drawn);
  const ids = new Set(items.map(item => item.id));
  return {
    missing: items.filter(item => item.id && !isArchived(item) && !has.has(item.id)),
    orphans: drawn.filter(id => !ids.has(id) && !APP_DRAWINGS.includes(id)),
  };
}

async function setRow(client, config, tab, args, flags) {
  const change = parseJson(args.at(-1), 'The new values');
  if (!change || typeof change !== 'object' || Array.isArray(change)) fail('set takes one JSON object with the new values.');
  const table = await client.tab(tab);
  const selector = parseSelector(args.slice(0, -1), table.headers, tab, { all: false });
  for (const column of Object.keys(change)) {
    if (!table.headers.includes(column)) fail(`${tab} has no column "${column}".`);
    if (KEYS[tab].includes(column)) fail(`${column} identifies the row and is not changed here: whatever points to it would break.`);
  }
  const found = matching(table.rows, selector);
  if (found.length !== 1) fail(`${found.length} rows match; set needs exactly one.${found.map(({ row }) => ` Row ${row}.`).join('')}`);
  const [target] = found;
  const cells = Object.entries(change)
    .map(([column, value]) => ({ column, before: target.values[column], after: toCell(value, column) }))
    .filter(cell => cell.before !== cell.after);
  console.log(`${tab}, row ${target.row} (${keyLabel(tab, target.values)})`);
  if (!cells.length) return console.log('  Nothing to change.');
  cells.forEach(cell => console.log(`  ${cell.column}: ${JSON.stringify(cell.before)} → ${JSON.stringify(cell.after)}`));
  if (!confirm(flags, checkCode({ tab, row: target.row, values: target.values, cells }))) return;
  console.log(`Backup: ${await backup(client, config, [tab], `${tab}-before-set`)}`);
  await client.setCells(cells.map(cell => ({ tab, column: table.headers.indexOf(cell.column) + 1, row: target.row, value: cell.after })));
  const [after] = matching((await client.tab(tab)).rows, selector);
  console.log(`Saved. Now: ${JSON.stringify(Object.fromEntries(cells.map(cell => [cell.column, after?.values[cell.column]])))}`);
}

async function appendRows(client, config, tab, args, flags) {
  const payload = parseJson(args[0], 'The rows');
  const list = Array.isArray(payload) ? payload : [payload];
  if (!list.length || list.some(row => !row || typeof row !== 'object' || Array.isArray(row))) fail('append takes a JSON object or a list of objects.');
  const table = await client.tab(tab);
  const keys = KEYS[tab];
  const seen = new Set();
  for (const row of list) {
    const unknown = Object.keys(row).filter(column => !table.headers.includes(column));
    if (unknown.length) fail(`${tab} has no column ${unknown.map(column => `"${column}"`).join(', ')}.`);
    if (keys.some(key => typeof row[key] !== 'string' || !row[key].trim())) fail(`Every new row of ${tab} needs ${keys.join(' and ')}.`);
    const label = keyLabel(tab, row);
    if (seen.has(label)) fail(`${label} appears twice in the new rows.`);
    seen.add(label);
    if (matching(table.rows, Object.fromEntries(keys.map(key => [key, row[key]]))).length) fail(`${tab} already has ${label}.`);
  }
  const values = list.map(row => table.headers.map(header => (header in row ? toCell(row[header], header) : '')));
  console.log(`${tab}: ${list.length} new row(s)`);
  values.forEach(cells => console.log(`  ${JSON.stringify(Object.fromEntries(table.headers.map((header, index) => [header, cells[index]]).filter(([, value]) => value !== '')))}`));
  if (!confirm(flags, checkCode({ tab, headers: table.headers, values }))) return;
  console.log(`Backup: ${await backup(client, config, [tab], `${tab}-before-append`)}`);
  await client.append(tab, values);
  const rows = (await client.tab(tab)).rows;
  const saved = list.map(row => matching(rows, Object.fromEntries(keys.map(key => [key, row[key]])))[0]);
  console.log(`Saved in row(s) ${saved.map(found => found?.row ?? '?').join(', ')}.`);
}

async function deleteRows(client, config, tab, args, flags) {
  const table = await client.tab(tab);
  if (table.headers.includes('active') && !flags.force) {
    fail(`${tab} has an "active" column: archive with set … '{"active":false}', or add --force to remove the row.`);
  }
  const selector = parseSelector(args, table.headers, tab, { all: flags.all });
  if (!Object.keys(selector).length) fail('Give at least one column=value.');
  const found = matching(table.rows, selector);
  if (!found.length) fail('No row matches.');
  if (found.length > 1 && !flags.all) fail(`${found.length} rows match; add --all to remove all of them.`);
  console.log(`${tab}: remove ${found.length} row(s)`);
  found.forEach(({ row, values }) => console.log(`  row ${row}: ${JSON.stringify(values)}`));
  if (!confirm(flags, checkCode({ tab, rows: found.map(({ row, values }) => [row, values]) }))) return;
  console.log(`Backup: ${await backup(client, config, [tab], `${tab}-before-delete`)}`);
  const { tabs } = await client.meta();
  await client.deleteRows(tabs.find(entry => entry.title === tab).sheetId, found.map(({ row }) => row));
  const left = matching((await client.tab(tab)).rows, selector).length;
  console.log(left ? `Warning: ${left} matching row(s) still there.` : 'Removed.');
}

// Many rows, one review: every change is found by its key columns, the preview lists each cell, and applying backs
// up every tab first and writes all the cells in one call.
async function patchRows(client, config, path, flags) {
  if (!path || !existsSync(path)) fail('patch takes the path of a JSON file: { "changes": [{ "tab", "key": {...}, "set": {...} }], "renames": [{ "tab", "from", "to" }] }.');
  const payload = parseJson(readFileSync(path, 'utf8'), 'The patch file');
  const list = Array.isArray(payload?.changes) ? payload.changes : [];
  const renames = Array.isArray(payload?.renames) ? payload.renames : [];
  if (!list.length && !renames.length) fail('The patch file needs a "changes" or a "renames" list.');
  for (const change of list) {
    const shaped = change && typeof change === 'object' && change.key && typeof change.key === 'object' && change.set && typeof change.set === 'object' && !Array.isArray(change.set);
    if (!shaped) fail('Each change is { "tab", "key": {...}, "set": {...} }.');
    if (!KEYS[change.tab]) fail(`Only these tabs can be written: ${Object.keys(KEYS).join(', ')}.`);
  }
  for (const rename of renames) {
    const shaped = rename && typeof rename === 'object' && typeof rename.from === 'string' && rename.from && typeof rename.to === 'string' && rename.to.trim() === rename.to && rename.to;
    if (!shaped || rename.from === rename.to) fail('Each rename is { "tab", "from", "to" }, with two different ids.');
    if (!REFERENCES[rename.tab]) fail(`Only these ids can be renamed: ${Object.keys(REFERENCES).join(', ')}.`);
  }
  const titles = [...new Set([...list.map(change => change.tab), ...renames.flatMap(rename => REFERENCES[rename.tab].map(([tab]) => tab))])];
  const tables = {};
  for (const title of titles) tables[title] = await client.tab(title);
  const seen = new Set();
  // One entry per row, whatever touches it: a change and the renames of its keys go together.
  const byRow = new Map();
  const planned = [];
  const plan = (tab, target, cells) => {
    const at = `${tab} ${target.row}`;
    if (!byRow.has(at)) {
      const entry = { tab, row: target.row, label: keyLabel(tab, target.values), values: target.values, cells: [] };
      byRow.set(at, entry);
      planned.push(entry);
    }
    const entry = byRow.get(at);
    for (const cell of cells) {
      if (entry.cells.some(other => other.column === cell.column)) fail(`${tab} ${entry.label} ${cell.column} would be written twice.`);
      entry.cells.push(cell);
    }
  };
  const renamed = new Set();
  for (const { tab, from, to } of renames) {
    const [[ownerTab, keyColumn]] = REFERENCES[tab];
    if (renamed.has(`${tab} ${from}`) || renamed.has(`${tab} → ${to}`)) fail(`${tab} ${from} or ${to} is renamed twice.`);
    renamed.add(`${tab} ${from}`).add(`${tab} → ${to}`);
    if (matching(tables[ownerTab].rows, { [keyColumn]: from }).length !== 1) fail(`${ownerTab} ${keyColumn}=${from}: there must be exactly one row to rename.`);
    if (matching(tables[ownerTab].rows, { [keyColumn]: to }).length) fail(`${ownerTab} ${keyColumn}=${to} already exists.`);
    for (const [refTab, column] of REFERENCES[tab]) {
      if (!tables[refTab].headers.includes(column)) fail(`${refTab} has no column "${column}".`);
      for (const target of matching(tables[refTab].rows, { [column]: from })) plan(refTab, target, [{ column, before: from, after: to }]);
    }
  }
  for (const { tab, key, set } of list) {
    const table = tables[tab];
    const keys = KEYS[tab];
    if (keys.some(column => typeof key[column] !== 'string' || !key[column])) fail(`Rows of ${tab} are found by ${keys.join(' and ')}.`);
    for (const column of Object.keys(set)) {
      if (!table.headers.includes(column)) fail(`${tab} has no column "${column}".`);
      if (keys.includes(column)) fail(`${column} identifies the row and is not changed here: whatever points to it would break.`);
    }
    const selector = Object.fromEntries(keys.map(column => [column, key[column]]));
    const label = keyLabel(tab, selector);
    if (seen.has(`${tab} ${label}`)) fail(`${tab} ${label} appears twice in the patch.`);
    seen.add(`${tab} ${label}`);
    const found = matching(table.rows, selector);
    if (found.length !== 1) fail(`${tab} ${label}: ${found.length} rows match; each change needs exactly one.`);
    const [target] = found;
    const cells = Object.entries(set)
      .map(([column, value]) => ({ column, before: target.values[column], after: toCell(value, column) }))
      .filter(cell => cell.before !== cell.after);
    if (cells.length) plan(tab, target, cells);
  }
  const count = planned.reduce((total, entry) => total + entry.cells.length, 0);
  renames.forEach(({ tab, from, to }) => console.log(`Rename ${tab} ${from} → ${to}`));
  console.log(`${count} cell(s) in ${planned.length} row(s)`);
  for (const entry of planned) {
    console.log(`${entry.tab}, row ${entry.row} (${entry.label})`);
    entry.cells.forEach(cell => console.log(`  ${cell.column}: ${JSON.stringify(cell.before)} → ${JSON.stringify(cell.after)}`));
  }
  if (!planned.length) return console.log('Nothing to change.');
  if (!confirm(flags, checkCode(planned.map(({ tab, row, values, cells }) => ({ tab, row, values, cells }))))) return;
  console.log(`Backup: ${await backup(client, config, null, 'before-patch')}`);
  await client.setCells(planned.flatMap(entry => entry.cells.map(cell => ({ tab: entry.tab, column: tables[entry.tab].headers.indexOf(cell.column) + 1, row: entry.row, value: cell.after }))));
  const wrong = [];
  for (const title of titles) {
    const rows = (await client.tab(title)).rows;
    for (const entry of planned.filter(candidate => candidate.tab === title)) {
      const saved = rows.find(row => row.row === entry.row)?.values ?? {};
      entry.cells.filter(cell => saved[cell.column] !== cell.after).forEach(cell => wrong.push(`${title} row ${entry.row} ${cell.column}`));
    }
  }
  if (wrong.length) fail(`${wrong.length} cell(s) read back different: ${wrong.join(', ')}`);
  console.log(`Saved ${count} cell(s).`);
}

const isArchived = values => values.active === false || String(values.active).toLowerCase() === 'false';
// A row with nothing but retired cells is blank too: once those columns go, nothing is left of it.
const isBlank = (values, title) => Object.entries(values).every(([header, value]) => value === '' || (RETIRED_COLUMNS[title] ?? []).includes(header));
const rank = (list, value) => (list.includes(value) ? list.indexOf(value) : list.length);
const byName = (a, b) => String(a).localeCompare(String(b), 'es');
const keyOf = (title, values) => KEYS[title].map(key => values[key]).join('/');

// The order each tab's rows should have, as their current sheet rows. The stock and the prices follow the foods, the
// recipe rows follow the recipes (keeping their own order inside each recipe); blank rows go last.
export function rowOrder(tables) {
  const order = {};
  const sortRows = (title, compare) => [...tables[title].rows]
    .sort((a, b) => isBlank(a.values, title) - isBlank(b.values, title) || compare(a.values, b.values) || a.row - b.row);
  if (tables.Items) {
    order.Items = sortRows('Items', (a, b) => isArchived(a) - isArchived(b) || rank(KIND_ORDER, a.kind) - rank(KIND_ORDER, b.kind)
      || rank(CATEGORY_ORDER, a.cat) - rank(CATEGORY_ORDER, b.cat) || byName(a.cat, b.cat) || byName(a.name, b.name));
  }
  const items = (order.Items ?? []).map(({ values }) => values.id);
  const byItem = (a, b) => rank(items, a.itemId) - rank(items, b.itemId);
  if (tables.Inventory) order.Inventory = sortRows('Inventory', (a, b) => byItem(a, b) || isArchived(a) - isArchived(b));
  if (tables.ItemPrices) order.ItemPrices = sortRows('ItemPrices', (a, b) => byItem(a, b) || byName(a.market, b.market));
  if (tables.Recipes) order.Recipes = sortRows('Recipes', (a, b) => isArchived(a) - isArchived(b) || byName(a.name, b.name));
  const recipes = (order.Recipes ?? []).map(({ values }) => values.id);
  if (tables.RecipeItems) order.RecipeItems = sortRows('RecipeItems', (a, b) => rank(recipes, a.recipeId) - rank(recipes, b.recipeId));
  return Object.fromEntries(Object.entries(order).map(([tab, rows]) => [tab, rows.map(({ row }) => row)]));
}

// The moves that turn `current` into `target` (both lists of the same things), each one up or left to its place.
// Indexes are 0-based positions inside the moved block.
export function movesFor(current, target) {
  const now = [...current];
  const moves = [];
  target.forEach((wanted, index) => {
    const at = now.indexOf(wanted);
    if (at === index) return;
    moves.push({ from: at, to: index });
    now.splice(at, 1);
    now.splice(index, 0, wanted);
  });
  return moves;
}

async function layout(client, config, flags) {
  const schema = backendSchema();
  const { tabs } = await client.meta();
  const tables = {};
  for (const title of Object.keys(schema)) {
    if (!tabs.some(tab => tab.title === title)) fail(`${title}: missing tab. Run migrateSchema first.`);
    tables[title] = await client.tab(title);
  }
  const plans = [];
  const rows = rowOrder(tables);
  for (const [title, expected] of Object.entries(schema)) {
    const { headers, rows: tableRows } = tables[title];
    // Columns move by their header: one without a name, or two with the same, cannot be placed.
    if (headers.some(header => !header.trim()) || new Set(headers).size !== headers.length) fail(`${title}: a column has no header, or two share one. Fix the header row by hand first.`);
    const missing = expected.filter(header => !headers.includes(header));
    if (missing.length) fail(`${title} has no ${missing.join(', ')}. Run migrateSchema first.`);
    const retired = (RETIRED_COLUMNS[title] ?? []).filter(header => headers.includes(header));
    const kept = headers.filter(header => !retired.includes(header));
    const columns = [...expected, ...kept.filter(header => !expected.includes(header))];
    const valuesAt = new Map(tableRows.map(({ row, values }) => [row, values]));
    plans.push({
      title,
      sheetId: tabs.find(tab => tab.title === title).sheetId,
      retired: retired.map(header => ({ header, index: headers.indexOf(header), filled: tableRows.filter(({ values }) => values[header] !== '').length })),
      columnMoves: movesFor(kept, columns),
      columns,
      rowMoves: movesFor(tableRows.map(({ row }) => row), rows[title]),
      // Blank rows end up last, and Google does not send trailing blank rows: only the others are checked.
      rowKeys: rows[title].map(row => valuesAt.get(row)).filter(values => !isBlank(values, title)).map(values => keyOf(title, values)),
    });
  }
  for (const plan of plans) {
    const changes = [
      plan.retired.length && `remove ${plan.retired.map(({ header, filled }) => `${header} (${filled} filled)`).join(', ')}`,
      plan.columnMoves.length && `${plan.columnMoves.length} column move(s): ${plan.columns.join(', ')}`,
      plan.rowMoves.length && `${plan.rowMoves.length} row move(s)`,
    ].filter(Boolean);
    console.log(`${plan.title}: ${changes.length ? changes.join('; ') : 'already in order'}`);
  }
  if (plans.every(plan => !plan.retired.length && !plan.columnMoves.length && !plan.rowMoves.length)) return console.log('Nothing to change.');
  if (!confirm(flags, checkCode(plans.map(({ title, retired, columnMoves, rowMoves, rowKeys }) => ({ title, retired, columnMoves, rowMoves, rowKeys }))))) return;
  console.log(`Backup: ${await backup(client, config, null, 'before-layout')}`);

  // What each tab holds, row by row, without the retired columns: after the layout it must be exactly the same.
  const content = (title, table) => table.rows.filter(({ values }) => !isBlank(values, title))
    .map(({ values }) => JSON.stringify(Object.keys(values).filter(header => !(RETIRED_COLUMNS[title] ?? []).includes(header)).sort().map(header => [header, values[header]])))
    .sort();
  const done = [];
  for (const plan of plans) {
    const requests = [
      // Right to left, so each removal leaves the others where they were.
      ...[...plan.retired].sort((a, b) => b.index - a.index).map(({ index }) => ({ deleteDimension: { range: { sheetId: plan.sheetId, dimension: 'COLUMNS', startIndex: index, endIndex: index + 1 } } })),
      // Every move goes up or left, so its destination reads the same before and after the source leaves.
      ...plan.columnMoves.map(({ from, to }) => ({ moveDimension: { source: { sheetId: plan.sheetId, dimension: 'COLUMNS', startIndex: from, endIndex: from + 1 }, destinationIndex: to } })),
      // Data rows start at sheet index 1: row 1 holds the headers.
      ...plan.rowMoves.map(({ from, to }) => ({ moveDimension: { source: { sheetId: plan.sheetId, dimension: 'ROWS', startIndex: from + 1, endIndex: from + 2 }, destinationIndex: to + 1 } })),
    ];
    if (!requests.length) continue;
    // These calls do not wait for the backend's lock: a save from the app since the preview stops here, before the
    // moves, because it could land on a row or a column that is about to move.
    const now = await client.tab(plan.title);
    if (JSON.stringify(now.raw) !== JSON.stringify(tables[plan.title].raw)) {
      fail(`${plan.title} changed since the preview (a save from the app?) and was left as it was${done.length ? `; already laid out: ${done.join(', ')}` : ''}. Run the preview again.`);
    }
    await client.batch(requests);
    done.push(plan.title);
  }
  const wrong = [];
  for (const plan of plans) {
    const after = await client.tab(plan.title);
    if (JSON.stringify(after.headers) !== JSON.stringify(plan.columns)) wrong.push(`${plan.title} columns`);
    if (JSON.stringify(content(plan.title, after)) !== JSON.stringify(content(plan.title, tables[plan.title]))) wrong.push(`${plan.title} cells`);
    const keys = after.rows.filter(({ values }) => !isBlank(values, plan.title)).map(({ values }) => keyOf(plan.title, values));
    if (JSON.stringify(keys) !== JSON.stringify(plan.rowKeys)) wrong.push(`${plan.title} row order`);
  }
  if (wrong.length) fail(`Read back different: ${wrong.join(', ')}. The backup has everything as it was.`);
  console.log('Laid out: every row reads back the same, in its new place.');
}

async function main(argv) {
  const flags = { yes: false, all: false, force: false, expect: '' };
  const args = [];
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '--yes') flags.yes = true;
    else if (arg === '--all') flags.all = true;
    else if (arg === '--force') flags.force = true;
    else if (arg === '--expect') flags.expect = argv[++index] ?? '';
    else args.push(arg);
  }
  const [command, tab, ...rest] = args;
  if (!['check', 'backup', 'read', 'set', 'append', 'delete', 'patch', 'layout'].includes(command)) fail(USAGE);
  if (['read', 'set', 'append', 'delete', 'patch'].includes(command) && !tab) fail(USAGE);
  if (['set', 'append', 'delete'].includes(command) && !KEYS[tab]) fail(`Only these tabs can be written: ${Object.keys(KEYS).join(', ')}.`);
  if (flags.yes && !flags.expect) fail('--yes needs --expect <code>: run the preview first and use its code.');

  const config = loadConfig();
  // The write scope is only requested to apply a previewed change.
  const client = sheetsClient(config, await getToken(config, flags.yes ? WRITE_SCOPE : READ_SCOPE));
  if (command === 'check') return check(client);
  if (command === 'backup') return console.log(`Backup: ${await backup(client, config, null, 'all')}`);
  if (command === 'layout') return layout(client, config, flags);
  if (command === 'read') {
    const table = await client.tab(tab);
    const selector = parseSelector(rest, table.headers, tab, { all: true });
    return console.log(JSON.stringify(matching(table.rows, selector).map(({ row, values }) => ({ row, ...values })), null, 2));
  }
  if (command === 'set') return setRow(client, config, tab, rest, flags);
  if (command === 'append') return appendRows(client, config, tab, rest, flags);
  if (command === 'patch') return patchRows(client, config, tab, flags);
  return deleteRows(client, config, tab, rest, flags);
}

const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
if (process.argv[1] && samePath(resolve(process.argv[1]), fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error instanceof Stop ? error.message : `Unexpected error: ${error?.message ?? error}`);
    process.exitCode = 1;
  });
}
