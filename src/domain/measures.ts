// How each food is followed and shown (docs/MEDIDAS.md). The one place that knows a measured food is stored in its
// measure (grams, portions) and shown in containers, and the one rule for how much is left. Screens ask here.
import type { InventoryItem, Item, ItemTrack, StockState } from '@/types';
import { formatNumber, formatQuantity, isCountable, nudge, pieces, quantityBadge, quantityStep, roundQuantity, stackOf } from '../utils/quantity.ts';
import type { Stack } from '../utils/quantity.ts';

type Followed = Pick<Item, 'kind' | 'track' | 'content'>;
type Shown = Followed & Pick<Item, 'unit' | 'container'>;
type StockRow = Pick<InventoryItem, 'quantity'> & Partial<Pick<InventoryItem, 'state'>>;

// A tool is there or not, by its count. A measured food without the size of its container is counted: nothing is
// ever divided by zero.
export function trackOf(item: Followed): ItemTrack {
  if (item.kind === 'tool') return 'count';
  if (item.track === 'state') return 'state';
  if (item.track === 'measure' && typeof item.content === 'number' && item.content > 0) return 'measure';
  return 'count';
}

export const isByState = (item: Followed) => trackOf(item) === 'state';
export const isMeasured = (item: Followed) => trackOf(item) === 'measure';

// Only ingredients and preparations leave the stock when cooking, and never what is followed by state.
export const isDeductible = (item: Followed) => (item.kind === 'ingredient' || item.kind === 'prep') && !isByState(item);

// The one rule for how much is left. Gone wins over running low: at 0 it «se terminó», it never «queda poco».
// Preparations are not bought, so they are either there or gone. A food followed by state says it itself.
export function stockStatus(item: Followed & Pick<Item, 'low'>, row: StockRow | null | undefined): StockState {
  if (isByState(item)) {
    const state = row?.state;
    if (state === 'ok' || state === 'low' || state === 'out') return state;
    // A row saved before the food was followed by state: what its amount says.
    return row && Number.isFinite(row.quantity) && roundQuantity(row.quantity) > 0 ? 'ok' : 'out';
  }
  const quantity = row?.quantity ?? 0;
  if (!Number.isFinite(quantity) || roundQuantity(quantity) <= 0) return 'out';
  if (item.kind !== 'prep' && quantity <= item.low) return 'low';
  return 'ok';
}

// A list of what runs out, split by that same rule.
export function splitRunningOut<T extends { status: StockState }>(entries: T[]) {
  return { gone: entries.filter(entry => entry.status === 'out'), low: entries.filter(entry => entry.status === 'low') };
}

export const STATE_WORDS: Record<StockState, string> = { ok: 'hay', low: 'queda poco', out: 'no hay' };

export type StockView = { unit: string; step: number; scale: number };

// How the stock reads on screen: a measured food in its containers, a quarter at a time; anything else in its unit.
export function stockView(item: Shown): StockView {
  if (isMeasured(item)) return { unit: item.container || 'container', step: 0.25, scale: item.content as number };
  return { unit: item.unit, step: quantityStep(item.unit), scale: 1 };
}

// From what the sheet stores to what the screen shows, and back: 1200 g are 2,4 packages of 500 g.
export const toShown = (item: Shown, stored: number) => roundQuantity(stored / stockView(item).scale);
export const toStored = (item: Shown, shown: number) => roundQuantity(shown * stockView(item).scale);

// What is measured one at a time, in units, portions or cloves, is typed and kept in whole pieces wherever an amount is
// typed: its card, its form and «Lo comprado» (Ángela, 24/11 to 26/11). 4 hot dog buns, not 0,67 packages: a package
// of 6 cannot be typed in exact quarters. Its containers go underneath. Only grams and millilitres are typed in
// containers, a quarter at a time, which is exact: a quarter of 500 g is 125 g.
const ONE_AT_A_TIME = new Set(['unit', 'portion', 'clove']);
export const isPieceMeasure = (unit: string) => ONE_AT_A_TIME.has(unit.trim().toLowerCase());
export const countsInPieces = (item: Shown) => isMeasured(item) && isPieceMeasure(item.unit);

// A number of pieces a hair off a whole one is that whole one: typed in containers before, 4 of 6 buns were saved as
// 0,666 × 6 = 3,996 (24/11). The hair is a thousandth of a container, so a real half, as 62,5 portions of coffee, or a
// real third of a jar of rice, stays as it is. The one rule for reading pieces, wherever they show.
export function wholeIfHair(pieces: number, content: number | null) {
  const whole = Math.round(pieces);
  return Math.abs(pieces - whole) <= Math.max(0.01, (content ?? 0) / 1000) ? whole : pieces;
}

// How an amount is typed, and how − and + move it: what is measured one at a time in whole pieces, in its measure; the
// rest as the table shows it.
export function typedView(item: Shown): StockView {
  return countsInPieces(item) ? { unit: item.unit, step: 1, scale: 1 } : stockView(item);
}

// What a typed amount starts from, for a stored one.
export function typedShown(item: Shown, stored: number) {
  const shown = roundQuantity(stored / typedView(item).scale);
  return countsInPieces(item) ? wholeIfHair(shown, item.content) : shown;
}

// A typed amount as the sheet stores it.
export const typedStored = (item: Shown, shown: number) => roundQuantity(shown * typedView(item).scale);

// The card types as everywhere else.
export const cardView = typedView;
export const cardShown = typedShown;

// What is measured in grams or millilitres can say how much one portion is (backend 26): a kilo of cheese in five
// portions of 200 g (Ángela, 24/11). Its card moves one portion at a time and says how many there are. Anything else
// has none, whatever the sheet says.
const BY_WEIGHT = new Set(['g', 'ml']);
export function portionOf(item: Shown & Partial<Pick<Item, 'portion'>>) {
  const portion = item.portion;
  return isMeasured(item) && BY_WEIGHT.has(item.unit.trim().toLowerCase()) && typeof portion === 'number' && portion > 0 ? portion : null;
}

// One press of − or + on a card that goes by portions: the stored amount moves one portion, in its measure, landing on
// whole portions: from 650 g of cheese, − gives 600 and then 400. A step in containers would not be exact: a portion of
// 60 g is 0,115 of a 520 g box, and 0,115 × 520 is 59,8 g.
export const stepByPortion = (stored: number, portion: number, direction: 1 | -1) => nudge(stored, portion, direction);

// What the card says under the amount: the containers of what it counts in pieces («0,67 paquetes»), the measure of
// the rest of what is measured («1,2 kg»), with its portions when it has them («600 g · 3 porciones»), nothing for
// anything else.
export function cardNote(item: Shown & Partial<Pick<Item, 'portion'>>, stored: number) {
  if (countsInPieces(item)) return containersOf(item, stored);
  const portion = portionOf(item);
  const measure = formatMeasure(item, stored);
  return portion ? `${measure} · ${formatQuantity(roundQuantity(stored / portion), 'portion')}` : measure;
}

// «0,67 paquetes»: a measured amount in its containers.
export function containersOf(item: Shown, stored: number) {
  return isMeasured(item) ? formatQuantity(roundQuantity(stored / (item.content as number)), item.container || 'container') : '';
}

// A measured amount typed in containers, as the sheet stores it. Left as it was shown, with the same container size,
// it keeps the exact stored amount: 690 g of tomato sauce show as 1,327 boxes of 520 g and must not come back as
// 690,04. With a new container size the shown amount stays and the stored one follows: 1,4 packages of 500 g become 1,4
// packages of 400.
export function storedFromShown(shown: number, content: number | null, loaded?: { shown: number; stored: number; content: number | null }) {
  if (!content) return shown;
  if (loaded && loaded.content === content && loaded.shown === shown) return loaded.stored;
  return roundQuantity(shown * content);
}

// «2,4 paquetes», «12 rodajas», «queda poco».
export function formatStock(item: Shown & Pick<Item, 'low'>, row: StockRow | null | undefined) {
  if (isByState(item)) return STATE_WORDS[stockStatus(item, row)];
  return formatQuantity(toShown(item, row?.quantity ?? 0), stockView(item).unit);
}

// What a measured food holds in its own measure: «1,2 kg», «5,6 porciones». Empty for anything else.
export function formatMeasure(item: Shown, stored: number) {
  return isMeasured(item) ? formatQuantity(stored, item.unit) : '';
}

// How a food is drawn on the table: up to three copies and how full the last one is.
export function stackFor(item: Shown & Pick<Item, 'low'>, row: StockRow | null | undefined): Stack {
  if (isByState(item)) {
    const status = stockStatus(item, row);
    return status === 'out' ? { copies: 0, fill: 0 } : { copies: 1, fill: status === 'low' ? 0.35 : 1 };
  }
  const shown = toShown(item, row?.quantity ?? 0);
  // Before Sprint 4 a food had no track: only units known to come in pieces were drawn as copies.
  if (!item.track && !isCountable(item.unit)) return stackOf(shown, item.unit);
  return pieces(shown);
}

// The number next to the drawing: only when the copies do not say it all.
export function badgeFor(item: Shown, row: StockRow | null | undefined) {
  if (isByState(item)) return '';
  const shown = toShown(item, row?.quantity ?? 0);
  if (!item.track) return quantityBadge(shown, item.unit);
  return shown > 1 ? formatNumber(shown) : '';
}

// How much − / + moves an amount typed in a recipe's unit: ten grams, one portion.
export function recipeStep(unit: string) {
  const key = unit.trim().toLowerCase();
  if (key === 'g' || key === 'ml') return 10;
  return quantityStep(unit);
}
