import { useMemo, useState } from 'react';
import { openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { Stepper } from '@/components/Stepper';
import ui from '@/components/ui.module.css';
import { isByState, stockView, toShown, toStored } from '@/domain/measures';
import { useStore } from '@/store/useStore';
import { displayLabel } from '@/utils/foodPresentation';
import { formatPricePresentation, formatUnitPrice } from '@/utils/prices';
import { editableQuantity, formatQuantity, parseQuantity, unitLabel } from '@/utils/quantity';
import { plural } from '@/utils/text';
import { buildLowStockShoppingItems, groupShoppingItemsByMarket } from '@/domain/shopping';
import type { LowStockShoppingItem } from '@/domain/shopping';
import page from './page.module.css';
import styles from './ShoppingScreen.module.css';

export function ShoppingScreen() {
  const items = useStore(state => state.items);
  const inventory = useStore(state => state.inventory);
  const itemPrices = useStore(state => state.itemPrices);
  const loaded = useStore(state => state.status.items.loaded && state.status.inventory.loaded);
  const loading = useStore(state => state.status.items.loading || state.status.inventory.loading);
  const error = useStore(state => state.status.items.error ?? state.status.inventory.error);
  const loadAll = useStore(state => state.loadAll);
  const [restocking, setRestocking] = useState<string | null>(null);

  const shoppingItems = useMemo(() => buildLowStockShoppingItems(items, inventory, itemPrices), [items, inventory, itemPrices]);
  const byMarket = groupShoppingItemsByMarket(shoppingItems);
  const count = new Set(shoppingItems.map(entry => entry.item.id)).size;

  return (
    <div className={`${page.page} ${page.narrow}`}>
      <div className={page.cloth}>
        <header className={page.head}>
          <div>
            <h1 className={page.title}>Compras</h1>
            {loaded && count > 0 ? <p className={page.sub}>{plural(count, 'cosa')} por reponer en {plural(byMarket.size, 'lugar', 'lugares')}</p> : null}
          </div>
        </header>

        {error && !loading ? (
          <div className={page.stack}>
            <div className={ui.warning} role="status">
              {loaded ? 'No pudimos actualizar: esto es lo último que se guardó.' : error.message}
              <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => void loadAll(true)}>Reintentar</button>
            </div>
          </div>
        ) : null}

        {!loaded ? (loading ? <div className={page.loading} role="status"><span className={ui.spinner} /> Revisando la cocina…</div> : null)
          : count === 0 ? (
            <div className={page.empty}>
              <span className={styles.allGood}><Icon name="check" size={40} /></span>
              <h2>No falta nada</h2>
              <p>Cuando algo llegue a su mínimo, o quede poco, aparece acá.</p>
            </div>
          ) : [...byMarket.entries()].map(([market, entries]) => (
            <section key={market}>
              <h2 className={page.sectionTitle}>{market === 'Sin mercado' ? 'Sin lugar de compra' : displayLabel(market)} <span>{entries.length}</span></h2>
              <ul className={styles.list}>
                {entries.map(entry => {
                  const key = `${market}:${entry.item.id}`;
                  return <ShoppingRow key={key} entry={entry} open={restocking === key} onToggle={() => setRestocking(current => (current === key ? null : key))} />;
                })}
              </ul>
            </section>
          ))}
      </div>
    </div>
  );
}

function ShoppingRow({ entry, open, onToggle }: { entry: LowStockShoppingItem; open: boolean; onToggle: () => void }) {
  const { item, inventoryItem, itemPrice, status } = entry;
  const setQuantity = useStore(state => state.setQuantity);
  const setStockState = useStore(state => state.setStockState);
  const notify = useStore(state => state.notify);
  const out = status === 'out';
  const byState = isByState(item);
  const view = stockView(item);
  // Bought: what there was plus one more, in whole packages for what is measured.
  const [draft, setDraft] = useState(() => editableQuantity(toShown(item, Math.max(inventoryItem.quantity, item.low)) + (view.scale === 1 ? view.step : 1)));
  const parsed = parseQuantity(draft);

  const confirm = () => {
    if (parsed === null) return;
    onToggle();
    void setQuantity(item.id, toStored(item, parsed)).then(result => {
      if (result.ok) notify('ok', `${item.name}: ${formatQuantity(parsed, view.unit)}`);
      else notify('error', `No se guardó ${item.name}: ${result.error.message}`);
    });
  };
  // What goes by state: one tap and there is some again.
  const restock = () => {
    void setStockState(item.id, 'ok').then(result => {
      if (result.ok) notify('ok', `${item.name}: hay`);
      else notify('error', `No se guardó ${item.name}: ${result.error.message}`);
    });
  };

  return (
    <li className={styles.row}>
      <button type="button" className={styles.itemButton} onClick={() => openPanel('alimento', item.id)} aria-label={`Editar ${item.name}`}>
        <FoodVisual className={styles.art} name={item.name} img={item.img} category={item.cat} kind={item.kind} ghost={out} />
      </button>
      <div className={styles.text}>
        <strong>{item.name}</strong>
        <span className={out ? styles.out : styles.low}>
          {byState ? (out ? 'No hay' : 'Queda poco')
            : <>{out ? 'Se terminó' : `Queda ${formatQuantity(toShown(item, inventoryItem.quantity), view.unit)}`}{item.low > 0 ? ` · mínimo ${formatQuantity(toShown(item, item.low), view.unit)}` : ''}</>}
        </span>
        {itemPrice ? <span className={styles.price}>{formatPricePresentation(itemPrice)} · {formatUnitPrice(itemPrice)}</span> : null}
      </div>
      {byState ? (
        <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={restock}><Icon name="check" size={16} /> Ya compré</button>
      ) : open ? (
        <form className={styles.restock} onSubmit={event => { event.preventDefault(); confirm(); }}>
          <Stepper value={draft} onChange={setDraft} step={view.scale === 1 ? view.step : 1} label={`Cuánto ${item.name} hay ahora`} unit={unitLabel(view.unit, parsed ?? 2)} invalid={parsed === null} autoFocus />
          <button type="submit" className={`${ui.button} ${ui.small}`} disabled={parsed === null}>Listo</button>
          <button type="button" className={ui.icon} onClick={onToggle} aria-label="Cancelar"><Icon name="close" size={18} /></button>
        </form>
      ) : (
        <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={onToggle}><Icon name="check" size={16} /> Ya compré</button>
      )}
    </li>
  );
}
