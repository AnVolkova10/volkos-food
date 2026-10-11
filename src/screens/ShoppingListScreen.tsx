import { useEffect } from 'react';
import { InventoryQuantityEditor } from '@/components/InventoryQuantityEditor';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { NON_PURCHASABLE_ITEM_KINDS } from '@/consts';
import { useStore } from '@/store/useStore';
import styles from './SecondaryScreens.module.css';
import type {
  InventoryItem,
  Item,
  ItemPrice,
  UpdateInventoryItemPayload,
} from '@/types';
import { formatPricePresentation, formatUnitPrice } from '@/utils/prices';
import { displayLabel } from '@/utils/foodPresentation';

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
    <main className={styles.screen}>
      <section className={styles.container}>
        <header className={styles.section}>
          <div className={styles.tightStack}>
            <p className={styles.eyebrow}>
              Un paseo al mercado
            </p>
            <h1 className={styles.title}>Para reponer</h1>
            <p className={styles.muted}>
              Lo que está por terminarse, organizado por lugar de compra.
            </p>
          </div>

          <div className={styles.spreadCenter}>
            <p className={styles.muted}>
              {formatShoppingSummary(
                uniqueItemCount,
                itemsByMarket.size,
                isLoading,
                hasLoaded,
              )}
            </p>
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={refreshData}
              disabled={isLoading}
            >
              <Icon name="refresh" size={16} /> {isLoading ? 'Actualizando…' : 'Actualizar'}
            </button>
          </div>
        </header>

        {error ? (
          <div className={styles.errorNotice} role="alert">
            <p className={styles.strong}>{error.message}</p>
          </div>
        ) : null}

        {dataIssues.length > 0 ? (
          <div className={styles.warningNotice}>
            <p className={styles.strong}>
              Hay datos para revisar.
            </p>
          </div>
        ) : null}

        {isLoadingPrices ? (
          <div className={styles.notice}>
            Cargando precios...
          </div>
        ) : null}

        {isLoading && !hasLoaded ? (
          <div className={styles.notice}>
            Cargando faltantes...
          </div>
        ) : null}

        {!isLoading && hasLoaded && !error && shoppingItems.length === 0 ? (
          <div className={styles.empty}>
            <Icon name="check" size={32} />
            <h2>Tu cocina está al día</h2>
            <p>No hay elementos con cantidad registrada por debajo del mínimo de reposición.</p>
          </div>
        ) : null}

        {shoppingItems.length > 0 ? (
          <div className={styles.container}>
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
    <section className={styles.section}>
      <div className={styles.spreadBottom}>
        <h2 className={styles.heading}>
          {displayLabel(market)}
        </h2>
        <p className={styles.muted}>
          {entries.length} elemento{entries.length === 1 ? '' : 's'}
        </p>
      </div>

      <div className={styles.stack}>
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
    <article className={styles.panel}>
      <div className={styles.mediaRow}>
        <FoodVisual className={styles.smallVisual} value={entry.item.img} category={entry.item.cat} kind={entry.item.kind} />

        <div className={styles.body}>
          <div className={styles.spread}>
            <div className={styles.minWidth}>
              <h3 className={styles.cardHeading}>
                {entry.item.name}
              </h3>
              <p className={styles.smallMuted}>{displayLabel(entry.item.cat)}</p>
            </div>
            <p className={styles.warning}>
              Por reponer
            </p>
          </div>

          <div className={styles.threeColumns}>
            <p className={styles.text}>
              Actual: {formatQuantity(entry.inventoryItem.quantity, entry.unit)}
            </p>
            <p className={styles.text}>Mínimo: {formatQuantity(entry.item.low, entry.unit)}</p>
            <p className={styles.text}>{displayLabel(entry.storage) || 'Sin ubicación'}</p>
          </div>

          {entry.inventoryItem.notes || entry.item.notes ? (
            <p className={styles.muted}>
              {entry.inventoryItem.notes || entry.item.notes}
            </p>
          ) : null}

          <div className={styles.priceBox}>
            {entry.itemPrice ? (
              <>
                <p className={styles.text}>
                  Precio: {formatPricePresentation(entry.itemPrice)}
                </p>
                <p className={styles.strong}>
                  Unitario: {formatUnitPrice(entry.itemPrice)}
                </p>
              </>
            ) : (
              <p className={styles.muted}>
                Todavía no hay un precio para este lugar de compra.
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
    return 'Todo listo en tu cocina';
  }

  return `${uniqueItemCount} elemento${
    uniqueItemCount === 1 ? '' : 's'
  } · ${marketCount} lugar${marketCount === 1 ? '' : 'es'} de compra`;
}

function formatQuantity(quantity: number, unit: string) {
  return `${quantity} ${displayLabel(unit)}`.trim();
}
