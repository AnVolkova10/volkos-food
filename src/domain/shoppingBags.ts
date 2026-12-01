// Compras as paper bags (Sprint 12, Ángela, 25/11): one bag per place, each with the list of what to buy there. The
// bags keep a fixed order, the places where more foods are bought first, so each one is always found in the same spot;
// then «Sin lugar de compra», and last what is made at home, «Para hacer» (Ángela, 01/12). Ticking only crosses a food
// out; «Guardar lo comprado» saves what was ticked, with the amount there is now already proposed: what there was, or
// the minimum, plus one.
import type { Item } from '@/types';
import { NON_PURCHASABLE_ITEM_KINDS } from '../consts/index.ts';
import { countsInPieces, isByState, typedShown, typedView } from './measures.ts';
import { getMarkets, isHomemade, NO_MARKET } from './shopping.ts';
import type { LowStockShoppingItem } from './shopping.ts';
import { roundQuantity } from '../utils/quantity.ts';

export type ShoppingBag = { market: string; entries: LowStockShoppingItem[] };

const sameMarket = (market: string) => market.trim().toLowerCase();

// The order of the places: how many active foods are bought in each, most first; then by name. No place, last.
export function bagOrder(items: Item[]): string[] {
  const counts = new Map<string, { name: string; count: number }>();
  for (const item of items) {
    if (!item.active || NON_PURCHASABLE_ITEM_KINDS.includes(item.kind)) continue;
    for (const market of getMarkets(item)) {
      if (market === NO_MARKET || isHomemade(market)) continue;
      const key = sameMarket(market);
      const entry = counts.get(key) ?? { name: market, count: 0 };
      entry.count += 1;
      counts.set(key, entry);
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'))
    .map(entry => entry.name);
}

// The bags with something to buy, in that order; each list by name.
export function buildBags(entries: LowStockShoppingItem[], order: string[]): ShoppingBag[] {
  const byMarket = new Map<string, ShoppingBag>();
  for (const entry of entries) {
    const key = sameMarket(entry.market);
    const bag = byMarket.get(key) ?? { market: entry.market, entries: [] };
    bag.entries.push(entry);
    byMarket.set(key, bag);
  }
  const rank = (market: string) => {
    if (isHomemade(market)) return Number.MAX_SAFE_INTEGER;
    if (market === NO_MARKET) return Number.MAX_SAFE_INTEGER - 1;
    const at = order.findIndex(candidate => sameMarket(candidate) === sameMarket(market));
    return at === -1 ? order.length : at;
  };
  return [...byMarket.values()]
    .sort((a, b) => rank(a.market) - rank(b.market) || a.market.localeCompare(b.market, 'es'))
    .map(bag => ({ ...bag, entries: [...bag.entries].sort((a, b) => a.item.name.localeCompare(b.item.name, 'es')) }));
}

// How much there is after buying, as it is typed: what there was, or the minimum when there was less, plus one (one
// unit, or one whole container of what is measured). What is measured one at a time goes in pieces, so 4 buns and a
// package of 6 are 10, not 1,667 packages saved as 10,002 (Sprint 13). What goes by state has no amount: it is «hay».
export function proposedAmount(entry: Pick<LowStockShoppingItem, 'item' | 'inventoryItem'>): number | null {
  const { item, inventoryItem } = entry;
  if (isByState(item)) return null;
  const view = typedView(item);
  const one = countsInPieces(item) ? (item.content as number) : view.scale === 1 ? view.step : 1;
  return roundQuantity(typedShown(item, Math.max(inventoryItem.quantity, item.low)) + one);
}

// The ticks that still mean something: a food that is no longer to buy (bought from another device, or stocked by
// hand) drops its tick.
export function liveTicks(ticks: string[], entries: LowStockShoppingItem[]): string[] {
  const toBuy = new Set(entries.map(entry => entry.item.id));
  return ticks.filter(id => toBuy.has(id));
}
