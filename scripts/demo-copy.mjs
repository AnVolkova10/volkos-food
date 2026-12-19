// Writes src/demo/kitchen.json, the copy of Ángela's kitchen the prueba starts from (Ángela, 19/12: it carries
// everything, notes and prices too, and it is public: it travels with the app).
//   npm run sheets -- backup && npm run demo:copy      from the latest backup of the sheet
//   npm run demo:copy -- <backup.json>                 from a given one
// Only the five tabs go, one row per line: not the spreadsheet's title, nothing else of it.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { backendSchema } from './sheets.mjs';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const TABS = ['Items', 'Inventory', 'ItemPrices', 'Recipes', 'RecipeItems'];
const OUT = join(ROOT, 'src', 'demo', 'kitchen.json');

const given = process.argv[2];
const backups = join(ROOT, '.sheets-backups');
const file = given ? resolve(given) : join(backups, readdirSync(backups).filter(name => name.endsWith('-all.json')).sort().at(-1) ?? '');
const backup = JSON.parse(readFileSync(file, 'utf8'));
const schema = backendSchema();

for (const tab of TABS) {
  const headers = backup.tabs?.[tab]?.[0];
  if (!Array.isArray(headers)) throw new Error(`The backup has no ${tab} tab.`);
  const missing = schema[tab].filter(header => !headers.includes(header));
  if (missing.length) throw new Error(`${tab} lacks ${missing.join(', ')}: take a new backup.`);
}

const lines = TABS.map(tab => `"${tab}":[\n${backup.tabs[tab].map(row => JSON.stringify(row)).join(',\n')}\n]`);
writeFileSync(OUT, `{"copiedAt":${JSON.stringify(backup.takenAt)},"tabs":{\n${lines.join(',\n')}\n}}\n`);
console.log(`${OUT}: the kitchen of ${backup.takenAt}, ${TABS.map(tab => `${backup.tabs[tab].length - 1} ${tab}`).join(', ')}.`);
