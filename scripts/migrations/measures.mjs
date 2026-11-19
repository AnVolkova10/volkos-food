// Sprint 4, once: every food followed the way docs/MEDIDAS.md says (counted, measured or by state), measured stock
// stored in its measure, and the 34 recipe rows rewritten in the new units. Pure: backup tabs in, a list of cell
// changes out, for `npm run sheets -- patch`. It runs after backend version 17 added the new columns; curry is not
// here because it is a new food and goes in through the app's API.
//
//   node scripts/migrations/measures.mjs <backup.json> <patch.json> [<migrated-backup.json>] [--rollback <rollback.json>]
//
// The third file is the backup as it would look after the patch, for `npm run backend:local -- --file`. The rollback
// is the same cells with the values the backup had: `npm run sheets -- patch <rollback.json>` puts them back.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const count = (unit = 'unit', extra = {}) => ({ track: 'count', unit, container: '', content: '', ...extra });
const measure = (unit, container, content, extra = {}) => ({ track: 'measure', unit, container, content, ...extra });
const byState = (container = '', extra = {}) => ({ track: 'state', container, content: '', ...extra });
const tool = { track: '', container: '', content: '' };

// Every active food of 18/11, by id. `per`: a counted food whose unit grows (200 sheets make a roll).
export const FOODS = {
  egg: count(),
  onion: count(),
  red_onion: count('unit', { name: 'Cebolla morada' }),
  potato: count(),
  avocado: count(),
  lemon: count(),
  bell_pepper: count(),
  round_zucchini: count(),
  purple_cabbage: count(),
  chicken_breast: count(),
  breaded_chicken: count(),
  breaded_fish: count('unit', { name: 'Milanesa de pescado' }),
  breaded_soy: count(),
  milanesas_de_carne: count('unit', { name: 'Milanesa de carne' }),
  vanilla_pudding: count(),
  sliced_bread: count('slice'),
  empanada_wrappers: count('wrapper'),
  pie_crust: count('wrapper'),
  lentils: count('can'),
  cooked_lentils: count('portion'),
  pocket_tissues: count('package'),
  paper_towels: count('roll', { per: 200 }),

  pasta: measure('g', 'package', 500),
  heavy_cream: measure('ml', 'small box', 200),
  milk: measure('ml', 'carton', 1000),
  grated_cheese: measure('g', 'bag', 175, { name: 'Queso rallado' }),
  tomato_sauce: measure('g', 'box', 520),
  garlic: measure('clove', 'head', 10),
  rice: measure('portion', 'big glass flask', 4),
  cereals: measure('portion', 'big glass flask', 15),
  chocolate_cereal: measure('portion', 'big glass flask', 3),
  popcorn_kernels: measure('portion', 'big glass flask', 20),

  salt: byState(),
  sugar: byState(),
  oil: byState(),
  olive_oil: byState(),
  butter: byState(),
  cream_cheese: byState('', { name: 'Queso crema' }),
  coffee: byState(),
  yerba_mate: byState('big glass flask'),
  bay_leaves: byState('big glass flask'),
  crushed_red_pepper: byState('big glass flask'),
  oregano: byState('medium glass flask'),
  provencal: byState('medium glass flask'),
  black_pepper: byState('plastic flask'),
  smoked_paprika: byState('plastic flask'),
  walnuts: byState('plastic flask'),
  curry: byState('spice jar'),
  mayonaise: byState(),
  mustard: byState(),
  ketchup: byState(),
  soy_sauce: byState(),
  honey: byState(),
  vanilla_extract: byState(),
  olives: byState(),
  capers: byState(),
  ginger: byState(),

  pot: tool,
  frying_pan: tool,
  grill_pan: tool,
  wok: tool,
};

// The same food twice: «Lata de lentejas» goes into «Lentejas», which already counts cans.
export const ARCHIVED = ['canned_lentils'];

export const RECIPE_NAMES = { toast_with_eggs: 'Tostadas con huevo' };

// Amounts that are not a plain conversion: the dessert takes one portion, a third of the jar, where it used 0.3.
export const RECIPE_AMOUNTS = { 'cereal_pudding::chocolate_cereal': 1 };

// Products of decimals in binary (0.7 × 10 = 7.000000000000001) come back exact.
const exact = value => Math.round(value * 1e6) / 1e6;

export function rowsOf(values) {
  const [headers = [], ...rows] = values ?? [];
  return rows.map((cells, index) => ({ row: index + 2, values: Object.fromEntries(headers.map((header, column) => [header, cells[column] ?? ''])) }));
}

const numberOr = (value, fallback) => (value === '' || value === null || value === undefined ? fallback : Number(value));

// The changes, as { tab, key, set }: only what differs from the backup. Amounts convert only while the food is
// still in its old unit, so planning again on a migrated sheet changes nothing instead of converting twice.
export function planMeasures(tabs) {
  const changes = [];
  const change = (tab, key, current, wanted) => {
    const set = Object.fromEntries(Object.entries(wanted).filter(([column, value]) => current[column] !== value));
    if (Object.keys(set).length) changes.push({ tab, key, set });
  };
  const items = rowsOf(tabs.Items).map(({ values }) => values);
  const itemById = new Map(items.map(item => [item.id, item]));
  // Measured foods convert by their content, counted ones that change unit by `per`; once in the new unit, by 1.
  const factorOf = id => {
    const spec = FOODS[id];
    const item = itemById.get(id);
    if (!spec || !item || item.unit === spec.unit) return 1;
    if (spec.track === 'measure') return spec.content;
    return spec.per ? 1 / spec.per : 1;
  };

  for (const item of items) {
    if (ARCHIVED.includes(item.id)) {
      change('Items', { id: item.id }, item, { active: false });
      continue;
    }
    if (item.active === false) continue;
    const spec = FOODS[item.id];
    if (!spec) throw new Error(`Food without a decision in docs/MEDIDAS.md: ${item.id} (${item.name})`);
    const wanted = { track: spec.track, container: spec.container, content: spec.content };
    if (spec.name) wanted.name = spec.name;
    if (spec.unit) wanted.unit = spec.unit;
    if (factorOf(item.id) !== 1) wanted.low = exact(numberOr(item.low, 0) * factorOf(item.id));
    change('Items', { id: item.id }, item, wanted);
  }

  for (const row of rowsOf(tabs.Inventory).map(({ values }) => values)) {
    if (row.active === false) continue;
    if (ARCHIVED.includes(row.itemId)) {
      change('Inventory', { itemId: row.itemId }, row, { active: false });
      continue;
    }
    const spec = FOODS[row.itemId];
    if (!spec) continue;
    // A food already followed by state keeps the state it has.
    if (spec.track === 'state' && !row.state) change('Inventory', { itemId: row.itemId }, row, { state: 'ok' });
    if (factorOf(row.itemId) !== 1) change('Inventory', { itemId: row.itemId }, row, { quantity: exact(numberOr(row.quantity, 0) * factorOf(row.itemId)) });
  }

  for (const recipe of rowsOf(tabs.Recipes).map(({ values }) => values)) {
    if (RECIPE_NAMES[recipe.id]) change('Recipes', { id: recipe.id }, recipe, { name: RECIPE_NAMES[recipe.id] });
  }

  for (const row of rowsOf(tabs.RecipeItems).map(({ values }) => values)) {
    const spec = FOODS[row.itemId];
    const item = itemById.get(row.itemId);
    if (!spec || !item) throw new Error(`Recipe row with an unknown food: ${row.recipeId} / ${row.itemId}`);
    const wanted = row.requirement === 'base' ? { requirement: 'required' } : {};
    const old = numberOr(row.quantity, null);
    const special = RECIPE_AMOUNTS[`${row.recipeId}::${row.itemId}`];
    if (spec.track === 'state' || item.kind === 'tool') Object.assign(wanted, { quantity: '', unit: '' });
    else if (row.unit !== spec.unit) {
      // Still in the old unit: the same amount, converted (an empty amount counted as one).
      const factor = spec.track === 'measure' ? spec.content : spec.per ? 1 / spec.per : 1;
      Object.assign(wanted, { unit: spec.unit, quantity: special ?? (old === null && factor === 1 ? '' : exact((old ?? 1) * factor)) });
    }
    change('RecipeItems', { recipeId: row.recipeId, itemId: row.itemId }, row, wanted);
  }

  return changes;
}

// The same cells, with the values the backup had: applying it after the patch leaves the rows as they were.
export function invertChanges(tabs, changes) {
  const KEYS = { Items: ['id'], Inventory: ['itemId'], Recipes: ['id'], RecipeItems: ['recipeId', 'itemId'] };
  return changes.map(({ tab, key, set }) => {
    const row = rowsOf(tabs[tab]).map(({ values }) => values).find(values => KEYS[tab].every(column => String(values[column]) === key[column]));
    if (!row) throw new Error(`${tab} ${JSON.stringify(key)} is not in the backup`);
    return { tab, key, set: Object.fromEntries(Object.keys(set).map(column => [column, row[column] ?? ''])) };
  });
}

// The backup with the changes in it, adding any column the changes name: what the sheet holds after the patch.
export function applyChanges(tabs, changes) {
  const KEYS = { Items: ['id'], Inventory: ['itemId'], Recipes: ['id'], RecipeItems: ['recipeId', 'itemId'] };
  const next = Object.fromEntries(Object.entries(tabs).map(([tab, values]) => [tab, values.map(row => [...row])]));
  for (const { tab, key, set } of changes) {
    const values = next[tab];
    for (const column of Object.keys(set)) if (!values[0].includes(column)) values[0].push(column);
    const headers = values[0];
    const matches = values.slice(1).filter(cells => KEYS[tab].every(column => String(cells[headers.indexOf(column)] ?? '') === key[column]));
    if (matches.length !== 1) throw new Error(`${tab} ${JSON.stringify(key)}: ${matches.length} rows match`);
    for (const [column, value] of Object.entries(set)) matches[0][headers.indexOf(column)] = value;
  }
  return next;
}

const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
if (process.argv[1] && samePath(resolve(process.argv[1]), fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const rollbackAt = args.indexOf('--rollback');
  const rollback = rollbackAt === -1 ? '' : args.splice(rollbackAt, 2)[1];
  const [input, output, migrated] = args;
  if (!input || !output) {
    console.error('Usage: node scripts/migrations/measures.mjs <backup.json> <patch.json> [<migrated-backup.json>]');
    process.exit(1);
  }
  const backup = JSON.parse(readFileSync(input, 'utf8'));
  const changes = planMeasures(backup.tabs);
  writeFileSync(output, `${JSON.stringify({ changes }, null, 2)}\n`);
  const cells = changes.reduce((total, entry) => total + Object.keys(entry.set).length, 0);
  console.log(`${changes.length} row(s), ${cells} cell(s) -> ${output}`);
  if (migrated) {
    writeFileSync(migrated, `${JSON.stringify({ ...backup, takenAt: `${backup.takenAt} + measures`, tabs: applyChanges(backup.tabs, changes) }, null, 2)}\n`);
    console.log(`migrated copy -> ${migrated}`);
  }
  if (rollback) {
    writeFileSync(rollback, `${JSON.stringify({ changes: invertChanges(backup.tabs, changes) }, null, 2)}\n`);
    console.log(`rollback -> ${rollback}`);
  }
}
