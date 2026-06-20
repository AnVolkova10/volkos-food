import { useEffect } from 'react';
import { InventoryQuantityEditor } from '@/components/InventoryQuantityEditor';
import { NON_PURCHASABLE_ITEM_KINDS } from '@/consts';
import { useStore } from '@/store/useStore';
import type {
  InventoryItem,
  Item,
  UpdateInventoryItemPayload,
} from '@/types';

type InventoryRow = {
  item: Item;
  inventoryItem: InventoryItem | null;
  unit: string;
  storage: string;
};

type InventoryScreenProps = {
  onOpenItem?: (itemId: string) => void;
};

export function InventoryScreen({ onOpenItem }: InventoryScreenProps) {
  const items = useStore((state) => state.items);
  const inventory = useStore((state) => state.inventory);
  const isLoadingItems = useStore((state) => state.isLoadingItems);
  const isLoadingInventory = useStore((state) => state.isLoadingInventory);
  const isSaving = useStore((state) => state.isSaving);
  const hasLoadedItems = useStore((state) => state.hasLoadedItems);
  const hasLoadedInventory = useStore((state) => state.hasLoadedInventory);
  const error = useStore((state) => state.error);
  const dataIssues = useStore((state) => state.dataIssues);
  const loadItems = useStore((state) => state.loadItems);
  const loadInventory = useStore((state) => state.loadInventory);
  const updateInventoryItem = useStore((state) => state.updateInventoryItem);

  useEffect(() => {
    if (!hasLoadedItems) {
      void loadItems();
    }

    if (!hasLoadedInventory) {
      void loadInventory();
    }
  }, [hasLoadedItems, hasLoadedInventory, loadItems, loadInventory]);

  const isLoading = isLoadingItems || isLoadingInventory;
  const hasLoaded = hasLoadedItems && hasLoadedInventory;
  const inventoryRows = buildInventoryRows(items, inventory);
  const rowsByStorage = groupInventoryRowsByStorage(inventoryRows);
  const lowStockCount = inventoryRows.filter((row) => isLowStockRow(row))
    .length;

  const refreshData = () => {
    void loadItems();
    void loadInventory();
  };

  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-5 text-slate-950 sm:px-6">
      <section className="mx-auto grid w-full max-w-3xl gap-5">
        <header className="grid gap-3">
          <div className="grid gap-1">
            <p className="m-0 text-sm font-bold uppercase text-emerald-700">
              Volko&apos;s Food
            </p>
            <h1 className="m-0 text-3xl leading-none font-bold">Inventario</h1>
            <p className="m-0 text-sm text-slate-600">
              Stock actual de los items activos.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-sm text-slate-600">
              {formatInventorySummary(
                inventoryRows.length,
                lowStockCount,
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

        {isLoading && !hasLoaded ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Cargando inventario...
          </div>
        ) : null}

        {!isLoading && hasLoaded && inventoryRows.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            No hay items activos para mostrar.
          </div>
        ) : null}

        {inventoryRows.length > 0 ? (
          <div className="grid gap-4">
            {Array.from(rowsByStorage.entries()).map(([storage, rows]) => (
              <StorageSection
                isSaving={isSaving}
                key={storage}
                onOpenItem={onOpenItem}
                onSaveInventoryItem={updateInventoryItem}
                rows={rows}
                storage={storage}
              />
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
}

type StorageSectionProps = {
  storage: string;
  rows: InventoryRow[];
  isSaving: boolean;
  onOpenItem?: (itemId: string) => void;
  onSaveInventoryItem: (payload: UpdateInventoryItemPayload) => Promise<void>;
};

function StorageSection({
  storage,
  rows,
  isSaving,
  onOpenItem,
  onSaveInventoryItem,
}: StorageSectionProps) {
  return (
    <section className="grid gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="m-0 text-lg font-semibold">
          {capitalizeFirstLetter(storage)}
        </h2>
        <p className="m-0 text-sm text-slate-500">
          {rows.length} item{rows.length === 1 ? '' : 's'}
        </p>
      </div>

      <div className="grid gap-2">
        {rows.map((row) => (
          <InventoryItemCard
            isSaving={isSaving}
            key={row.item.id}
            onOpenItem={onOpenItem}
            onSaveInventoryItem={onSaveInventoryItem}
            row={row}
          />
        ))}
      </div>
    </section>
  );
}

type InventoryItemCardProps = {
  row: InventoryRow;
  isSaving: boolean;
  onOpenItem?: (itemId: string) => void;
  onSaveInventoryItem: (payload: UpdateInventoryItemPayload) => Promise<void>;
};

function InventoryItemCard({
  row,
  isSaving,
  onOpenItem,
  onSaveInventoryItem,
}: InventoryItemCardProps) {
  const status = getInventoryStatus(row);

  return (
    <article className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-md bg-slate-100 text-2xl">
          {row.item.img || '-'}
        </span>

        <div className="grid min-w-0 flex-1 gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="m-0 text-lg leading-tight font-semibold">
                {row.item.name}
              </h2>
              <p className="m-0 text-xs text-slate-500">{row.item.id}</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <p className={`m-0 text-sm font-semibold ${status.className}`}>
                {status.label}
              </p>
              {onOpenItem ? (
                <button
                  className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                  type="button"
                  onClick={() => onOpenItem(row.item.id)}
                >
                  Editar item
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid gap-1 text-sm text-slate-700 sm:grid-cols-3">
            <p className="m-0">Actual: {formatCurrentQuantity(row)}</p>
            <p className="m-0">Low: {formatLowStock(row)}</p>
            <p className="m-0">Guardado: {row.storage || '-'}</p>
          </div>

          <p className="m-0 text-sm text-slate-500">
            Market: {formatList(row.item.market)}
          </p>

          <InventoryQuantityEditor
            inventoryItem={row.inventoryItem}
            isSaving={isSaving}
            item={row.item}
            onSave={onSaveInventoryItem}
          />
        </div>
      </div>
    </article>
  );
}

function buildInventoryRows(items: Item[], inventory: InventoryItem[]) {
  const activeInventoryByItemId = new Map(
    inventory
      .filter((inventoryItem) => inventoryItem.active)
      .map((inventoryItem) => [inventoryItem.itemId, inventoryItem]),
  );

  return items
    .filter((item) => item.active)
    .map((item) => {
      const inventoryItem = activeInventoryByItemId.get(item.id) ?? null;

      return {
        item,
        inventoryItem,
        unit: item.unit,
        storage: item.storage,
      };
    })
    .sort((leftRow, rightRow) =>
      compareInventoryRows(leftRow, rightRow),
    );
}

function groupInventoryRowsByStorage(rows: InventoryRow[]) {
  const groupedRows = new Map<string, InventoryRow[]>();

  rows.forEach((row) => {
    const storage = getStorageLabel(row.storage);
    const currentRows = groupedRows.get(storage) ?? [];
    currentRows.push(row);
    groupedRows.set(storage, currentRows);
  });

  return groupedRows;
}

function compareInventoryRows(leftRow: InventoryRow, rightRow: InventoryRow) {
  const storageCompare = getSortValue(leftRow.storage).localeCompare(
    getSortValue(rightRow.storage),
    'es',
  );

  if (storageCompare !== 0) {
    return storageCompare;
  }

  return leftRow.item.name.localeCompare(rightRow.item.name, 'es');
}

function getStorageLabel(storage: string) {
  return storage.trim() || 'Sin storage';
}

function capitalizeFirstLetter(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return value;
  }

  return `${trimmedValue.charAt(0).toLocaleUpperCase('es')}${trimmedValue.slice(1)}`;
}

function getSortValue(value: string) {
  return value.trim() || 'zzz';
}

function isLowStockRow(row: InventoryRow) {
  if (!row.inventoryItem || !isLowStockApplicable(row.item)) {
    return false;
  }

  return row.inventoryItem.quantity <= row.item.low;
}

function isLowStockApplicable(item: Item) {
  return !NON_PURCHASABLE_ITEM_KINDS.includes(item.kind);
}

function getInventoryStatus(row: InventoryRow) {
  if (!row.inventoryItem) {
    return {
      label: 'Sin stock activo',
      className: 'text-slate-500',
    };
  }

  if (isLowStockRow(row)) {
    return {
      label: 'Bajo stock',
      className: 'text-amber-700',
    };
  }

  return {
    label: 'OK',
    className: 'text-emerald-700',
  };
}

function formatInventorySummary(
  itemCount: number,
  lowStockCount: number,
  isLoading: boolean,
  hasLoaded: boolean,
) {
  if (isLoading) {
    return 'Leyendo inventario';
  }

  if (!hasLoaded) {
    return 'Pendiente de lectura';
  }

  return `${itemCount} item${itemCount === 1 ? '' : 's'} · ${lowStockCount} bajo stock`;
}

function formatCurrentQuantity(row: InventoryRow) {
  if (!row.inventoryItem) {
    return 'Sin stock activo';
  }

  return formatQuantity(row.inventoryItem.quantity, row.unit);
}

function formatLowStock(row: InventoryRow) {
  if (!isLowStockApplicable(row.item)) {
    return 'no aplica';
  }

  return formatQuantity(row.item.low, row.unit);
}

function formatQuantity(quantity: number, unit: string) {
  return `${quantity} ${unit}`.trim();
}

function formatList(values: string[]) {
  return values.length > 0 ? values.join(', ') : '-';
}
