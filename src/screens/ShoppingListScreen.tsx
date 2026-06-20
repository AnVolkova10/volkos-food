import { useEffect } from 'react';
import { InventoryQuantityEditor } from '@/components/InventoryQuantityEditor';
import { NON_PURCHASABLE_ITEM_KINDS } from '@/consts';
import { useStore } from '@/store/useStore';
import type {
  InventoryItem,
  Item,
  ItemPrice,
  UpdateInventoryItemPayload,
} from '@/types';
import { formatPricePresentation, formatUnitPrice } from '@/utils/prices';

type LowStockShoppingItem = {
  item: Item;
  inventoryItem: InventoryItem;
  itemPrice: ItemPrice | null;
  market: string;
  unit: string;
  storage: string;
};

export function ShoppingListScreen() {
  const items = useStore((state) => state.items);
  const inventory = useStore((state) => state.inventory);
  const itemPrices = useStore((state) => state.itemPrices);
  const isLoadingItems = useStore((state) => state.isLoadingItems);
  const isLoadingInventory = useStore((state) => state.isLoadingInventory);
  const isLoadingItemPrices = useStore((state) => state.isLoadingItemPrices);
  const isSaving = useStore((state) => state.isSaving);
  const hasLoadedItems = useStore((state) => state.hasLoadedItems);
  const hasLoadedInventory = useStore((state) => state.hasLoadedInventory);
  const hasLoadedItemPrices = useStore((state) => state.hasLoadedItemPrices);
  const error = useStore((state) => state.error);
  const dataIssues = useStore((state) => state.dataIssues);
  const loadItems = useStore((state) => state.loadItems);
  const loadInventory = useStore((state) => state.loadInventory);
  const loadItemPrices = useStore((state) => state.loadItemPrices);
  const updateInventoryItem = useStore((state) => state.updateInventoryItem);

  useEffect(() => {
    if (!hasLoadedItems) {
      void loadItems();
    }

    if (!hasLoadedInventory) {
      void loadInventory();
    }

    if (!hasLoadedItemPrices) {
      void loadItemPrices();
    }
  }, [
    hasLoadedItems,
    hasLoadedInventory,
    hasLoadedItemPrices,
    loadItems,
    loadInventory,
    loadItemPrices,
  ]);

  const isLoading = isLoadingItems || isLoadingInventory;
  const isLoadingPrices = isLoadingItemPrices && !hasLoadedItemPrices;
  const hasLoaded = hasLoadedItems && hasLoadedInventory;
  const shoppingItems = buildLowStockShoppingItems(
    items,
    inventory,
    itemPrices,
  );
  const itemsByMarket = groupShoppingItemsByMarket(shoppingItems);
  const uniqueItemCount = new Set(shoppingItems.map((entry) => entry.item.id))
    .size;

  const refreshData = () => {
    void loadItems();
    void loadInventory();
    void loadItemPrices();
  };

  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-5 text-slate-950 sm:px-6">
      <section className="mx-auto grid w-full max-w-3xl gap-5">
        <header className="grid gap-3">
          <div className="grid gap-1">
            <p className="m-0 text-sm font-bold uppercase text-emerald-700">
              Volko&apos;s Food
            </p>
            <h1 className="m-0 text-3xl leading-none font-bold">Faltantes</h1>
            <p className="m-0 text-sm text-slate-600">
              Reposición por low stock del inventario.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-sm text-slate-600">
              {formatShoppingSummary(
                uniqueItemCount,
                itemsByMarket.size,
                isLoading,
                hasLoaded,
              )}
            </p>
            <button
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={refreshData}
              disabled={isLoading}
            >
              {isLoading ? 'Actualizando' : 'Actualizar'}
            </button>
          </div>
        </header>

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="m-0 font-semibold">{error.message}</p>
          </div>
        ) : null}

        {dataIssues.length > 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="m-0 font-semibold">
              Hay issues de datos para revisar.
            </p>
          </div>
        ) : null}

        {isLoadingPrices ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Cargando precios...
          </div>
        ) : null}

        {isLoading && !hasLoaded ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Cargando faltantes...
          </div>
        ) : null}

        {!isLoading && hasLoaded && shoppingItems.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            No hay items activos por debajo del low stock.
          </div>
        ) : null}

        {shoppingItems.length > 0 ? (
          <div className="grid gap-4">
            {Array.from(itemsByMarket.entries()).map(([market, entries]) => (
              <MarketSection
                entries={entries}
                isSaving={isSaving}
                key={market}
                market={market}
                onSaveInventoryItem={updateInventoryItem}
              />
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
}

type MarketSectionProps = {
  market: string;
  entries: LowStockShoppingItem[];
  isSaving: boolean;
  onSaveInventoryItem: (payload: UpdateInventoryItemPayload) => Promise<void>;
};

function MarketSection({
  market,
  entries,
  isSaving,
  onSaveInventoryItem,
}: MarketSectionProps) {
  return (
    <section className="grid gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="m-0 text-lg font-semibold">
          {capitalizeFirstLetter(market)}
        </h2>
        <p className="m-0 text-sm text-slate-500">
          {entries.length} item{entries.length === 1 ? '' : 's'}
        </p>
      </div>

      <div className="grid gap-2">
        {entries.map((entry) => (
          <ShoppingItemCard
            entry={entry}
            isSaving={isSaving}
            key={`${entry.market}:${entry.item.id}`}
            onSaveInventoryItem={onSaveInventoryItem}
          />
        ))}
      </div>
    </section>
  );
}

type ShoppingItemCardProps = {
  entry: LowStockShoppingItem;
  isSaving: boolean;
  onSaveInventoryItem: (payload: UpdateInventoryItemPayload) => Promise<void>;
};

function ShoppingItemCard({
  entry,
  isSaving,
  onSaveInventoryItem,
}: ShoppingItemCardProps) {
  return (
    <article className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-md bg-slate-100 text-2xl">
          {entry.item.img || '-'}
        </span>

        <div className="grid min-w-0 flex-1 gap-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="m-0 text-lg leading-tight font-semibold">
                {entry.item.name}
              </h3>
              <p className="m-0 text-xs text-slate-500">{entry.item.id}</p>
            </div>
            <p className="m-0 text-sm font-semibold text-amber-700">
              Bajo stock
            </p>
          </div>

          <div className="grid gap-1 text-sm text-slate-700 sm:grid-cols-3">
            <p className="m-0">
              Actual: {formatQuantity(entry.inventoryItem.quantity, entry.unit)}
            </p>
            <p className="m-0">Low: {formatQuantity(entry.item.low, entry.unit)}</p>
            <p className="m-0">Guardado: {entry.storage || '-'}</p>
          </div>

          {entry.inventoryItem.notes || entry.item.notes ? (
            <p className="m-0 text-sm text-slate-500">
              {entry.inventoryItem.notes || entry.item.notes}
            </p>
          ) : null}

          <div className="grid gap-1 rounded-md bg-slate-50 p-3 text-sm text-slate-700 sm:grid-cols-2">
            {entry.itemPrice ? (
              <>
                <p className="m-0">
                  Precio: {formatPricePresentation(entry.itemPrice)}
                </p>
                <p className="m-0 font-semibold text-slate-900">
                  Unitario: {formatUnitPrice(entry.itemPrice)}
                </p>
              </>
            ) : (
              <p className="m-0 text-slate-500">
                Sin precio cargado para este market.
              </p>
            )}
          </div>

          <InventoryQuantityEditor
            inventoryItem={entry.inventoryItem}
            isSaving={isSaving}
            item={entry.item}
            onSave={onSaveInventoryItem}
          />
        </div>
      </div>
    </article>
  );
}

function buildLowStockShoppingItems(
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
        inventoryItem.quantity > item.low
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

function buildItemPriceByItemAndMarket(itemPrices: ItemPrice[]) {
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

function createItemPriceKey(itemId: string, market: string) {
  return `${itemId.trim().toLowerCase()}::${market.trim().toLowerCase()}`;
}

function groupShoppingItemsByMarket(entries: LowStockShoppingItem[]) {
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

function getMarkets(item: Item) {
  const markets = item.market.map((market) => market.trim()).filter(Boolean);

  return markets.length > 0 ? markets : ['Sin mercado'];
}

function capitalizeFirstLetter(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return value;
  }

  return `${trimmedValue.charAt(0).toLocaleUpperCase('es')}${trimmedValue.slice(1)}`;
}

function formatShoppingSummary(
  uniqueItemCount: number,
  marketCount: number,
  isLoading: boolean,
  hasLoaded: boolean,
) {
  if (isLoading) {
    return 'Calculando faltantes';
  }

  if (!hasLoaded) {
    return 'Pendiente de lectura';
  }

  if (uniqueItemCount === 0) {
    return 'Sin faltantes por low stock';
  }

  return `${uniqueItemCount} item${
    uniqueItemCount === 1 ? '' : 's'
  } · ${marketCount} market${marketCount === 1 ? '' : 's'}`;
}

function formatQuantity(quantity: number, unit: string) {
  return `${quantity} ${unit}`.trim();
}
