import { readWriteKey } from './writeKey';

// A device without the key is a visitor's, and runs the prueba: the whole app on a copy of Ángela's kitchen, with
// nothing sent to her sheet (Ángela, 19/12). Decided once, when the app loads: going in or out of the prueba reloads
// the page, so nothing of one ever shows in the other.
export const DEMO = !readWriteKey();

// Where the visitor's kitchen stays in their browser (src/demo/browser.ts).
export const PRUEBA_STORAGE_KEY = 'volkos-food:prueba:v1';

// «Empezar de nuevo», and the key going in: the visitor's kitchen is forgotten.
export function forgetPrueba() {
  try { localStorage.removeItem(PRUEBA_STORAGE_KEY); } catch { /* storage unavailable: nothing was kept */ }
}

// Going in or out of the prueba: the page loads again, at the table.
export function reloadAtTheTable() {
  history.replaceState(null, '', `${location.pathname}${location.search}#/`);
  location.reload();
}
