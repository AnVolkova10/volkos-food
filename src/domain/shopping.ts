// What needs buying: everything purchasable that ran out or reached its minimum, once per place it is bought.
import { NON_PURCHASABLE_ITEM_KINDS } from '../consts/index.ts';
import type { InventoryItem, Item, ItemPrice } from '@/types';
import { stockStatus } from '../utils/stockStatus.ts';

export type LowStockShoppingItem = {
  item: Item;
  inventoryItem: InventoryItem;
  itemPrice: ItemPrice | null;
  market: string;
  unit: string;
  storage: string;
};

export const NO_MARKET = 'Sin mercado';

export function buildLowStockShoppingItems(items: Item[], inventory: InventoryItem[], itemPrices: ItemPrice[]) {
  const stockByItemId = new Map(inventory.filter(row => row.active).map(row => [row.itemId, row]));
  const priceByKey = buildItemPriceByItemAndMarket(itemPrices);
  const shoppingItems: LowStockShoppingItem[] = [];

  items
    .filter(item => item.active && !NON_PURCHASABLE_ITEM_KINDS.includes(item.kind))
    .forEach(item => {
      // A food with no stock row was never loaded or ran out long ago: it needs buying too.
      const inventoryItem = stockByItemId.get(item.id) ?? { itemId: item.id, quantity: 0, dueDate: '', notes: '', updatedAt: '', active: true };
      if (stockStatus(item, inventoryItem.quantity) === 'ok') return;
      getMarkets(item, itemPrices).forEach(market => {
        shoppingItems.push({
          item,
          inventoryItem,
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
