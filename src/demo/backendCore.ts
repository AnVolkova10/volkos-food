// The Apps Script backend run outside Google, over an in-memory spreadsheet: the same files, in the same order, with
// the same four services as the tests (tests/backend/harness.mjs). The prueba runs it in a visitor's browser, so the
// app behaves exactly as it does against the real sheet. No key is set: the copy is the visitor's own.
import { FakeSpreadsheet, fakeContentService } from './fakeGoogle.ts';
import type { Rows } from './fakeGoogle.ts';

export const PRUEBA_SHEET_ID = 'prueba';

type Output = { getContent(): string };
type Entry = { doGet: (event: unknown) => Output; doPost: (event: unknown) => Output };

export type Backend = {
  spreadsheet: FakeSpreadsheet;
  get: (action: string, parameters?: Record<string, string>) => unknown;
  post: (action: string, payload?: unknown) => unknown;
};

// `sources`: each .gs file's text by its path; they run sorted by path, as Apps Script and the tests load them.
export function runBackend(sources: Record<string, string>, tabs: Record<string, Rows>): Backend {
  const spreadsheet = new FakeSpreadsheet(tabs);
  let held = false;
  const lock = {
    tryLock: () => { if (held) return false; held = true; return true; },
    waitLock() { if (!lock.tryLock()) throw new Error('Lock timeout'); },
    releaseLock: () => { held = false; },
    hasLock: () => held,
  };
  const services: Record<string, unknown> = {
    SpreadsheetApp: {
      flush() {},
      openById(id: string) {
        if (id !== PRUEBA_SHEET_ID) throw new Error(`Unknown spreadsheet ${id}`);
        return spreadsheet;
      },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (key: string) => (key === 'SPREADSHEET_ID' ? PRUEBA_SHEET_ID : null) }) },
    LockService: { getScriptLock: () => lock },
    ContentService: fakeContentService,
  };
  const names = Object.keys(services);
  const code = Object.keys(sources).sort().map(path => sources[path]).join('\n;\n');
  // A function body, not a module: Apps Script code is not strict, and its top-level functions call each other.
  const entry = new Function(...names, `${code}\nreturn { doGet: doGet, doPost: doPost };`)(...names.map(name => services[name])) as Entry;
  const parse = (output: Output) => JSON.parse(output.getContent()) as unknown;
  return {
    spreadsheet,
    get: (action, parameters = {}) => parse(entry.doGet({ parameter: { action, ...parameters } })),
    post: (action, payload = {}) => parse(entry.doPost({ postData: { contents: JSON.stringify({ action, payload }) } })),
  };
}
