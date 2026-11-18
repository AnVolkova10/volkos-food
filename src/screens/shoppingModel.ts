// What needs buying: stock at or under its minimum, by place of purchase.
import { NON_PURCHASABLE_ITEM_KINDS } from '@/consts';
import type { InventoryItem, Item, ItemPrice } from '@/types';
import { stockStatus } from '@/utils/stockStatus';

export type LowStockShoppingItem = {
  item: Item;
  inventoryItem: InventoryItem;
  itemPrice: ItemPrice | null;
  market: string;
  unit: string;
  storage: string;
};

export function buildLowStockShoppingItems(
  items: Item[],
  inventory: InventoryItem[],
  itemPrices: ItemPrice[],
) {
  const itemById = new Map(
    items.filter((item) => item.active).map((item) => [item.id, item]),
  );
  const itemPriceByItemAndMarket = buildItemPriceByItemAndMarket(itemPrices);
  const shoppingItems: LowStockShoppingItem[] = [];

  inventory
    .filter((inventoryItem) => inventoryItem.active)
    .forEach((inventoryItem) => {
      const item = itemById.get(inventoryItem.itemId);

      if (
        !item ||
        NON_PURCHASABLE_ITEM_KINDS.includes(item.kind) ||
        stockStatus(item, inventoryItem.quantity) === 'ok'
      ) {
        return;
      }

      getMarkets(item).forEach((market) => {
        shoppingItems.push({
          item,
          inventoryItem,
          itemPrice:
            itemPriceByItemAndMarket.get(createItemPriceKey(item.id, market)) ??
            null,
          market,
          unit: item.unit,
          storage: item.storage,
        });
      });
    });

  return shoppingItems.sort((leftEntry, rightEntry) =>
    leftEntry.item.name.localeCompare(rightEntry.item.name, 'es'),
  );
}

export function buildItemPriceByItemAndMarket(itemPrices: ItemPrice[]) {
  const activeItemPrices = new Map<string, ItemPrice>();

  itemPrices
    .filter((itemPrice) => itemPrice.active)
    .forEach((itemPrice) => {
      activeItemPrices.set(
        createItemPriceKey(itemPrice.itemId, itemPrice.market),
        itemPrice,
      );
    });

  return activeItemPrices;
}

export function createItemPriceKey(itemId: string, market: string) {
  return `${itemId.trim().toLowerCase()}::${market.trim().toLowerCase()}`;
}

export function groupShoppingItemsByMarket(entries: LowStockShoppingItem[]) {
  const groupedEntries = new Map<string, LowStockShoppingItem[]>();

  entries.forEach((entry) => {
    const currentEntries = groupedEntries.get(entry.market) ?? [];
    currentEntries.push(entry);
    groupedEntries.set(entry.market, currentEntries);
  });

  return new Map(
    Array.from(groupedEntries.entries()).sort(([leftMarket], [rightMarket]) =>
      leftMarket.localeCompare(rightMarket, 'es'),
    ),
  );
}

export function getMarkets(item: Item) {
  const markets = item.market.map((market) => market.trim()).filter(Boolean);

  return markets.length > 0 ? markets : ['Sin mercado'];
}
