// The audit of the spreadsheet (docs/AUDITORIA_PLANILLA.md, 19/11/2026) as a patch for `npm run sheets -- patch`:
// categories by aisle, ids in English, the leftovers from before Sprint 4 in what goes by state, the stock notes moved
// to their food, yerba and coffee measured in big jars, and the recipes' difficulty, occasion, steps, names and
// descriptions. Each rename is written with every row that points to it. It only fills cells: removing columns is
// `npm run sheets -- layout`. Pure and idempotent: planning again on its result gives nothing to do.
//
//   node scripts/migrations/audit.mjs <backup.json> <patch.json> [<migrated-backup.json>]
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REFERENCES } from '../sheets.mjs';
import { applyChanges, rowsOf } from './measures.mjs';

// Ids in English (19/11). The recipe of Notion gets a short name too.
export const ITEM_RENAMES = { berenjena: 'eggplant', lechuga: 'lettuce', zapallo: 'pumpkin', mayonaise: 'mayonnaise', milanesas_de_carne: 'breaded_beef' };
export const RECIPE_RENAMES = { arroz_con_berenjena_asada_y_milanesa_de_soja: 'rice_with_eggplant', pop_corn: 'popcorn' };

// One criterion, the aisle. The tray now comes from the category, and every food stays in the tray it had.
const CATEGORY_RENAMES = { fat: 'oil', dough: 'bakery', pasta: 'carbohydrates' };
export const CATEGORIES = {
  avocado: 'fruit', lemon: 'fruit', potato: 'vegetable', ginger: 'vegetable', butter: 'dairy', capers: 'preserves',
  olives: 'preserves', walnuts: 'nuts', yerba_mate: 'drink', popcorn_kernels: 'carbohydrates', sliced_bread: 'bakery',
};

// Measured in portions of a big jar (19/11): they start at 0, with a quarter of a jar as their minimum.
export const JARS = { yerba_mate: 10, coffee: 50 };

const LEVELS = { easy: 2, medium: 3, hard: 4 };
export const OCCASIONS = ['everyday', 'sharing', 'meal_prep', 'craving', 'to_go', 'special'];
const OLD_OCCASIONS = { regular: 'everyday', guests: 'sharing', comfort: 'craving' };

// One step per line; the names and descriptions agreed for the recipe of Notion, and a typo.
export const RECIPE_FIELDS = {
  toast: { instructions: 'Tostar el pan.\nUntar con la opción disponible.\nServir.' },
  toast_with_eggs: { instructions: 'Tostar el pan.\nFreír huevo.\nServir.' },
  avocado_toast: { instructions: 'Tostar el pan.\nPisar la palta, condimentar y servir sobre las tostadas.' },
  creamy_pasta: {
    description: 'Con opcionales que van saliendo',
    instructions: 'Ir calentando el agua en la pava.\nPoner en la olla.\nCortar vegetales.\nPoner los fideos.\nPoner la crema y servir.',
  },
  rice_with_eggplant: { name: 'Arroz con berenjena', description: 'Asada, con milanesa de soja y verduras' },
};

const list = value => String(value ?? '').split(',').map(entry => entry.trim()).filter(Boolean);
const same = (a, b) => String(a ?? '') === String(b ?? '');
const notesOf = (...parts) => parts.map(part => String(part ?? '').trim()).filter(Boolean)
  .map(part => (/[.!?]$/.test(part) ? part : `${part}.`)).join(' ');

export function planAudit(tabs) {
  const changes = [];
  const renames = [];
  const items = rowsOf(tabs.Items).map(({ values }) => values);
  const stock = rowsOf(tabs.Inventory).map(({ values }) => values).filter(row => row.active !== false && row.active !== 'false');
  const stockOf = id => stock.find(row => row.itemId === id);
  const change = (tab, key, wanted, current) => {
    const set = Object.fromEntries(Object.entries(wanted).filter(([column, value]) => !same(current[column], value)));
    if (Object.keys(set).length) changes.push({ tab, key, set });
  };

  for (const item of items) {
    const id = ITEM_RENAMES[item.id] ?? item.id;
    if (ITEM_RENAMES[item.id]) renames.push({ tab: 'Items', from: item.id, to: id });
    const wanted = { cat: CATEGORIES[id] ?? CATEGORY_RENAMES[item.cat] ?? item.cat };
    if (JARS[id]) Object.assign(wanted, { track: 'measure', unit: 'portion', container: 'big glass flask', content: JARS[id], low: JARS[id] / 4 });
    else if (item.track === 'state') Object.assign(wanted, { unit: 'unit', low: 0 });
    // The note of the stock row joins the food's own: the stock keeps no notes from now on.
    const stockNote = String(stockOf(item.id)?.notes ?? '').trim();
    if (stockNote && !String(item.notes ?? '').includes(stockNote)) wanted.notes = notesOf(item.notes, stockNote);
    change('Items', { id: item.id }, wanted, item);
  }

  for (const row of stock) {
    const item = items.find(candidate => candidate.id === row.itemId);
    if (!item) continue;
    const id = ITEM_RENAMES[item.id] ?? item.id;
    if (JARS[id]) change('Inventory', { itemId: row.itemId }, { quantity: 0, state: '' }, row);
    else if (item.track === 'state') {
      // What goes by state reads its state; the old amount only decided it when the state was empty.
      const amount = Number(row.quantity) || 0;
      const state = row.state || (amount <= 0 ? 'out' : amount <= Number(item.low || 0) ? 'low' : 'ok');
      change('Inventory', { itemId: row.itemId }, { quantity: 0, state }, row);
    }
  }

  for (const recipe of rowsOf(tabs.Recipes).map(({ values }) => values)) {
    const id = RECIPE_RENAMES[recipe.id] ?? recipe.id;
    if (RECIPE_RENAMES[recipe.id]) renames.push({ tab: 'Recipes', from: recipe.id, to: id });
    const level = LEVELS[String(recipe.difficulty).trim()] ?? recipe.difficulty;
    const occasion = list(recipe.occasion).map(value => OLD_OCCASIONS[value] ?? value).filter(value => OCCASIONS.includes(value)).join(', ');
    change('Recipes', { id: recipe.id }, { difficulty: level, occasion, ...RECIPE_FIELDS[id] }, recipe);
  }
  return { changes, renames };
}

// The plan applied to a copy of a backup's tabs, the way the patch writes it.
export function applyAudit(tabs, { changes, renames }) {
  const next = applyChanges(tabs, changes);
  for (const { tab, from, to } of renames) {
    for (const [refTab, column] of REFERENCES[tab]) {
      const values = next[refTab];
      const at = values[0].indexOf(column);
      if (at === -1) continue;
      values.slice(1).forEach(cells => { if (String(cells[at] ?? '') === from) cells[at] = to; });
    }
  }
  return next;
}

const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
if (process.argv[1] && samePath(resolve(process.argv[1]), fileURLToPath(import.meta.url))) {
  const [input, output, migrated] = process.argv.slice(2);
  if (!input || !output) {
    console.error('Usage: node scripts/migrations/audit.mjs <backup.json> <patch.json> [<migrated-backup.json>]');
    process.exit(1);
  }
  const backup = JSON.parse(readFileSync(input, 'utf8'));
  const plan = planAudit(backup.tabs);
  writeFileSync(output, `${JSON.stringify(plan, null, 2)}\n`);
  const cells = plan.changes.reduce((total, entry) => total + Object.keys(entry.set).length, 0);
  console.log(`${plan.changes.length} row(s), ${cells} cell(s), ${plan.renames.length} rename(s) -> ${output}`);
  if (migrated) {
    writeFileSync(migrated, `${JSON.stringify({ ...backup, takenAt: `${backup.takenAt} + audit`, tabs: applyAudit(backup.tabs, plan) }, null, 2)}\n`);
    console.log(`migrated copy -> ${migrated}`);
  }
}
