import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { navigate, openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { Stepper } from '@/components/Stepper';
import ui from '@/components/ui.module.css';
import { useStore } from '@/store/useStore';
import { dueLabel } from '@/utils/dates';
import { familyOf } from '@/utils/foodArtwork';
import { displayLabel } from '@/utils/foodPresentation';
import { editableQuantity, formatQuantity, parseQuantity, quantityStep, roundQuantity, unitLabel } from '@/utils/quantity';
import { FAMILY_LABELS } from '@/utils/tableModel';
import type { TableEntry } from '@/utils/tableModel';
import styles from './ItemCard.module.css';

type ItemCardProps = { entry: TableEntry; anchor: DOMRect | null; onClose: () => void };

const SAVE_DELAY = 650;

// The quick card of an object: change how much there is without opening a form.
export function ItemCard({ entry, anchor, onClose }: ItemCardProps) {
  const { item, row, quantity, low, out, dueInDays } = entry;
  const recipeItems = useStore(state => state.recipeItems);
  const recipesLoaded = useStore(state => state.status.recipeItems.loaded);
  const availableRecipes = useStore(state => state.availableRecipes);

  const [draft, setDraft] = useState(() => editableQuantity(quantity));
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [position, setPosition] = useState<{ left: number; top: number; origin: string } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const sent = useRef(roundQuantity(quantity));
  const pending = useRef<number | null>(null);
  const alive = useRef(true);

  const parsed = parseQuantity(draft);
  const recipeCount = useMemo(() => {
    const active = new Set(availableRecipes.filter(candidate => candidate.recipe.active).map(candidate => candidate.recipe.id));
    return new Set(recipeItems.filter(recipeItem => recipeItem.itemId === item.id && active.has(recipeItem.recipeId)).map(recipeItem => recipeItem.recipeId)).size;
  }, [availableRecipes, recipeItems, item.id]);

  const save = (value: number) => {
    sent.current = value;
    pending.current = null;
    if (alive.current) setSaveState('saving');
    void useStore.getState().setQuantity(item.id, value).then(result => {
      if (!result.ok) useStore.getState().notify('error', `No se guardó ${item.name}: ${result.error.message}`);
      if (!alive.current) return;
      if (result.ok) { if (sent.current === value) setSaveState('saved'); return; }
      // A newer amount is already waiting to be saved: leave it alone.
      if (pending.current !== null) return;
      const shown = useStore.getState().inventory.find(candidate => candidate.itemId === item.id && candidate.active)?.quantity ?? 0;
      sent.current = roundQuantity(shown);
      setDraft(editableQuantity(shown));
      setSaveState('error');
    });
  };
  const saveRef = useRef(save);
  saveRef.current = save;

  // Save shortly after the last change, and never lose one when the card closes.
  useEffect(() => {
    // Half-typed text keeps the last valid amount waiting; it is saved when the card closes.
    if (parsed === null) return;
    if (parsed === sent.current) {
      if (pending.current !== null) useStore.getState().showQuantity(item.id, parsed);
      pending.current = null;
      return;
    }
    pending.current = parsed;
    useStore.getState().showQuantity(item.id, parsed);
    const timer = window.setTimeout(() => saveRef.current(parsed), SAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [parsed, item.id]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (pending.current !== null) saveRef.current(pending.current);
    };
  }, []);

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
  const invalid = parsed === null;

  return (
    <div
      ref={card}
      className={styles.card}
      role="dialog"
      aria-label={item.name}
      style={position ? { left: position.left, top: position.top, transformOrigin: position.origin } : undefined}
      data-floating={position ? true : undefined}
    >
      <button type="button" className={`${ui.icon} ${styles.close}`} onClick={onClose} aria-label="Cerrar"><Icon name="close" size={18} /></button>
      <div className={styles.head}>
        <FoodVisual className={styles.art} name={item.name} img={item.img} category={item.cat} kind={item.kind} ghost={(parsed ?? quantity) <= 0} />
        <div className={styles.title}>
          <h3>{item.name}</h3>
          <p>{FAMILY_LABELS[familyOf(item)]}{place ? ` · ${place}` : ''}</p>
        </div>
      </div>

      <div className={styles.amount}>
        <Stepper large value={draft} onChange={value => { setDraft(value); setSaveState('idle'); }} step={quantityStep(item.unit)} label={`Cantidad de ${item.name}`} unit={unitLabel(item.unit, parsed ?? 2)} invalid={invalid} />
        <p className={styles.status} role="status">
          {invalid ? 'Usá un número, por ejemplo 1,5'
            : saveState === 'saving' ? <><span className={ui.spinner} /> Guardando…</>
            : saveState === 'saved' ? <><Icon name="check" size={15} /> Guardado</>
            : saveState === 'error' ? 'No se pudo guardar'
            : parsed !== sent.current ? 'Se guarda solo…' : ''}
        </p>
      </div>

      {low || out || dueInDays !== null || item.base ? (
        <div className={styles.facts}>
          {out ? <span className={`${ui.pill} ${ui.pillDanger}`}>Se terminó</span> : null}
          {low ? <span className={`${ui.pill} ${ui.pillWarn}`}>Queda poco · mínimo {formatQuantity(item.low, item.unit)}</span> : null}
          {dueInDays !== null && row ? <span className={`${ui.pill} ${dueInDays <= 2 ? ui.pillDanger : dueInDays <= 7 ? ui.pillWarn : ''}`}><Icon name="clock" size={13} />{dueLabel(row.dueDate)}</span> : null}
          {item.base ? <span className={ui.pill}>No se descuenta al cocinar</span> : null}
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
