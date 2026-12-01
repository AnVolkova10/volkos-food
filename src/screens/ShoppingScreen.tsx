import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { closePanel, navigate, openPanel, useRoute } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import ui from '@/components/ui.module.css';
import { isByState, stockView, toShown, typedStored, typedView } from '@/domain/measures';
import { buildLowStockShoppingItems, isHomemade, NO_MARKET } from '@/domain/shopping';
import type { LowStockShoppingItem } from '@/domain/shopping';
import { bagOrder, buildBags, liveTicks, proposedAmount } from '@/domain/shoppingBags';
import type { ShoppingBag } from '@/domain/shoppingBags';
import { useShoppingTicks } from '@/store/useShoppingTicks';
import { useStore } from '@/store/useStore';
import { displayLabel } from '@/utils/foodPresentation';
import { formatPricePresentation } from '@/utils/prices';
import { editableQuantity, formatQuantity, parseQuantity, unitLabel } from '@/utils/quantity';
import { plural } from '@/utils/text';
import forms from './forms.module.css';
import page from './page.module.css';
import styles from './ShoppingScreen.module.css';

// What is made at home goes in its own bag, «Para hacer» (Ángela, 01/12).
const bagLabel = (market: string) => (market === NO_MARKET ? 'Sin lugar de compra' : isHomemade(market) ? 'Para hacer' : displayLabel(market));
// Only what was made at home is ticked: it is saved as made, not bought.
const onlyHomemade = (entries: LowStockShoppingItem[]) => entries.length > 0 && entries.every(entry => isHomemade(entry.market));

// Compras as paper bags, one per place, each with its list (Sprint 12, Ángela, 25/11). Ticking only crosses a food
// out; «Guardar lo comprado» saves what was ticked, with how much there is now already proposed.
export function ShoppingScreen() {
  const items = useStore(state => state.items);
  const inventory = useStore(state => state.inventory);
  const itemPrices = useStore(state => state.itemPrices);
  const recipes = useStore(state => state.recipes);
  const loaded = useStore(state => state.status.items.loaded && state.status.inventory.loaded);
  const fresh = useStore(state => state.status.items.fresh && state.status.inventory.fresh);
  const loading = useStore(state => state.status.items.loading || state.status.inventory.loading);
  const error = useStore(state => state.status.items.error ?? state.status.inventory.error);
  const loadAll = useStore(state => state.loadAll);
  const ticks = useShoppingTicks(state => state.ids);
  const saving = useShoppingTicks(state => state.saving);
  const toggle = useShoppingTicks(state => state.toggle);
  const drop = useShoppingTicks(state => state.drop);
  const route = useRoute();
  const confirming = route.params.panel === 'comprado';
  // On a phone, one bag or all of them.
  const [place, setPlace] = useState<string | null>(null);
  // Each time «Guardar lo comprado» opens, it starts from what is ticked then.
  const [session, setSession] = useState(0);
  const [wasConfirming, setWasConfirming] = useState(false);
  if (confirming !== wasConfirming) {
    setWasConfirming(confirming);
    if (confirming) setSession(current => current + 1);
  }

  const shoppingItems = useMemo(() => buildLowStockShoppingItems(items, inventory, itemPrices), [items, inventory, itemPrices]);
  const bags = useMemo(() => buildBags(shoppingItems, bagOrder(items)), [shoppingItems, items]);
  const count = new Set(shoppingItems.map(entry => entry.item.id)).size;
  const ticked = useMemo(() => new Set(liveTicks(ticks, shoppingItems)), [ticks, shoppingItems]);
  const tickedEntries = useMemo(() => {
    const seen = new Set<string>();
    return shoppingItems.filter(entry => ticked.has(entry.item.id) && !seen.has(entry.item.id) && Boolean(seen.add(entry.item.id)));
  }, [shoppingItems, ticked]);
  const shownPlace = place && bags.some(bag => bag.market === place) ? place : null;
  // The recipe that makes each food, as the hummus's: «Para hacer» leads to it.
  const makers = useMemo(() => new Map(recipes.filter(recipe => recipe.active && recipe.yieldItemId).map(recipe => [recipe.yieldItemId, recipe.id])), [recipes]);
  const made = onlyHomemade(tickedEntries);

  // A food bought from another device, or stocked by hand, drops its tick once the kitchen is read again; one being
  // saved keeps it until its answer.
  useEffect(() => {
    if (!fresh) return;
    const stale = ticks.filter(id => !ticked.has(id) && !saving.includes(id));
    if (stale.length > 0) drop(stale);
  }, [drop, fresh, saving, ticked, ticks]);

  return (
    <div className={`${page.page} ${styles.page}`}>
      <header className={styles.head}>
        <h1 className={page.title}>Compras</h1>
        {loaded && count > 0 ? <p className={page.sub}>{plural(count, 'cosa')} por reponer en {plural(bags.length, 'lugar', 'lugares')}</p> : null}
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
        ) : <>
          {/* On a phone, where the bags do not fit side by side: one, or all (Ángela, 25/11). */}
          <div className={styles.places} role="radiogroup" aria-label="Qué bolsa ver">
            <button type="button" role="radio" className={`${ui.chip} ${styles.place}`} aria-checked={shownPlace === null} onClick={() => setPlace(null)}>
              Todas <span className={ui.count}>{count}</span>
            </button>
            {bags.map(bag => (
              <button key={bag.market} type="button" role="radio" className={`${ui.chip} ${styles.place}`} aria-checked={shownPlace === bag.market} onClick={() => setPlace(bag.market)}>
                {bagLabel(bag.market)} <span className={ui.count}>{bag.entries.length}</span>
              </button>
            ))}
          </div>
          <div className={styles.bags}>
            {bags.map((bag, index) => (
              <Bag key={bag.market} bag={bag} index={index} ticked={ticked} hidden={shownPlace !== null && shownPlace !== bag.market} makers={makers} onToggle={toggle} />
            ))}
          </div>
        </>}

      {/* Always at hand while something is ticked, above the bags. */}
      {ticked.size > 0 ? (
        <div className={styles.saveBar}>
          <button type="button" className={`${ui.button} ${styles.save}`} onClick={() => openPanel('comprado')}>
            <Icon name="check" size={18} /> {made ? 'Guardar lo hecho' : 'Guardar lo comprado'} <span className={styles.saveCount}>{ticked.size}</span>
          </button>
        </div>
      ) : null}

      <Sheet open={confirming} title={made ? 'Lo hecho' : 'Lo comprado'} onClose={closePanel}>
        {session > 0 ? <BoughtPanel key={session} entries={tickedEntries} /> : null}
      </Sheet>
    </div>
  );
}

// A paper bag hanging from its handle, with the list of its place.
function Bag({ bag, index, ticked, hidden, makers, onToggle }: { bag: ShoppingBag; index: number; ticked: Set<string>; hidden: boolean; makers: Map<string, string>; onToggle: (itemId: string) => void }) {
  const done = bag.entries.filter(entry => ticked.has(entry.item.id)).length;
  const label = bagLabel(bag.market);
  const home = isHomemade(bag.market);
  return (
    <section className={styles.bag} data-off={hidden || undefined} data-home={home || undefined} style={{ '--i': Math.min(index, 10) } as CSSProperties} aria-label={label}>
      <span className={styles.handle} aria-hidden="true" />
      <div className={styles.paper}>
        <h2 className={styles.bagTitle}>
          {label}
          <span>{done > 0 ? `${done} de ${bag.entries.length}` : bag.entries.length}</span>
        </h2>
        <ul className={styles.list}>
          {bag.entries.map(entry => <BagRow key={entry.item.id} entry={entry} ticked={ticked.has(entry.item.id)} recipeId={home ? makers.get(entry.item.id) : undefined} onToggle={() => onToggle(entry.item.id)} />)}
        </ul>
      </div>
    </section>
  );
}

function BagRow({ entry, ticked, recipeId, onToggle }: { entry: LowStockShoppingItem; ticked: boolean; recipeId?: string; onToggle: () => void }) {
  const { item, inventoryItem, itemPrice, status } = entry;
  const out = status === 'out';
  // The bag says what is left as the table shows it, in containers: Compras stays as it was (Ángela, 26/11).
  const view = stockView(item);
  const state = isByState(item)
    ? (out ? 'No hay' : 'Queda poco')
    : out ? 'Se terminó' : `Queda ${formatQuantity(toShown(item, inventoryItem.quantity), view.unit)}`;
  return (
    <li className={styles.row} data-ticked={ticked || undefined}>
      <label className={styles.rowLabel}>
        <input type="checkbox" className={styles.box} checked={ticked} onChange={onToggle} />
        <FoodVisual className={styles.art} id={item.id} category={item.cat} kind={item.kind} />
        <span className={styles.rowText}>
          <strong>{item.name}</strong>
          <small data-state={out ? 'out' : 'low'}>{state}{itemPrice ? <span className={styles.price}> · {formatPricePresentation(itemPrice)}</span> : null}</small>
        </span>
      </label>
      {recipeId ? <button type="button" className={styles.recipe} onClick={() => navigate(`/receta/${encodeURIComponent(recipeId)}`)}>Ver receta</button> : null}
    </li>
  );
}

// What was bought, with how much there is now already proposed: what there was, or the minimum, plus one. Saving
// closes the panel at once and saves each food on its own, behind; a tick goes when its food is saved.
function BoughtPanel({ entries }: { entries: LowStockShoppingItem[] }) {
  const [list] = useState(entries);
  const made = onlyHomemade(list);
  const what = made ? 'lo hecho' : 'lo comprado';
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(list.map(entry => [entry.item.id, editableQuantity(proposedAmount(entry) ?? 0)])));
  const amountOf = (itemId: string) => parseQuantity(drafts[itemId] ?? '');
  const invalid = list.some(entry => !isByState(entry.item) && amountOf(entry.item.id) === null);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (invalid || list.length === 0) return;
    const { setQuantity, setStockState, notify } = useStore.getState();
    const { markSaving, settle } = useShoppingTicks.getState();
    markSaving(list.map(entry => entry.item.id));
    closePanel();
    // Each food is one request to the sheet, about 3 seconds each: the bags show it at once, and this says it is on its way.
    notify('ok', `Guardando ${what}: ${plural(list.length, 'cosa')}…`);
    void Promise.all(list.map(entry => {
      const { item } = entry;
      const amount = amountOf(item.id);
      const saved = isByState(item) || amount === null ? setStockState(item.id, 'ok') : setQuantity(item.id, typedStored(item, amount));
      return saved.then(result => { settle(item.id, result.ok); return { name: item.name, result }; });
    })).then(results => {
      const failed = results.filter(entry => !entry.result.ok);
      if (failed.length === 0) { notify('ok', `${made ? 'Lo hecho' : 'Lo comprado'} quedó guardado: ${plural(results.length, 'cosa')}`); return; }
      const first = failed[0].result;
      notify('error', `No se guardó ${failed.map(entry => entry.name).join(', ')}${first.ok ? '' : `: ${first.error.message}`} Sigue tildado.`);
    });
  };

  // Opened with nothing ticked, as after a reload with the panel open: it says so, instead of a «Guardar» that does nothing.
  if (list.length === 0) {
    return (
      <div className={forms.waiting}>
        <p>No hay nada tildado. Tildá lo que vas comprando en cada bolsa.</p>
        <button type="button" className={ui.quiet} onClick={closePanel}>Volver a Compras</button>
      </div>
    );
  }

  return (
    <form className={forms.form} onSubmit={save}>
      <div className={forms.fields}>
        <p className={ui.hint}>{list.some(entry => isHomemade(entry.market))
          ? 'Lo que hay ahora de cada cosa, ya sumado lo que compraste o hiciste. Si es otra cantidad, cambiala.'
          : 'Lo que hay ahora de cada cosa, ya sumado lo que compraste. Si trajiste otra cantidad, cambiala.'}</p>
        <ul className={styles.bought}>
          {list.map(entry => {
            const { item } = entry;
            const view = typedView(item);
            const amount = amountOf(item.id);
            return (
              <li key={item.id} className={styles.boughtRow}>
                <FoodVisual className={styles.boughtArt} id={item.id} category={item.cat} kind={item.kind} />
                <strong>{item.name}</strong>
                {isByState(item) ? <span className={styles.boughtState}>Queda en «hay»</span> : (
                  <Stepper value={drafts[item.id] ?? ''} onChange={value => setDrafts(current => ({ ...current, [item.id]: value }))}
                    step={view.scale === 1 ? view.step : 1} label={`Cuánto ${item.name} hay ahora`} unit={unitLabel(view.unit, amount ?? 2)} invalid={amount === null} />
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className={forms.footer}>
        <button type="submit" className={ui.button} disabled={invalid}>Guardar</button>
        <button type="button" className={ui.quiet} onClick={closePanel}>Cancelar</button>
      </div>
    </form>
  );
}
