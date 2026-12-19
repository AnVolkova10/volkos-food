// The spreadsheet the Apps Script backend (apps-script/*.gs) works on, in memory: ranges, sheets and the spreadsheet,
// behaving as Google's do for what the backend calls. The tests run the backend on it (tests/backend/harness.mjs),
// and so does the prueba, in a visitor's browser (src/demo/prueba.ts). One implementation for both.

export type Cell = unknown;
export type Rows = Cell[][];
export type WriteEntry = { sheet: string; op: string; row?: number; column?: number; numRows?: number; numColumns?: number };

export const isEmpty = (cell: Cell) => cell === '' || cell === null || cell === undefined;

export class FakeRange {
  sheet: FakeSheet;
  row: number;
  column: number;
  numRows: number;
  numColumns: number;

  constructor(sheet: FakeSheet, row: number, column: number, numRows: number, numColumns: number) {
    if (row < 1 || column < 1 || numRows < 1 || numColumns < 1) throw new Error(`Bad range ${row},${column},${numRows},${numColumns}`);
    this.sheet = sheet;
    this.row = row;
    this.column = column;
    this.numRows = numRows;
    this.numColumns = numColumns;
  }

  getValues(): Rows {
    return Array.from({ length: this.numRows }, (_, r) => Array.from({ length: this.numColumns }, (_, c) => {
      const cell = this.sheet.rows[this.row - 1 + r]?.[this.column - 1 + c];
      return isEmpty(cell) ? '' : cell;
    }));
  }

  getValue(): Cell {
    return this.getValues()[0][0];
  }

  setValues(values: Rows) {
    if (values.length !== this.numRows || values.some(row => row.length !== this.numColumns)) {
      throw new Error(`The data has ${values.length}x${values[0]?.length} cells but the range has ${this.numRows}x${this.numColumns}`);
    }
    values.forEach((row, r) => row.forEach((value, c) => this.sheet.put(this.row + r, this.column + c, value)));
    this.sheet.log('setValues', this.row, this.column, this.numRows, this.numColumns);
    return this;
  }

  setValue(value: Cell) {
    for (let r = 0; r < this.numRows; r++) for (let c = 0; c < this.numColumns; c++) this.sheet.put(this.row + r, this.column + c, value);
    this.sheet.log('setValue', this.row, this.column, this.numRows, this.numColumns);
    return this;
  }
}

export class FakeSheet {
  spreadsheet: FakeSpreadsheet;
  name: string;
  rows: Rows;

  constructor(spreadsheet: FakeSpreadsheet, name: string, rows: Rows) {
    this.spreadsheet = spreadsheet;
    this.name = name;
    this.rows = rows.map(row => [...row]);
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

  getRange(row: number, column: number, numRows = 1, numColumns = 1) {
    return new FakeRange(this, row, column, numRows, numColumns);
  }

  appendRow(values: Cell[]) {
    const at = this.getLastRow() + 1;
    values.forEach((value, index) => this.put(at, index + 1, value));
    this.log('appendRow', at, 1, 1, values.length);
    return this;
  }

  // Like Google's: the rows below move up.
  deleteRows(rowPosition: number, howMany: number) {
    if (rowPosition < 1 || howMany < 1) throw new Error(`Bad delete ${rowPosition},${howMany}`);
    this.rows.splice(rowPosition - 1, howMany);
    this.log('deleteRows', rowPosition, 1, howMany, 0);
    return this;
  }

  deleteRow(rowPosition: number) {
    return this.deleteRows(rowPosition, 1);
  }

  put(row: number, column: number, value: Cell) {
    while (this.rows.length < row) this.rows.push([]);
    this.rows[row - 1][column - 1] = value;
  }

  log(op: string, row: number, column: number, numRows: number, numColumns: number) {
    this.spreadsheet.record({ sheet: this.name, op, row, column, numRows, numColumns });
  }
}

export class FakeSpreadsheet {
  writes: WriteEntry[];
  onWrite: (entry: WriteEntry) => void;
  sheets: Map<string, FakeSheet>;

  constructor(tabs: Record<string, Rows>) {
    this.writes = [];
    this.onWrite = () => {};
    this.sheets = new Map(Object.entries(tabs).map(([name, rows]) => [name, new FakeSheet(this, name, rows)]));
  }

  getSheetByName(name: string) { return this.sheets.get(name) ?? null; }

  insertSheet(name: string) {
    const sheet = new FakeSheet(this, name, []);
    this.sheets.set(name, sheet);
    this.record({ sheet: name, op: 'insertSheet' });
    return sheet;
  }

  record(entry: WriteEntry) {
    this.onWrite(entry);
    this.writes.push(entry);
  }

  // Every tab as rows, as a backup of the sheet keeps them.
  tabs(): Record<string, Rows> {
    return Object.fromEntries([...this.sheets].map(([name, sheet]) => [name, sheet.rows.map(row => [...row])]));
  }
}

// What the backend answers through: a text output it reads back as JSON.
export const fakeContentService = {
  MimeType: { JSON: 'application/json' },
  createTextOutput: (text: string) => ({ text, mime: '', setMimeType(mime: string) { this.mime = mime; return this; }, getContent() { return this.text; } }),
};
