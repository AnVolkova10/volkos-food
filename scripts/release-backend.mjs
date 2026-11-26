// Publishes the Apps Script backend in steps: every version is tried on a temporary deployment, against the real
// spreadsheet, before the app's deployment moves to it. Prints no ids or URLs: the app's deployment comes from
// VITE_APPS_SCRIPT_URL in .env, the temporary one from apps-script/.test-deployment and the script from
// apps-script/.clasp.json, all three gitignored.
//
//   npm run backend:release -- push [--force]               upload apps-script/ to the script's head
//   npm run backend:release -- version "<description>"     freeze the head as a numbered version
//   npm run backend:release -- test-deploy <n>              temporary deployment at version n, its columns, then the reads
//   npm run backend:release -- test-redeploy <n>            move the temporary deployment to version n, its columns, then the reads
//   npm run backend:release -- migrate [test|live]          migrateSchema: adds the tabs and columns the version reads
//   npm run backend:release -- reads [test|live]            getBootstrap, the one read the app makes; without the key it must be refused
//   npm run backend:release -- write-check [test|live]      every write action once, on zz_ rows
//   npm run backend:release -- date-check [test|live]       re-saves a stock row with a due date: the date must stay
//   npm run backend:release -- backup                       a backup of every tab (npm run sheets -- backup)
//   npm run backend:release -- diff [before] [after]        two backups cell by cell; by default the last two
//   npm run backend:release -- cleanup                      removes the zz_ rows: sheets.mjs preview, then apply
//   npm run backend:release -- promote <n> "<description>"  points the app's deployment at version n
//   npm run backend:release -- undeploy-test                removes the temporary deployment
//
// The order of a release is in apps-script/README.md. Never `clasp deploy` for the app: it creates another URL.
// A deployment is judged by what update-deployment answers, not by the listing, which lags.
// The key the backend asks for on every request (its WRITE_KEY property) is read from BACKEND_WRITE_KEY, in the
// environment or in .env.release (gitignored), and is only ever sent, never printed.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { KEYS } from './sheets.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// With a lower-case drive letter clasp takes the folder for a symlink and refuses to push.
const PROJECT = join(ROOT, 'apps-script').replace(/^[a-z]:/, drive => drive.toUpperCase());
const TEST_ID_FILE = join(PROJECT, '.test-deployment');
const BACKUP_DIR = join(ROOT, '.sheets-backups');
const CLASP = '@google/clasp@3.4.1';
const TEST_DESCRIPTION = 'temporal: prueba antes de pasar la app';
const ZZ_ITEM = 'zz_prueba';
const ZZ_ITEM_2 = 'zz_prueba_2';
const ZZ_ITEM_3 = 'zz_prueba_3';
const ZZ_ITEM_4 = 'zz_prueba_4';
const ZZ_RECIPE = 'zz_prueba_receta';
const ZZ_RECIPE_2 = 'zz_prueba_receta_2';
const USAGE = `Usage: npm run backend:release -- <command>
  push [--force] | version "<description>" | test-deploy <n> | test-redeploy <n> | migrate [test|live] | reads [test|live]
  write-check [test|live] | date-check [test|live] | backup | diff [before after] | cleanup
  promote <n> "<description>" | undeploy-test`;

class Stop extends Error {}
const fail = message => {
  throw new Stop(message);
};

/** Hides anything long enough to be a deployment, script or spreadsheet id. */
export const maskIds = text => String(text).replace(/[\w-]{30,}/g, '<id>');

/** The deployment id inside VITE_APPS_SCRIPT_URL, or '' when there is none. */
export function deploymentIdFromEnv(envText) {
  return parseEnv(envText).VITE_APPS_SCRIPT_URL?.match(/\/macros\/s\/([\w-]+)\/exec/)?.[1] ?? '';
}

function indexRows(values, keyColumns) {
  const [headers = [], ...rows] = values ?? [];
  const byKey = new Map();
  const repeats = new Map();
  rows.forEach(cells => {
    const row = Object.fromEntries(headers.map((header, column) => [header, cells[column] ?? '']));
    const key = keyColumns.map(column => row[column]).join(' | ');
    const repeat = (repeats.get(key) ?? 0) + 1;
    repeats.set(key, repeat);
    byKey.set(repeat > 1 ? `${key} #${repeat}` : key, row);
  });
  return { headers, byKey };
}

/** What changed between two backups of `npm run sheets -- backup`, per tab. Rows are matched by their key columns. */
export function diffBackups(beforeTabs, afterTabs) {
  return Object.fromEntries(Object.entries(KEYS).map(([tab, keyColumns]) => {
    const before = indexRows(beforeTabs[tab], keyColumns);
    const after = indexRows(afterTabs[tab], keyColumns);
    const changes = [];
    if (JSON.stringify(before.headers) !== JSON.stringify(after.headers)) {
      changes.push(`headers: ${JSON.stringify(before.headers)} -> ${JSON.stringify(after.headers)}`);
    }
    for (const [key, row] of after.byKey) {
      const old = before.byKey.get(key);
      if (!old) {
        changes.push(`+ ${key}`);
        continue;
      }
      for (const header of after.headers) {
        if (JSON.stringify(old[header]) !== JSON.stringify(row[header])) {
          changes.push(`~ ${key} ${header}: ${JSON.stringify(old[header])} -> ${JSON.stringify(row[header])}`);
        }
      }
    }
    for (const key of before.byKey.keys()) if (!after.byKey.has(key)) changes.push(`- ${key}`);
    return [tab, changes];
  }));
}

function clasp(...args) {
  // npx runs through node itself, without a shell, so descriptions keep their accents and quotes on Windows too.
  const npx = process.platform === 'win32'
    ? [process.execPath, join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js')]
    : ['npx'];
  try {
    return execFileSync(npx[0], [...npx.slice(1), '-y', CLASP, ...args], { cwd: PROJECT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    fail(`clasp ${args[0]} failed: ${maskIds(`${error.stdout ?? ''}${error.stderr ?? ''}`.trim() || error.message)}`);
  }
}

const claspJson = output => JSON.parse(output.slice(output.search(/[[{]/)));

function runSheets(args) {
  try {
    return { ok: true, out: execFileSync(process.execPath, [join(ROOT, 'scripts', 'sheets.mjs'), ...args], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) };
  } catch (error) {
    return { ok: false, out: `${error.stdout ?? ''}${error.stderr ?? ''}` };
  }
}

function liveId() {
  const envFile = join(ROOT, '.env');
  if (!existsSync(envFile)) fail("Missing .env: its VITE_APPS_SCRIPT_URL holds the app's deployment.");
  const id = deploymentIdFromEnv(readFileSync(envFile, 'utf8'));
  if (!id) fail('VITE_APPS_SCRIPT_URL in .env is not an Apps Script /exec URL.');
  return id;
}

function testId() {
  if (!existsSync(TEST_ID_FILE)) fail('There is no temporary deployment: run test-deploy <n> first.');
  return readFileSync(TEST_ID_FILE, 'utf8').trim();
}

function deployment(target = 'test') {
  if (target !== 'test' && target !== 'live') fail(USAGE);
  return target === 'live' ? liveId() : testId();
}

/** BACKEND_WRITE_KEY from the environment, or from the given .env.release text; '' when there is none. */
export function writeKeyFrom(environment, envReleaseText = '') {
  return (environment.BACKEND_WRITE_KEY ?? parseEnv(envReleaseText).BACKEND_WRITE_KEY ?? '').trim();
}

function writeKey() {
  const file = join(ROOT, '.env.release');
  return writeKeyFrom(process.env, existsSync(file) ? readFileSync(file, 'utf8') : '');
}

async function call(id, action, payload, key = writeKey()) {
  const url = new URL(`https://script.google.com/macros/s/${id}/exec`);
  if (payload === undefined) {
    url.searchParams.set('action', action);
    if (key) url.searchParams.set('key', key);
  }
  const started = Date.now();
  const response = payload === undefined
    ? await fetch(url)
    : await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, payload, ...(key ? { key } : {}) }),
    });
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = { ok: false, errors: [{ code: 'not_json', message: maskIds(text.slice(0, 160)) }] };
  }
  return { body, ms: Date.now() - started };
}

// A version that reads new columns finds none of its rows until they exist, so the columns come first. Adding
// columns at the end is safe for the version the app still uses: it reads its columns by name.
async function migrate(target = 'test') {
  const { body, ms } = await call(deployment(target), 'migrateSchema');
  const added = Object.entries(body.data?.addedHeaders ?? {}).map(([tab, headers]) => `${tab}: ${headers.join(', ')}`);
  const created = body.data?.createdTabs ?? [];
  const errors = (body.errors ?? []).filter(issue => issue.severity === 'error');
  const changes = [...created.map(tab => `new tab ${tab}`), ...added].join('; ') || 'nothing to add';
  console.log(`${target} migrateSchema: ok=${body.ok} ${changes}${errors.length ? ` errors=${maskIds(errors.map(issue => issue.code).join(','))}` : ''} (${ms} ms)`);
  if (!body.ok || errors.length) fail('migrateSchema failed: the reads would find no rows.');
}

async function reads(target = 'test') {
  const { body, ms } = await call(deployment(target), 'getBootstrap');
  const counts = Object.entries(body.data ?? {}).map(([key, value]) => `${key}=${Array.isArray(value) ? value.length : typeof value}`).join(' ');
  const errors = (body.errors ?? []).filter(issue => issue.severity === 'error');
  console.log(`${target} getBootstrap: ok=${body.ok} ${counts} errors=${errors.length ? maskIds(errors.map(issue => issue.code).join(',')) : 0} (${ms} ms)`);
  if (!body.ok || errors.length) process.exitCode = 1;
  if (!writeKey()) return;
  // With a key stored in the backend, the same read without it must carry nothing.
  const { body: keyless } = await call(deployment(target), 'getBootstrap', undefined, '');
  const refused = !keyless.ok && keyless.errors?.[0]?.code === 'unauthorized' && !keyless.data;
  console.log(`${target} getBootstrap without the key: ${refused ? 'refused' : 'NOT refused'}`);
  if (!refused) process.exitCode = 1;
}

const zzStock = response => response.data?.inventory?.find(row => row.itemId === ZZ_ITEM)?.quantity;
const stockIn = (response, itemId) => response.data?.inventory?.find(row => row.itemId === itemId);
const firstError = response => response.errors?.[0]?.code;
// The write actions on zz_ rows, in an order where each call builds on the last; fifteen calls are refusals on purpose.
// ZZ_RECIPE only names the recipe consumeInventory answers with: it is never created.
export const WRITES = [
  // Version 19 removed the recipe actions of one row at a time: they answer «unknown action» and write nothing.
  ['addRecipe', { id: ZZ_RECIPE, name: 'ZZ prueba' }, r => !r.ok && firstError(r) === 'unknown_action'],
  ['addRecipeItem', { recipeId: ZZ_RECIPE, itemId: ZZ_ITEM, quantity: 1 }, r => !r.ok && firstError(r) === 'unknown_action'],
  ['addItem', { id: ZZ_ITEM, name: 'ZZ prueba', kind: 'ingredient', cat: 'other', unit: 'unit', low: '2', storage: 'counter', market: ['zz'] }, r => r.ok && r.data.item.low === 2],
  ['updateInventoryItem', { itemId: ZZ_ITEM, quantity: 3 }, r => r.ok && r.data.inventoryItem.quantity === 3],
  ['consumeInventory', { recipeId: ZZ_RECIPE, consumptions: [{ itemId: ZZ_ITEM, quantity: 1, unit: 'unit' }] }, r => r.ok && zzStock(r) === 2],
  ['consumeInventory', { recipeId: ZZ_RECIPE, consumptions: [{ itemId: ZZ_ITEM, quantity: 5, unit: 'unit' }] }, r => !r.ok && firstError(r) === 'not_enough_stock'],
  // Taking the 2 left proves the refusal above changed nothing.
  ['consumeInventory', { recipeId: ZZ_RECIPE, consumptions: [{ itemId: ZZ_ITEM, quantity: 2, unit: 'unit' }] }, r => r.ok && zzStock(r) === 0],
  ['updateItem', { originalId: ZZ_ITEM, id: ZZ_ITEM, name: 'ZZ prueba 2', kind: 'ingredient', cat: 'other', unit: 'unit', low: 1, storage: 'counter', market: ['zz'], diet: [], taste: [], base: false, notes: '', active: true, img: '' }, r => r.ok && r.data.item.name === 'ZZ prueba 2'],
  ['upsertItemPrice', { itemId: ZZ_ITEM, market: 'zz', price: 1, quantity: 1 }, r => r.ok && r.data.itemPrice.price === 1],
  // How a food is followed (version 17): a measure needs the size of its container, and state is never deducted.
  ['updateItem', { originalId: ZZ_ITEM, track: 'measure', content: 0 }, r => !r.ok && firstError(r) === 'invalid_number'],
  ['updateItem', { originalId: ZZ_ITEM, track: 'state', container: 'spice jar' }, r => r.ok && r.data.item.track === 'state' && r.data.item.container === 'spice jar'],
  ['updateInventoryItem', { itemId: ZZ_ITEM, state: 'low' }, r => r.ok && r.data.inventoryItem.state === 'low' && r.data.inventoryItem.quantity === 0],
  ['consumeInventory', { recipeId: ZZ_RECIPE, consumptions: [{ itemId: ZZ_ITEM, quantity: 1, unit: 'unit' }] }, r => !r.ok && firstError(r) === 'not_deductible'],
  // A recipe and its ingredients in one request (version 18): a refusal that writes nothing, create, grow (a row
  // rewritten, one added), shrink (one rewritten, one removed: deleting rows only Google can prove) and archive.
  ['addItem', { id: ZZ_ITEM_2, name: 'ZZ prueba 2', kind: 'ingredient', cat: 'other', unit: 'g', low: 0 }, r => r.ok],
  ['saveRecipe', { recipe: { id: ZZ_RECIPE_2, name: 'ZZ receta' }, recipeItems: [{ itemId: ZZ_ITEM_2, quantity: 10 }, { itemId: ZZ_ITEM_2, quantity: 5 }] }, r => !r.ok && firstError(r) === 'duplicate_relation'],
  ['saveRecipe', { recipe: { id: ZZ_RECIPE_2, name: 'ZZ receta', servings: 1 }, recipeItems: [{ itemId: ZZ_ITEM_2, quantity: 10 }] }, r => r.ok && r.data.recipe.servings === 1 && r.data.recipeItems.length === 1 && r.data.recipeItems[0].quantity === 10],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipe: { name: 'ZZ receta 2' }, recipeItems: [{ itemId: ZZ_ITEM_2, quantity: 20 }, { itemId: ZZ_ITEM, requirement: 'optional' }] }, r => r.ok && r.data.recipe.name === 'ZZ receta 2' && r.data.recipe.servings === 1 && r.data.recipeItems.length === 2],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipeItems: [{ itemId: ZZ_ITEM }] }, r => r.ok && r.data.recipeItems.length === 1 && r.data.recipeItems[0].quantity === null],
  // The fields of version 20: a level from 1 to 5 and the occasions read back as text, the flavours as a list; an
  // occasion of before (quick) is dropped and an unknown flavour refused. Bitter is a flavour since version 23.
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipe: { flavor: ['crunchy'] } }, r => !r.ok && firstError(r) === 'invalid_enum'],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipe: { difficulty: 3, occasion: ['everyday', 'quick'], flavor: ['umami', 'bitter'] } }, r => r.ok && r.data.recipe.difficulty === '3' && r.data.recipe.occasion === 'everyday' && r.data.recipe.flavor.join() === 'umami,bitter'],
  // The groups of version 21: «dos de estos» and a whole group optional are saved and read back as sent; a group with
  // fewer options than it takes, or whose rows disagree, is refused.
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipeItems: [{ itemId: ZZ_ITEM_2, quantity: 10, groupId: 'zz', groupRule: 'two_of' }] }, r => !r.ok && firstError(r) === 'group_too_few_options'],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipeItems: [{ itemId: ZZ_ITEM_2, quantity: 10, groupId: 'zz', groupRule: 'two_of' }, { itemId: ZZ_ITEM, groupId: 'zz', groupRule: 'one_of' }] }, r => !r.ok && firstError(r) === 'invalid_group_rule'],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipeItems: [{ itemId: ZZ_ITEM_2, quantity: 10, groupId: 'zz', groupRule: 'two_of' }, { itemId: ZZ_ITEM, groupId: 'zz', groupRule: 'two_of' }] }, r => r.ok && r.data.recipeItems.map(row => `${row.groupRule}/${row.requirement}`).join() === 'two_of/required,two_of/required'],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipeItems: [{ itemId: ZZ_ITEM_2, quantity: 10, groupId: 'zz', groupRule: 'one_of', requirement: 'optional' }, { itemId: ZZ_ITEM, groupId: 'zz', groupRule: 'one_of', requirement: 'optional' }] }, r => r.ok && r.data.recipeItems.map(row => `${row.groupRule}/${row.requirement}`).join() === 'one_of/optional,one_of/optional'],
  // Version 22: «uno o más de estos», which 21 refuses.
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipeItems: [{ itemId: ZZ_ITEM_2, quantity: 10, groupId: 'zz', groupRule: 'one_or_more' }, { itemId: ZZ_ITEM, groupId: 'zz', groupRule: 'one_or_more' }] }, r => r.ok && r.data.recipeItems.map(row => `${row.groupRule}/${row.requirement}`).join() === 'one_or_more/required,one_or_more/required'],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipe: { active: false } }, r => r.ok && r.data.recipe.active === false && r.data.recipe.name === 'ZZ receta 2'],
  // Version 24: a food with its stock and its prices in one request. A refusal that writes nothing, a create with
  // both, an edit of only what changed (the name and the amount), and an edit that leaves the measure as it was.
  ['saveItem', { item: { id: ZZ_ITEM_3, name: 'ZZ prueba 3', kind: 'ingredient', cat: 'other', unit: 'unit' }, prices: [{ market: 'zz', price: -1 }] }, r => !r.ok && firstError(r) === 'invalid_number'],
  ['saveItem', { item: { id: ZZ_ITEM_3, name: 'ZZ prueba 3', kind: 'ingredient', cat: 'other', unit: 'unit', low: 1, market: ['zz'] }, stock: { quantity: 2 }, prices: [{ market: 'zz', price: 5, quantity: 1 }] }, r => r.ok && r.data.item.low === 1 && r.data.inventoryItem.quantity === 2 && r.data.itemPrices[0].price === 5],
  ['saveItem', { originalId: ZZ_ITEM_3, item: { name: 'ZZ prueba 3b' }, stock: { quantity: 1 } }, r => r.ok && r.data.item.name === 'ZZ prueba 3b' && r.data.item.low === 1 && r.data.inventoryItem.quantity === 1 && r.data.itemPrices.length === 0],
  ['saveItem', { originalId: ZZ_ITEM_3, item: { track: 'measure', content: 0 } }, r => !r.ok && firstError(r) === 'invalid_number'],
  // Version 25: what a recipe leaves to keep. Two refusals, a recipe that leaves ZZ_ITEM_3 and an edit that keeps it;
  // cooking that only adds, a refusal that adds nothing either, and one that deducts and adds to a food without a
  // stock row (ZZ_ITEM_2) and to one that goes by state (ZZ_ITEM); then the recipe stops leaving anything.
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipe: { yieldItemId: 'zz_nada', yieldQuantity: 1 } }, r => !r.ok && firstError(r) === 'broken_reference'],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipe: { yieldItemId: ZZ_ITEM_3, yieldQuantity: 0 } }, r => !r.ok && firstError(r) === 'invalid_number'],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipe: { yieldItemId: ZZ_ITEM_3, yieldQuantity: 2 } }, r => r.ok && r.data.recipe.yieldItemId === ZZ_ITEM_3 && r.data.recipe.yieldQuantity === 2],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipe: { name: 'ZZ receta 3' } }, r => r.ok && r.data.recipe.yieldItemId === ZZ_ITEM_3 && r.data.recipe.yieldQuantity === 2],
  // A food that changes its id takes the recipe that leaves it along, and back.
  ['saveItem', { originalId: ZZ_ITEM_3, item: { id: ZZ_ITEM_4 } }, r => r.ok && r.data.item.id === ZZ_ITEM_4],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipe: { name: 'ZZ receta 3b' } }, r => r.ok && r.data.recipe.yieldItemId === ZZ_ITEM_4],
  ['saveItem', { originalId: ZZ_ITEM_4, item: { id: ZZ_ITEM_3 } }, r => r.ok && r.data.item.id === ZZ_ITEM_3],
  ['consumeInventory', { recipeId: ZZ_RECIPE_2, consumptions: [], produced: [{ itemId: ZZ_ITEM_3, quantity: 2, unit: 'unit' }] }, r => r.ok && stockIn(r, ZZ_ITEM_3)?.quantity === 3],
  ['consumeInventory', { recipeId: ZZ_RECIPE_2, consumptions: [{ itemId: ZZ_ITEM_3, quantity: 9, unit: 'unit' }], produced: [{ itemId: ZZ_ITEM_3, quantity: 1, unit: 'unit' }] }, r => !r.ok && firstError(r) === 'not_enough_stock'],
  ['consumeInventory', { recipeId: ZZ_RECIPE_2, consumptions: [{ itemId: ZZ_ITEM_3, quantity: 1, unit: 'unit' }], produced: [{ itemId: ZZ_ITEM_2, quantity: 250, unit: 'g' }, { itemId: ZZ_ITEM }] }, r => r.ok && stockIn(r, ZZ_ITEM_3)?.quantity === 2 && stockIn(r, ZZ_ITEM_2)?.quantity === 250 && stockIn(r, ZZ_ITEM)?.state === 'ok'],
  ['saveRecipe', { originalId: ZZ_RECIPE_2, recipe: { yieldItemId: '' } }, r => r.ok && r.data.recipe.yieldItemId === '' && r.data.recipe.yieldQuantity === null],
  // Version 26: how much one portion of a food is. A refusal, a portion, an edit that keeps it, and taking it away.
  ['saveItem', { originalId: ZZ_ITEM_3, item: { portion: 0 } }, r => !r.ok && firstError(r) === 'invalid_number'],
  ['saveItem', { originalId: ZZ_ITEM_3, item: { portion: 200 } }, r => r.ok && r.data.item.portion === 200],
  ['saveItem', { originalId: ZZ_ITEM_3, item: { name: 'ZZ prueba 3c' } }, r => r.ok && r.data.item.portion === 200],
  ['saveItem', { originalId: ZZ_ITEM_3, item: { portion: null } }, r => r.ok && r.data.item.portion === null],
];

async function writeCheck(target = 'test') {
  const id = deployment(target);
  for (const [action, payload, expected] of WRITES) {
    const { body, ms } = await call(id, action, payload);
    const passed = expected(body);
    console.log(`${passed ? 'ok ' : 'BAD'} ${action} (${ms} ms)${passed ? '' : ` -> ${maskIds(JSON.stringify(body.errors ?? body).slice(0, 300))}`}`);
    if (!passed) process.exitCode = 1;
  }
  if (process.exitCode) console.log('If the backend asked for a key (unauthorized), put BACKEND_WRITE_KEY in .env.release and run again.');
}

async function dateCheck(target = 'test') {
  const id = deployment(target);
  const { body } = await call(id, 'getBootstrap');
  const row = (body.data?.inventory ?? []).find(entry => entry.active !== false && entry.dueDate);
  if (!row) return console.log('No stock row has a due date: nothing to check.');
  // What the app sends when only the quantity changes: the date and the notes it read.
  const { body: answer } = await call(id, 'updateInventoryItem', { itemId: row.itemId, quantity: row.quantity, dueDate: row.dueDate, notes: row.notes });
  const after = answer.data?.inventoryItem?.dueDate;
  console.log(`updateInventoryItem ${row.itemId}: ok=${answer.ok} dueDate ${row.dueDate} -> ${after}`);
  if (!answer.ok || after !== row.dueDate) process.exitCode = 1;
}

function backup() {
  const { ok, out } = runSheets(['backup']);
  console.log(out.trim());
  if (!ok) process.exitCode = 1;
}

function diff(files) {
  if (files.length !== 0 && files.length !== 2) fail(USAGE);
  const latest = () => {
    const names = existsSync(BACKUP_DIR) ? readdirSync(BACKUP_DIR).filter(name => name.endsWith('-all.json')).sort() : [];
    if (names.length < 2) fail('There are fewer than two full backups: run backup first.');
    return names.slice(-2).map(name => join(BACKUP_DIR, name));
  };
  const [beforeFile, afterFile] = files.length ? files : latest();
  const tabs = file => JSON.parse(readFileSync(file, 'utf8')).tabs;
  console.log(`${basename(beforeFile)} -> ${basename(afterFile)}`);
  for (const [tab, changes] of Object.entries(diffBackups(tabs(beforeFile), tabs(afterFile)))) {
    console.log(`${tab}: ${changes.length ? `${changes.length} change(s)` : 'no changes'}`);
    changes.forEach(change => console.log(`  ${change}`));
  }
}

function cleanup() {
  const rows = [
    ['RecipeItems', `recipeId=${ZZ_RECIPE_2}`, '--all'],
    ['Recipes', `id=${ZZ_RECIPE_2}`, '--force'],
    ['ItemPrices', `itemId=${ZZ_ITEM}`, '--all', '--force'],
    ['Inventory', `itemId=${ZZ_ITEM}`, '--force'],
    ['Items', `id=${ZZ_ITEM}`, '--force'],
    ['Inventory', `itemId=${ZZ_ITEM_2}`, '--force'],
    ['Items', `id=${ZZ_ITEM_2}`, '--force'],
    ['ItemPrices', `itemId=${ZZ_ITEM_3}`, '--all', '--force'],
    ['Inventory', `itemId=${ZZ_ITEM_3}`, '--force'],
    ['Items', `id=${ZZ_ITEM_3}`, '--force'],
    // Only if the rename back of version 25's check did not happen.
    ['ItemPrices', `itemId=${ZZ_ITEM_4}`, '--all', '--force'],
    ['Inventory', `itemId=${ZZ_ITEM_4}`, '--force'],
    ['Items', `id=${ZZ_ITEM_4}`, '--force'],
  ];
  for (const [tab, ...selector] of rows) {
    const preview = runSheets(['delete', tab, ...selector]);
    const code = preview.out.match(/--expect (\w+)/)?.[1];
    if (!code) {
      console.log(`${tab}: ${preview.out.trim().split('\n').at(-1)}`);
      continue;
    }
    const applied = runSheets(['delete', tab, ...selector, '--yes', '--expect', code]);
    console.log(applied.out.trim().split('\n').filter(line => !line.startsWith('  row')).join(' | '));
    if (!applied.ok) process.exitCode = 1;
  }
}

const versionArg = value => (/^\d+$/.test(value ?? '') ? value : fail(USAGE));
const textArg = value => (value?.trim() ? value : fail(USAGE));

async function main([command, ...args]) {
  if (command === 'push') {
    const output = clasp('push', '--json', ...(args[0] === '--force' ? ['--force'] : []));
    // With --json, a push that clasp skips prints nothing. It skips when appsscript.json differs from the remote one,
    // line endings included, because it cannot ask; a version made after that would freeze the old code.
    if (!output.includes('[')) fail('clasp skipped the push: appsscript.json differs from the one in Apps Script. Check it and, if the repo is right, run push --force.');
    const files = claspJson(output);
    return console.log(files.length ? `pushed ${files.length} files: ${files.join(', ')}` : 'the script was already up to date');
  }
  if (command === 'version') {
    const answer = claspJson(clasp('create-version', textArg(args[0]), '--json'));
    return console.log(`version ${answer.versionNumber ?? maskIds(JSON.stringify(answer))} created`);
  }
  if (command === 'test-deploy') {
    if (existsSync(TEST_ID_FILE)) fail('A temporary deployment already exists: use test-redeploy <n>, or undeploy-test.');
    const answer = claspJson(clasp('create-deployment', '-V', versionArg(args[0]), '-d', TEST_DESCRIPTION, '--json'));
    const id = answer.deploymentId ?? answer.id;
    if (!id) fail(`Unexpected answer from create-deployment: ${maskIds(JSON.stringify(answer))}`);
    writeFileSync(TEST_ID_FILE, id);
    console.log(`temporary deployment -> version ${args[0]}`);
    await migrate('test');
    return reads('test');
  }
  if (command === 'test-redeploy') {
    const version = versionArg(args[0]);
    const answer = claspJson(clasp('update-deployment', testId(), '-V', version, '-d', TEST_DESCRIPTION, '--json'));
    const now = answer.versionNumber ?? answer.deploymentConfig?.versionNumber;
    console.log(`temporary deployment -> version ${now} (as update-deployment answered)`);
    if (String(now) !== version) fail(`The temporary deployment did not move to version ${version}.`);
    await migrate('test');
    return reads('test');
  }
  if (command === 'migrate') return migrate(args[0]);
  if (command === 'reads') return reads(args[0]);
  if (command === 'write-check') return writeCheck(args[0]);
  if (command === 'date-check') return dateCheck(args[0]);
  if (command === 'backup') return backup();
  if (command === 'diff') return diff(args);
  if (command === 'cleanup') return cleanup();
  if (command === 'promote') {
    const version = versionArg(args[0]);
    const answer = claspJson(clasp('update-deployment', liveId(), '-V', version, '-d', textArg(args[1]), '--json'));
    const now = answer.versionNumber ?? answer.deploymentConfig?.versionNumber;
    console.log(`app deployment -> version ${now} (as update-deployment answered)`);
    if (String(now) !== version) fail(`The app's deployment did not move to version ${version}.`);
    return reads('live');
  }
  if (command === 'undeploy-test') {
    clasp('delete-deployment', testId());
    rmSync(TEST_ID_FILE);
    return console.log('temporary deployment removed');
  }
  fail(USAGE);
}

const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
if (process.argv[1] && samePath(resolve(process.argv[1]), fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error instanceof Stop ? error.message : `Unexpected error: ${maskIds(error?.message ?? error)}`);
    process.exitCode = 1;
  });
}
