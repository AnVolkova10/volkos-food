import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { TableFoodVisual } from '@/components/TableFoodVisual';
import { useStore } from '@/store/useStore';
import { formatQuantity } from '@/utils/foodPresentation';
import { layoutTable, pileOffset, tableItems } from '@/utils/tableInventory';
import styles from './HomeScreen.module.css';

type HomeScreenProps = { onOpenItem: (id: string) => void; onAddItem: () => void; onOpenRecipes: (itemId: string) => void };

export function HomeScreen({ onOpenItem, onAddItem, onOpenRecipes }: HomeScreenProps) {
  const items = useStore(state => state.items);
  const inventory = useStore(state => state.inventory);
  const hasLoadedItems = useStore(state => state.hasLoadedItems);
  const hasLoadedInventory = useStore(state => state.hasLoadedInventory);
  const isLoadingItems = useStore(state => state.isLoadingItems);
  const isLoadingInventory = useStore(state => state.isLoadingInventory);
  const loadItems = useStore(state => state.loadItems);
  const loadInventory = useStore(state => state.loadInventory);
  const [loadErrors, setLoadErrors] = useState<Partial<Record<'items' | 'inventory', string>>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const table = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!table.current) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(table.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const unsubscribe = useStore.subscribe((state, previous) => {
      const resource = previous.isLoadingItems && !state.isLoadingItems ? 'items'
        : previous.isLoadingInventory && !state.isLoadingInventory ? 'inventory' : null;
      if (resource) setLoadErrors(current => {
        const next = { ...current };
        if (state.error) next[resource] = state.error.message;
        else delete next[resource];
        return next;
      });
    });
    const state = useStore.getState();
    if (!state.hasLoadedItems || !state.items.length) void loadItems();
    if (!state.hasLoadedInventory || !state.inventory.length) void loadInventory();
    return unsubscribe;
  }, [loadItems, loadInventory]);

  const entries = useMemo(() => tableItems(items, inventory), [items, inventory]);
  const layout = useMemo(() => layoutTable(entries, size.width, size.height), [entries, size]);
  const selected = entries.find(({ item }) => item.id === selectedId);
  const loading = isLoadingItems || isLoadingInventory;
  const loaded = hasLoadedItems && hasLoadedInventory;
  const failed = Object.keys(loadErrors).length > 0;
  const refresh = () => { setLoadErrors({}); void Promise.all([loadItems(), loadInventory()]); };

  return <main className={styles.screen} aria-label="Mi cocina">
    <div className={styles.toolbar}><h1>Mi cocina</h1><button onClick={refresh} disabled={loading} aria-label="Actualizar cocina" title="Actualizar"><Icon name="refresh" size={19} /></button></div>
    {failed ? <div className={styles.notice} role="alert">No se pudo actualizar el inventario. <button onClick={refresh} disabled={loading}>Reintentar</button></div> : null}
    {!loaded && !failed ? <div className={styles.empty} role="status">Cargando…</div> : null}
    {loaded && !entries.length && !failed ? <div className={styles.empty}><p>Sin stock</p><button onClick={onAddItem}><Icon name="plus" size={18} /> Agregar alimento</button></div> : null}
    <div ref={table} className={styles.table} aria-label="Alimentos y objetos disponibles" aria-busy={loading}>
      <div className={styles.arrangement} style={{ width: layout.width, height: layout.height, transform: `translate(-50%, -50%) scale(${layout.scale})` }}>
      {layout.piles.map(({ item, quantity, x, y, radius, pitch, iconSize, copies, fraction, overflow }, groupIndex) => {
        return <div key={item.id} className={styles.pile} style={{ left: x - radius, top: y - radius, width: radius * 2, height: radius * 2 }}>
          <button className={`${styles.object} ${selectedId === item.id ? styles.selected : ''}`} onClick={() => setSelectedId(selectedId === item.id ? null : item.id)} aria-label={`${item.name}, ${formatQuantity(quantity, item.unit)}${overflow ? ', pila resumida' : ''}`} aria-pressed={selectedId === item.id} title={`${item.name} · ${formatQuantity(quantity, item.unit)}`}>
            {Array.from({ length: copies }, (_, index) => {
              const offset = pileOffset(index, groupIndex, pitch);
              const low = quantity <= item.low || (index === copies - 1 && fraction < 1 && !overflow);
              return <span key={index} className={`${styles.copy} ${low ? styles.low : ''}`} style={{ width: iconSize, height: iconSize, left: radius - iconSize / 2 + offset.x, top: radius - iconSize / 2 + offset.y, transform: `rotate(${offset.rotation}deg)` }}><TableFoodVisual item={item} /></span>;
            })}
            {overflow ? <span className={styles.bulk} aria-hidden="true">+</span> : null}
          </button>
        </div>;
      })}
      </div>
    </div>
    {selected ? <div className={styles.selection} role="region" aria-label="Alimento seleccionado"><div><strong>{selected.item.name}</strong><span>{formatQuantity(selected.quantity, selected.item.unit)}</span></div><button className={styles.edit} onClick={() => onOpenItem(selected.item.id)}>Editar</button><button className={styles.recipes} onClick={() => onOpenRecipes(selected.item.id)}>Ver recetas</button><button className={styles.close} onClick={() => setSelectedId(null)} aria-label="Cerrar detalle">×</button></div> : null}
  </main>;
}
