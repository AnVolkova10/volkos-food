import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { navigate, openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { StatePicker } from '@/components/StatePicker';
import { Stepper } from '@/components/Stepper';
import ui from '@/components/ui.module.css';
import { cardNote, cardShown, cardView, isByState, isMeasured, portionOf, stepByPortion, stockStatus, stockView } from '@/domain/measures';
import { useStore } from '@/store/useStore';
import type { StockState } from '@/types';
import { dueLabel } from '@/utils/dates';
import { familyOf } from '@/utils/foodArtwork';
import { displayLabel } from '@/utils/foodPresentation';
import { editableQuantity, formatQuantity, parseQuantity, roundQuantity, unitLabel } from '@/utils/quantity';
import { FAMILY_LABELS } from '@/utils/tableModel';
import type { TableEntry } from '@/utils/tableModel';
import styles from './ItemCard.module.css';

type ItemCardProps = { entry: TableEntry; anchor: DOMRect | null; onClose: () => void };

const SAVE_DELAY = 650;

// The quick card of an object: change how much there is, or whether there is, without opening a form.
export function ItemCard({ entry, anchor, onClose }: ItemCardProps) {
  const { item, row, low, out, dueInDays } = entry;
  const recipeItems = useStore(state => state.recipeItems);
  const recipesLoaded = useStore(state => state.status.recipeItems.loaded);
  const availableRecipes = useStore(state => state.availableRecipes);
  const [position, setPosition] = useState<{ left: number; top: number; origin: string } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const byState = isByState(item);

  const recipeCount = useMemo(() => {
    const active = new Set(availableRecipes.filter(candidate => candidate.recipe.active).map(candidate => candidate.recipe.id));
    return new Set(recipeItems.filter(recipeItem => recipeItem.itemId === item.id && active.has(recipeItem.recipeId)).map(recipeItem => recipeItem.recipeId)).size;
  }, [availableRecipes, recipeItems, item.id]);

  useLayoutEffect(() => {
    const element = card.current;
    if (!element || !anchor || window.innerWidth < 760) { setPosition(null); return; }
    const { width, height } = element.getBoundingClientRect();
    const gap = 16;
    const onRight = anchor.right + gap + width <= window.innerWidth - 12;
    const left = Math.max(12, onRight ? anchor.right + gap : anchor.left - gap - width);
    const top = Math.max(76, Math.min(window.innerHeight - height - 12, anchor.top + anchor.height / 2 - height / 2));
    setPosition({ left, top, origin: `${onRight ? 'left' : 'right'} ${Math.round(anchor.top + anchor.height / 2 - top)}px` });
  }, [anchor]);

  const place = item.storage ? displayLabel(item.storage) : '';
  const view = stockView(item);
  const amountView = cardView(item);

  return (
    <div
      ref={card}
      className={styles.card}
      role="dialog"
      aria-label={item.name}
      style={position ? { left: position.left, top: position.top, transformOrigin: position.origin } : undefined}
      data-floating={position ? true : undefined}
      data-card
    >
      <button type="button" className={`${ui.icon} ${styles.close}`} onClick={onClose} aria-label="Cerrar"><Icon name="close" size={18} /></button>
      <div className={styles.head}>
        <FoodVisual className={styles.art} id={item.id} category={item.cat} kind={item.kind} ghost={out} />
        <div className={styles.title}>
          <h3>{item.name}</h3>
          <p>{FAMILY_LABELS[familyOf(item)]}{place ? ` · ${place}` : ''}{byState && item.container ? ` · ${unitLabel(item.container, 1)}` : ''}</p>
        </div>
      </div>

      {byState ? <StateAmount itemId={item.id} name={item.name} state={stockStatus(item, row)} /> : <Amount entry={entry} />}

      {(low && !byState) || dueInDays !== null || isMeasured(item) ? (
        <div className={styles.facts}>
          {low && !byState ? <span className={`${ui.pill} ${ui.pillWarn}`}>Queda poco · mínimo {formatQuantity(cardShown(item, item.low), amountView.unit)}</span> : null}
          {dueInDays !== null && row ? <span className={`${ui.pill} ${dueInDays <= 2 ? ui.pillDanger : dueInDays <= 7 ? ui.pillWarn : ''}`}><Icon name="clock" size={13} />{dueLabel(row.dueDate)}</span> : null}
          {isMeasured(item) ? <span className={ui.pill}>{`${unitLabel(view.unit, 1)} de ${formatQuantity(view.scale, item.unit)}`}{portionOf(item) ? ` · porción de ${formatQuantity(portionOf(item) as number, item.unit)}` : ''}</span> : null}
        </div>
      ) : null}

      <div className={styles.actions}>
        <button type="button" className={`${ui.quiet} ${ui.small}`} disabled={recipesLoaded && recipeCount === 0} onClick={() => navigate('/recetas', { con: item.id })}>
          <Icon name="book" size={16} /> {recipesLoaded && recipeCount === 0 ? 'Sin recetas' : 'Ver recetas'}{recipeCount ? <span className={ui.count}>{recipeCount}</span> : null}
        </button>
        <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => openPanel('alimento', item.id)}><Icon name="pencil" size={16} /> Editar</button>
      </div>
    </div>
  );
}

// What goes by state: hay, queda poco or no hay, saved on the tap.
function StateAmount({ itemId, name, state }: { itemId: string; name: string; state: StockState }) {
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const choose = (next: StockState) => {
    setSaveState('saving');
    void useStore.getState().setStockState(itemId, next).then(result => {
      if (!result.ok) useStore.getState().notify('error', `No se guardó ${name}: ${result.error.message}`);
      if (alive.current) setSaveState(result.ok ? 'saved' : 'error');
    });
  };
  return (
    <div className={styles.amount}>
      <StatePicker wide value={state} onChange={choose} label={`Cuánto queda de ${name}`} />
      <p className={styles.status} role="status">
        {saveState === 'saving' ? <><span className={ui.spinner} /> Guardando…</>
          : saveState === 'saved' ? <><Icon name="check" size={15} /> Guardado</>
          : saveState === 'error' ? 'No se pudo guardar' : ''}
      </p>
    </div>
  );
}

// What is counted or measured: an amount that saves itself shortly after the last change. What is measured one at a
// time goes one at a time and says its containers underneath (Ángela, 25/11); the rest of what is measured is typed in
// containers, and nudged a quarter at a time, or one portion at a time when it has a portion (Sprint 13). Either way it
// is saved in its measure.
function Amount({ entry }: { entry: TableEntry }) {
  const { item, quantity } = entry;
  const view = cardView(item);
  const portion = portionOf(item);
  // An amount − or + reached by portions, as it is stored: saving it sends those grams, not the containers shown times
  // their size, which would not be exact.
  const exact = useRef<{ shown: number; stored: number } | null>(portion ? { shown: cardShown(item, quantity), stored: quantity } : null);
  const toStored = (shown: number) => (exact.current && exact.current.shown === shown ? exact.current.stored : roundQuantity(shown * view.scale));
  const remember = (shown: number, stored: number) => { exact.current = portion ? { shown, stored } : null; };
  const [draft, setDraft] = useState(() => editableQuantity(cardShown(item, quantity)));
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  // What the card showed or saved last, as it shows it: opening and closing the card saves nothing, also when the
  // sheet holds 3,996 and the card says 4.
  const sent = useRef(cardShown(item, quantity));
  const pending = useRef<number | null>(null);
  const alive = useRef(true);
  const parsed = parseQuantity(draft);

  const save = (shown: number) => {
    sent.current = shown;
    pending.current = null;
    if (alive.current) setSaveState('saving');
    void useStore.getState().setQuantity(item.id, toStored(shown)).then(result => {
      if (!result.ok) useStore.getState().notify('error', `No se guardó ${item.name}: ${result.error.message}`);
      if (!alive.current) return;
      if (result.ok) { if (sent.current === shown) setSaveState('saved'); return; }
      // A newer amount is already waiting to be saved: leave it alone.
      if (pending.current !== null) return;
      const stored = useStore.getState().inventory.find(candidate => candidate.itemId === item.id && candidate.active)?.quantity ?? 0;
      sent.current = cardShown(item, stored);
      remember(sent.current, stored);
      setDraft(editableQuantity(sent.current));
      setSaveState('error');
    });
  };
  const saveRef = useRef(save);
  saveRef.current = save;

  // Save shortly after the last change, and never lose one when the card closes. Amounts compare as shown, so
  // opening and closing the card saves nothing even when the stored amount has more decimals than the screen.
  useEffect(() => {
    // Half-typed text keeps the last valid amount waiting; it is saved when the card closes.
    if (parsed === null) return;
    if (parsed === sent.current) {
      if (pending.current !== null) useStore.getState().showQuantity(item.id, toStored(parsed));
      pending.current = null;
      return;
    }
    pending.current = parsed;
    useStore.getState().showQuantity(item.id, toStored(parsed));
    const timer = window.setTimeout(() => saveRef.current(parsed), SAVE_DELAY);
    return () => window.clearTimeout(timer);
    // toStored follows the food, so `item` stands for it.
  }, [parsed, item]);
  // An amount changed somewhere else while the card is open (its editor, cooking, a fresh read) shows here too, so a
  // press never starts from an old one; unless something typed here is still waiting to be saved, which wins.
  useEffect(() => {
    if (pending.current !== null) return;
    const shown = cardShown(item, quantity);
    if (shown === sent.current) return;
    sent.current = shown;
    remember(shown, quantity);
    setDraft(editableQuantity(shown));
    setSaveState('idle');
  }, [quantity, item]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (pending.current !== null) saveRef.current(pending.current);
    };
  }, []);

  // One portion less or more, in grams, landing on whole portions.
  const stepPortion = (direction: 1 | -1) => {
    if (!portion) return;
    const stored = stepByPortion(toStored(parsed ?? 0), portion, direction);
    const shown = roundQuantity(stored / view.scale);
    remember(shown, stored);
    setDraft(editableQuantity(shown));
    setSaveState('idle');
  };

  const invalid = parsed === null;
  const measure = parsed !== null ? cardNote(item, toStored(parsed)) : '';
  return (
    <div className={styles.amount}>
      <Stepper large value={draft} onChange={value => { setDraft(value); setSaveState('idle'); }} step={view.step} onStep={portion ? stepPortion : undefined} label={`Cantidad de ${item.name}`} unit={unitLabel(view.unit, parsed ?? 2)} invalid={invalid} />
      <p className={styles.status} role="status">
        {invalid ? 'Usá un número, por ejemplo 1,5'
          : saveState === 'saving' ? <><span className={ui.spinner} /> Guardando…</>
          : saveState === 'saved' ? <><Icon name="check" size={15} /> Guardado{measure ? ` · ${measure}` : ''}</>
          : saveState === 'error' ? 'No se pudo guardar'
          : parsed !== sent.current ? 'Se guarda solo…' : measure}
      </p>
    </div>
  );
}
