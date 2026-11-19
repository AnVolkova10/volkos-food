// Runs the Apps Script backend in Node against an in-memory spreadsheet and the few Google services it uses.
// It proves the script's own logic; it cannot prove how Google's runtime behaves (that is checked on a
// temporary deployment before every release, see apps-script/README.md).
import { readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { backendSchema } from '../../scripts/sheets.mjs';

const SCRIPT_DIR = new URL('../../apps-script/', import.meta.url);
export const SCHEMA = backendSchema();
const isEmpty = cell => cell === '' || cell === null || cell === undefined;

class FakeRange {
  constructor(sheet, row, column, numRows, numColumns) {
    if (row < 1 || column < 1 || numRows < 1 || numColumns < 1) throw new Error(`Bad range ${row},${column},${numRows},${numColumns}`);
    Object.assign(this, { sheet, row, column, numRows, numColumns });
  }

  getValues() {
    return Array.from({ length: this.numRows }, (_, r) => Array.from({ length: this.numColumns }, (_, c) => {
      const cell = this.sheet.rows[this.row - 1 + r]?.[this.column - 1 + c];
      return isEmpty(cell) ? '' : cell;
    }));
  }

  getValue() {
    return this.getValues()[0][0];
  }

  setValues(values) {
    if (values.length !== this.numRows || values.some(row => row.length !== this.numColumns)) {
      throw new Error(`The data has ${values.length}x${values[0]?.length} cells but the range has ${this.numRows}x${this.numColumns}`);
    }
    values.forEach((row, r) => row.forEach((value, c) => this.sheet.put(this.row + r, this.column + c, value)));
    this.sheet.log('setValues', this.row, this.column, this.numRows, this.numColumns);
    return this;
  }

  setValue(value) {
    for (let r = 0; r < this.numRows; r++) for (let c = 0; c < this.numColumns; c++) this.sheet.put(this.row + r, this.column + c, value);
    this.sheet.log('setValue', this.row, this.column, this.numRows, this.numColumns);
    return this;
  }
}

class FakeSheet {
  constructor(spreadsheet, name, rows) {
    Object.assign(this, { spreadsheet, name, rows: rows.map(row => [...row]) });
  }

  getName() { return this.name; }

  getLastRow() {
    for (let index = this.rows.length; index > 0; index--) if (this.rows[index - 1].some(cell => !isEmpty(cell))) return index;
    return 0;
  }

  getLastColumn() {
    return this.rows.reduce((max, row) => {
      for (let index = row.length; index > max; index--) if (!isEmpty(row[index - 1])) return index;
      return max;
    }, 0);
  }

  getRange(row, column, numRows = 1, numColumns = 1) {
    return new FakeRange(this, row, column, numRows, numColumns);
  }

  appendRow(values) {
    const at = this.getLastRow() + 1;
    values.forEach((value, index) => this.put(at, index + 1, value));
    this.log('appendRow', at, 1, 1, values.length);
    return this;
  }

  // Like Google's: the rows below move up.
  deleteRows(rowPosition, howMany) {
    if (rowPosition < 1 || howMany < 1) throw new Error(`Bad delete ${rowPosition},${howMany}`);
    this.rows.splice(rowPosition - 1, howMany);
    this.log('deleteRows', rowPosition, 1, howMany, 0);
    return this;
  }

  deleteRow(rowPosition) {
    return this.deleteRows(rowPosition, 1);
  }

  put(row, column, value) {
    while (this.rows.length < row) this.rows.push([]);
    this.rows[row - 1][column - 1] = value;
  }

  log(op, row, column, numRows, numColumns) {
    this.spreadsheet.record({ sheet: this.name, op, row, column, numRows, numColumns });
  }
}

class FakeSpreadsheet {
  constructor(tabs) {
    this.writes = [];
    this.onWrite = () => {};
    this.sheets = new Map(Object.entries(tabs).map(([name, rows]) => [name, new FakeSheet(this, name, rows)]));
  }

  getSheetByName(name) { return this.sheets.get(name) ?? null; }

  insertSheet(name) {
    const sheet = new FakeSheet(this, name, []);
    this.sheets.set(name, sheet);
    this.record({ sheet: name, op: 'insertSheet' });
    return sheet;
  }

  record(entry) {
    this.onWrite(entry);
    this.writes.push(entry);
  }
}

// Rows given as objects keyed by header; missing fields become empty cells.
export function table(tab, rows, headers = SCHEMA[tab]) {
  return [headers, ...rows.map(row => headers.map(header => (header in row ? row[header] : '')))];
}

// One row for a tab that already exists, in that tab's own column order: tests never depend on positions.
export function row(values, cells) {
  return values[0].map(header => (header in cells ? cells[header] : ''));
}

// Changes cells of the first row whose cells match `where`, by column name.
export function edit(values, where, cells) {
  const [headers] = values;
  const found = values.slice(1).find(candidate => Object.entries(where).every(([column, value]) => candidate[headers.indexOf(column)] === value));
  if (!found) throw new Error(`No row matches ${JSON.stringify(where)}`);
  for (const [column, value] of Object.entries(cells)) {
    const at = headers.indexOf(column);
    if (at === -1) throw new Error(`No column ${column}`);
    found[at] = value;
  }
  return found;
}

export function loadBackend({ tabs, properties = { SPREADSHEET_ID: 'sheet-under-test' }, lockFree = true } = {}) {
  const spreadsheet = new FakeSpreadsheet(tabs);
  const lock = { attempts: 0, held: false, acquired: 0, released: 0, writesWhileHeld: 0, writesWithoutLock: 0 };
  const opened = [];
  const sandbox = {
    Date,
    console,
    SpreadsheetApp: {
      flush() {},
      openById(id) {
        opened.push(id);
        if (id !== properties.SPREADSHEET_ID) throw new Error(`Unknown spreadsheet ${id}`);
        return spreadsheet;
      },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: key => properties[key] ?? null }) },
    LockService: {
      getScriptLock: () => ({
        tryLock() { lock.attempts++; if (!lockFree || lock.held) return false; lock.held = true; lock.acquired++; return true; },
        waitLock(timeout) { if (!this.tryLock(timeout)) throw new Error('Lock timeout'); },
        releaseLock() { if (lock.held) { lock.held = false; lock.released++; } },
        hasLock: () => lock.held,
      }),
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: text => ({ text, mime: '', setMimeType(mime) { this.mime = mime; return this; }, getContent() { return this.text; } }),
    },
  };
  vm.createContext(sandbox);
  for (const file of readdirSync(SCRIPT_DIR).filter(name => name.endsWith('.gs')).sort()) {
    vm.runInContext(readFileSync(new URL(file, SCRIPT_DIR), 'utf8'), sandbox, { filename: file });
  }
  // Every write made while the lock is held, or not, so tests can check that saves are serialised.
  spreadsheet.onWrite = () => { if (lock.held) lock.writesWhileHeld++; else lock.writesWithoutLock++; };

  const parse = output => JSON.parse(output.getContent());
  return {
    spreadsheet,
    lock,
    opened,
    run: source => vm.runInContext(source, sandbox),
    get: (action, parameters = {}) => parse(vm.runInContext('doGet', sandbox)({ parameter: { action, ...parameters } })),
    post: (action, payload = {}, { key } = {}) => parse(vm.runInContext('doPost', sandbox)({ postData: { contents: JSON.stringify(key === undefined ? { action, payload } : { action, payload, key }) } })),
    rows(tab) {
      const [headers = [], ...rows] = spreadsheet.getSheetByName(tab).rows;
      return rows.filter(row => row.some(cell => !isEmpty(cell))).map(row => Object.fromEntries(headers.map((header, index) => [header, isEmpty(row[index]) ? '' : row[index]])));
    },
    writes: () => spreadsheet.writes.filter(entry => entry.op !== 'insertSheet'),
    clearWrites: () => { spreadsheet.writes.length = 0; },
  };
}

// A small kitchen shaped like the real one: units, a real date cell, a base item, a tool, a supply,
// a preparation, alternatives and a recipe that repeats an ingredient.
export function kitchen() {
  return {
    Items: table('Items', [
      { id: 'egg', name: 'Huevo', kind: 'ingredient', cat: 'protein', unit: 'unit', img: 'art:huevo', market: 'coto, mayorista', storage: 'fridge', diet: 'vegetarian', taste: 'salty', base: false, low: 5, notes: 'Nº 2', active: true },
      { id: 'pasta', name: 'Fideos', kind: 'ingredient', cat: 'carbohydrates', unit: 'unit', market: 'coto', storage: 'bottom counter', base: false, low: 1, active: true },
      { id: 'butter', name: 'Manteca', kind: 'ingredient', cat: 'fat', unit: 'g', market: 'coto', storage: 'fridge', base: true, low: 30, active: true },
      { id: 'cream', name: 'Crema de leche', kind: 'ingredient', cat: 'dairy', unit: 'unit', storage: 'fridge', base: false, low: 0, active: true },
      { id: 'onion', name: 'Cebolla', kind: 'ingredient', cat: 'vegetable', unit: 'unit', base: false, low: 1, active: true },
      { id: 'red_onion', name: 'Cebolla morada', kind: 'ingredient', cat: 'vegetable', unit: 'unit', base: false, low: 0, active: true },
      { id: 'soy_sauce', name: 'Salsa de soja', kind: 'ingredient', cat: 'dressing', unit: 'unit', base: true, low: 0, active: true },
      { id: 'pan', name: 'Sartén', kind: 'tool', cat: 'cookware', unit: 'unit', base: true, low: 0, active: true },
      { id: 'tissues', name: 'Pañuelitos', kind: 'supply', cat: 'cleaning', unit: 'unit', market: 'transfeministas', base: true, low: 0, active: true },
      { id: 'cooked_lentils', name: 'Lentejas cocidas', kind: 'prep', cat: 'batch', unit: 'unit', base: false, low: 0, active: true },
    ]),
    Inventory: table('Inventory', [
      { itemId: 'egg', quantity: 22, updatedAt: '2026-11-18T02:05:36.645Z', active: true },
      { itemId: 'pasta', quantity: 2.4, updatedAt: '2026-11-18T01:30:00.000Z', active: true },
      { itemId: 'butter', quantity: 250, active: true },
      { itemId: 'cream', quantity: 1, notes: 'Las livianas son de 200ml', active: true },
      { itemId: 'onion', quantity: 0, active: true },
      { itemId: 'red_onion', quantity: 2, active: true },
      { itemId: 'soy_sauce', quantity: 1, dueDate: new Date(2028, 3, 1), notes: 'abierta', updatedAt: '2026-06-19T10:00:00.000Z', active: true },
      { itemId: 'pan', quantity: 1, active: true },
      { itemId: 'tissues', quantity: 4, active: true },
    ]),
    ItemPrices: table('ItemPrices', [
      { itemId: 'egg', market: 'coto', price: 1000, currency: 'ARS', quantity: 12, unit: 'unit', active: true },
    ]),
    Recipes: table('Recipes', [
      { id: 'creamy_pasta', name: 'Fideos con crema', time: 30, difficulty: 'easy', meal: 'lunch, dinner', occasion: 'quick', active: true },
      { id: 'butter_pasta', name: 'Fideos con manteca', time: 25, difficulty: 'easy', meal: 'lunch, dinner', active: true },
      { id: 'egg_twice', name: 'Huevos dobles', servings: 1, time: 5, active: true },
    ]),
    RecipeItems: table('RecipeItems', [
      { recipeId: 'creamy_pasta', itemId: 'pasta', quantity: 0.3, unit: 'unit', requirement: 'required' },
      { recipeId: 'creamy_pasta', itemId: 'cream', quantity: 0.75, unit: 'unit', requirement: 'required' },
      { recipeId: 'creamy_pasta', itemId: 'onion', quantity: 1, unit: 'unit', requirement: 'required', groupId: 'cebollas', groupRule: 'one_of' },
      { recipeId: 'creamy_pasta', itemId: 'red_onion', quantity: 1, unit: 'unit', requirement: 'required', groupId: 'cebollas', groupRule: 'one_of' },
      { recipeId: 'creamy_pasta', itemId: 'pan', unit: 'unit', requirement: 'required' },
      { recipeId: 'butter_pasta', itemId: 'pasta', quantity: 0.3, unit: 'unit', requirement: 'required' },
      { recipeId: 'butter_pasta', itemId: 'butter', quantity: 10, unit: 'g', requirement: 'required' },
      { recipeId: 'egg_twice', itemId: 'egg', quantity: 1, unit: 'unit', requirement: 'required' },
      { recipeId: 'egg_twice', itemId: 'egg', quantity: 2, unit: 'unit', requirement: 'required' },
    ]),
  };
}
