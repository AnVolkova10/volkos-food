// What needs buying: everything purchasable that ran out or reached its minimum, once per place it is bought. And,
// since 01/12, what is made at home, «Casero», once it ran out (Ángela: «esto lo hago yo, no lo compro»).
import { HOMEMADE_MARKET, NON_PURCHASABLE_ITEM_KINDS } from '../consts/index.ts';
import type { InventoryItem, Item, ItemPrice, StockState } from '@/types';
import { stockStatus } from './measures.ts';

export type LowStockShoppingItem = {
  item: Item;
  inventoryItem: InventoryItem;
  status: StockState;
  itemPrice: ItemPrice | null;
  market: string;
  unit: string;
  storage: string;
};

export const NO_MARKET = 'Sin mercado';

export const isHomemade = (market: string) => market.trim().toLowerCase() === HOMEMADE_MARKET;

export function buildLowStockShoppingItems(items: Item[], inventory: InventoryItem[], itemPrices: ItemPrice[]) {
  const stockByItemId = new Map(inventory.filter(row => row.active).map(row => [row.itemId, row]));
  const priceByKey = buildItemPriceByItemAndMarket(itemPrices);
  const shoppingItems: LowStockShoppingItem[] = [];

  items
    .filter(item => item.active)
    .forEach(item => {
      // A food with no stock row was never loaded or ran out long ago: it needs buying too.
      const inventoryItem = stockByItemId.get(item.id) ?? { itemId: item.id, quantity: 0, dueDate: '', notes: '', updatedAt: '', active: true, state: '' as const };
      // A food followed by state comes here when it says «queda poco» or «no hay».
      const status = stockStatus(item, stockByItemId.get(item.id) ?? null);
      if (status === 'ok') return;
      const prep = NON_PURCHASABLE_ITEM_KINDS.includes(item.kind);
      getMarkets(item, itemPrices).forEach(market => {
        // A preparation comes only with a place of its own: «Casero», or the shop where it is bought.
        if (prep && market === NO_MARKET) return;
        // What is made at home comes once it ran out, not while there is still some (Ángela, 01/12).
        if (isHomemade(market) && status !== 'out') return;
        shoppingItems.push({
          item,
          inventoryItem,
          status,
          itemPrice: priceByKey.get(createItemPriceKey(item.id, market)) ?? null,
          market,
          unit: item.unit,
          storage: item.storage,
        });
      });
    });

  return shoppingItems.sort((left, right) => left.item.name.localeCompare(right.item.name, 'es'));
}

export function buildItemPriceByItemAndMarket(itemPrices: ItemPrice[]) {
  return new Map(itemPrices.filter(price => price.active).map(price => [createItemPriceKey(price.itemId, price.market), price]));
}

export function createItemPriceKey(itemId: string, market: string) {
  return `${itemId.trim().toLowerCase()}::${market.trim().toLowerCase()}`;
}

export function groupShoppingItemsByMarket(entries: LowStockShoppingItem[]) {
  const grouped = new Map<string, LowStockShoppingItem[]>();
  entries.forEach(entry => grouped.set(entry.market, [...(grouped.get(entry.market) ?? []), entry]));
  return new Map([...grouped.entries()].sort(([left], [right]) => left.localeCompare(right, 'es')));
}

// The food's places, plus any place it has a price in: a price loaded elsewhere is still worth seeing.
export function getMarkets(item: Item, itemPrices: ItemPrice[] = []) {
  const markets = new Map<string, string>();
  const add = (market: string) => {
    const name = market.trim();
    if (name && !markets.has(name.toLowerCase())) markets.set(name.toLowerCase(), name);
  };
  item.market.forEach(add);
  itemPrices.filter(price => price.active && price.itemId === item.id).forEach(price => add(price.market));
  return markets.size > 0 ? [...markets.values()] : [NO_MARKET];
}
