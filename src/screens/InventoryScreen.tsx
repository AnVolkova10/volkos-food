import { useEffect, useState } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { InventoryQuantityEditor } from '@/components/InventoryQuantityEditor';
import { NON_PURCHASABLE_ITEM_KINDS } from '@/consts';
import { useStore } from '@/store/useStore';
import type { InventoryItem, Item, UpdateInventoryItemPayload } from '@/types';
import { displayLabel } from '@/utils/foodPresentation';
import styles from './BrowseScreens.module.css';

type InventoryRow = { item: Item; inventoryItem: InventoryItem | null; unit: string; storage: string };
type InventoryScreenProps = {
  onOpenItem?: (itemId: string) => void;
  onAddItem?: () => void;
  initialCategory?: string;
};

export function InventoryScreen({ onOpenItem, onAddItem, initialCategory = '' }: InventoryScreenProps) {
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
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [storage, setStorage] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);

  useEffect(() => {
    if (!hasLoadedItems) void loadItems();
    if (!hasLoadedInventory) void loadInventory();
  }, [hasLoadedItems, hasLoadedInventory, loadItems, loadInventory]);

  const isLoading = isLoadingItems || isLoadingInventory;
  const hasLoaded = hasLoadedItems && hasLoadedInventory;
  const rows = buildInventoryRows(items, inventory);
  const lowStockCount = rows.filter(isLowStockRow).length;
  const categories = [...new Set(rows.map((row) => row.item.cat).filter(Boolean))].sort((a, b) => displayLabel(a).localeCompare(displayLabel(b), 'es'));
  const storages = [...new Set(rows.map((row) => row.storage).filter(Boolean))].sort((a, b) => displayLabel(a).localeCompare(displayLabel(b), 'es'));
  const query = normalize(search);
  const filteredRows = rows.filter((row) =>
    (!category || row.item.cat === category)
    && (!storage || row.storage === storage)
    && (!onlyLow || isLowStockRow(row))
    && (!query || normalize(`${row.item.name} ${displayLabel(row.item.cat)} ${displayLabel(row.storage)}`).includes(query)),
  );
  const rowsByStorage = groupRows(filteredRows);
  const hasFilters = Boolean(query || category || storage || onlyLow);

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Tu cocina, organizada</p>
          <h1 className={styles.title}>Mi despensa</h1>
          <p className={styles.intro}>Todo lo que tenés, a mano. Encontrá un alimento y actualizá su cantidad sin perderte entre formularios.</p>
        </div>
        <div className={styles.actions}>
          <button className={styles.secondaryButton} type="button" disabled={isLoading} onClick={() => { void loadItems(); void loadInventory(); }} aria-label="Actualizar despensa">
            <Icon name="refresh" size={16} /> {isLoading ? 'Actualizando…' : 'Actualizar'}
          </button>
          {onAddItem ? <button className={styles.button} type="button" onClick={onAddItem}><Icon name="plus" size={17} /> Agregar alimento</button> : null}
        </div>
      </header>

      {error ? <div className={styles.errorNotice} role="alert">{error.message}</div> : null}
      {dataIssues.length > 0 && !error ? <div className={styles.warningNotice}>Hay datos para revisar. Los alimentos disponibles se siguen mostrando.</div> : null}
      {isLoading && !hasLoaded ? <div className={styles.notice} role="status">Preparando tu despensa…</div> : null}

      {rows.length > 0 ? <>
        <div className={styles.toolbar}>
          <label className={styles.search}>
            <Icon name="search" size={18} />
            <input aria-label="Buscar en la despensa" placeholder="Buscar un alimento…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <div className={styles.filters}>
            <select className={styles.select} aria-label="Filtrar por categoría" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Todas las categorías</option>
              {categories.map((value) => <option key={value} value={value}>{displayLabel(value)}</option>)}
            </select>
            <select className={styles.select} aria-label="Filtrar por ubicación" value={storage} onChange={(event) => setStorage(event.target.value)}>
              <option value="">Todas las ubicaciones</option>
              {storages.map((value) => <option key={value} value={value}>{displayLabel(value)}</option>)}
            </select>
            <button className={styles.filter} type="button" aria-pressed={onlyLow} onClick={() => setOnlyLow(!onlyLow)}>Por reponer <span className={styles.filterCount}>{lowStockCount}</span></button>
          </div>
        </div>
        <p className={styles.summary} aria-live="polite">{filteredRows.length} de {rows.length} elementos · {lowStockCount} por reponer</p>
        {filteredRows.length > 0 ? [...rowsByStorage.entries()].map(([label, sectionRows]) => (
          <section className={styles.section} key={label}>
            <div className={styles.sectionHeading}><h2>{displayLabel(label) || 'Sin ubicación'}</h2><p>{sectionRows.length} elemento{sectionRows.length === 1 ? '' : 's'}</p></div>
            <div className={styles.inventoryGrid}>{sectionRows.map((row) => <InventoryCard key={row.item.id} row={row} isSaving={isSaving} onOpenItem={onOpenItem} onSave={updateInventoryItem} />)}</div>
          </section>
        )) : <div className={styles.empty}>
          <Icon name="search" size={30} /><h2>No encontramos ese alimento</h2><p>Probá con otro nombre o ampliá los filtros de tu despensa.</p>
          {hasFilters ? <button className={styles.secondaryButton} type="button" onClick={() => { setSearch(''); setCategory(''); setStorage(''); setOnlyLow(false); }}>Limpiar filtros</button> : null}
        </div>}
      </> : !isLoading && hasLoaded && !error ? <div className={styles.empty}>
        <FoodVisual category="vegetable" /><h2>Tu cocina empieza acá</h2><p>Agregá el primer alimento para ver qué tenés y empezar a conectar tu despensa con tus recetas.</p>
        {onAddItem ? <button className={styles.button} type="button" onClick={onAddItem}><Icon name="plus" size={17} /> Agregar mi primer alimento</button> : null}
      </div> : null}
    </main>
  );
}

function InventoryCard({ row, isSaving, onOpenItem, onSave }: {
  row: InventoryRow; isSaving: boolean; onOpenItem?: (itemId: string) => void;
  onSave: (payload: UpdateInventoryItemPayload) => Promise<void>;
}) {
  const low = isLowStockRow(row);
  const hasQuantity = Boolean(row.inventoryItem && row.inventoryItem.quantity > 0);
  return <article className={styles.foodCard}>
    <div className={styles.foodTop}>
      <FoodVisual className={styles.foodVisual} value={row.item.img} category={row.item.cat} kind={row.item.kind} />
      <div className={styles.foodInfo}><h3 className={styles.foodName}>{row.item.name}</h3><p className={styles.foodCategory}>{displayLabel(row.item.cat)}{row.item.kind === 'prep' ? ' · Preparación' : ''}</p></div>
    </div>
    <div className={styles.stockLine}>
      <p className={styles.quantity}>{row.inventoryItem ? row.inventoryItem.quantity : '—'}<small>{row.inventoryItem ? displayLabel(row.unit) : 'Sin cantidad registrada'}</small></p>
      <span className={`${styles.status} ${low ? styles.warning : !hasQuantity ? styles.neutral : ''}`}>{!row.inventoryItem ? 'Sin registro' : low ? 'Por reponer' : !hasQuantity ? 'Sin stock' : 'En tu cocina'}</span>
    </div>
    <details className={styles.details}>
      <summary>Actualizar cantidad <Icon name="chevron-down" size={15} /></summary>
      <InventoryQuantityEditor item={row.item} inventoryItem={row.inventoryItem} isSaving={isSaving} onSave={onSave} />
    </details>
    {onOpenItem ? <div className={styles.cardFooter}><span className={styles.summary}>{row.item.base ? 'Básico de cocina' : NON_PURCHASABLE_ITEM_KINDS.includes(row.item.kind) ? 'No entra en compras' : `Reponer desde ${row.item.low} ${displayLabel(row.unit)}`}</span><button className={styles.textButton} type="button" onClick={() => onOpenItem(row.item.id)}>Ver detalle <Icon name="arrow-right" size={14} /></button></div> : null}
  </article>;
}

function buildInventoryRows(items: Item[], inventory: InventoryItem[]): InventoryRow[] {
  const byItemId = new Map(inventory.filter((entry) => entry.active).map((entry) => [entry.itemId, entry]));
  return items.filter((item) => item.active).map((item) => ({ item, inventoryItem: byItemId.get(item.id) ?? null, unit: item.unit, storage: item.storage }))
    .sort((a, b) => displayLabel(a.storage).localeCompare(displayLabel(b.storage), 'es') || a.item.name.localeCompare(b.item.name, 'es'));
}
function groupRows(rows: InventoryRow[]) {
  const result = new Map<string, InventoryRow[]>();
  rows.forEach((row) => { const key = row.storage.trim(); result.set(key, [...(result.get(key) ?? []), row]); });
  return result;
}
function isLowStockRow(row: InventoryRow) {
  return Boolean(row.inventoryItem && !NON_PURCHASABLE_ITEM_KINDS.includes(row.item.kind) && row.inventoryItem.quantity <= row.item.low);
}
function normalize(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim(); }
