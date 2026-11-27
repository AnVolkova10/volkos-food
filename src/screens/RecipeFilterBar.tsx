import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { closePanel, openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import ui from '@/components/ui.module.css';
import { DIFFICULTY_LABELS } from '@/consts';
import { countFilters, NO_FILTERS } from '@/domain/recipeFinder';
import type { Meal, RecipeFilters, RecipeOrder } from '@/domain/recipeFinder';
import {
  cleared, FILTER_LABELS, LEVELS, LIST_OPTIONS, MINUTE_TOPS, OPTION_ART, ORDER_OPTIONS, orderHint, pillActive, pillArt, pillText, toggled,
} from './recipeFilterModel';
import type { FilterKey } from './recipeFilterModel';
import styles from './RecipeFilterBar.module.css';

const PILLS: FilterKey[] = ['order', 'meal', 'occasion', 'flavor', 'veg', 'time', 'difficulty'];
const PANEL_WIDTH: Record<FilterKey, number> = { order: 360, meal: 380, occasion: 400, flavor: 380, veg: 0, time: 280, difficulty: 300 };
const DEFAULT_ORDERS: RecipeOrder[] = ['hour'];

export const isFilterKey = (value: string | undefined): value is FilterKey => PILLS.includes(value as FilterKey);

type Props = {
  filters: RecipeFilters;
  orders: RecipeOrder[];
  meal: Meal;
  // How many recipes are in sight with these filters: «Ver 7 recetas».
  shown: number;
  // The pill whose panel is open. It lives in the address, like the other panels, so «atrás» closes it.
  open: FilterKey | null;
  onFilters: (filters: RecipeFilters) => void;
  onOrders: (orders: RecipeOrder[]) => void;
  // At the end of the row, such as «Con huevo» from a food's card.
  extra?: ReactNode;
};

// The filters of the recipe book, as Ángela chose them on 25/11: a row of pills under the search; each one opens a
// panel with its options, drawn with foods of the table, and says what is chosen. On a phone the row slides sideways
// and the panel comes up from below.
export function RecipeFilterBar({ filters, orders, meal, shown, open, onFilters, onOrders, extra }: Props) {
  const pills = useRef(new Map<FilterKey, HTMLButtonElement>());
  const count = countFilters(filters);
  const press = (key: FilterKey) => {
    if (key === 'veg') onFilters({ ...filters, veg: !filters.veg });
    else if (open === key) closePanel();
    else openPanel('filtro', key);
  };
  const close = () => {
    const pill = open ? pills.current.get(open) : undefined;
    closePanel();
    pill?.focus();
  };

  return (
    <div className={styles.bar}>
      <div className={styles.scroller} role="toolbar" aria-label="Filtros del recetario">
        {PILLS.map(key => {
          const active = pillActive(key, filters);
          // Only what is chosen carries a drawing or a sign (Ángela, 25/11); «Ordenar» always has an order on.
          const art = active ? pillArt(key, filters) : null;
          const icon = key === 'order' ? 'sort' : key === 'time' && active ? 'clock' : null;
          return (
            <button
              key={key}
              ref={element => { if (element) pills.current.set(key, element); else pills.current.delete(key); }}
              type="button"
              className={styles.pill}
              data-filter={key}
              data-active={active || undefined}
              data-open={open === key || undefined}
              aria-pressed={key === 'veg' ? filters.veg : undefined}
              aria-expanded={key === 'veg' ? undefined : open === key}
              aria-haspopup={key === 'veg' ? undefined : 'dialog'}
              title={key === 'veg' ? 'Vegetarianas y veganas' : undefined}
              onClick={() => press(key)}
            >
              {art ? <FoodVisual className={styles.pillArt} id={art} /> : icon ? <Icon name={icon} size={16} /> : null}
              <span className={styles.pillText}>{pillText(key, filters, orders)}</span>
              {key === 'veg' ? null : <Icon name="chevron-down" size={15} className={styles.chevron} />}
            </button>
          );
        })}
        {/* Last, and its place kept while there is nothing to take off, so its coming never moves the pills along
            or down (Ángela, 25/11). */}
        <button type="button" className={`${styles.pill} ${styles.clear}`} data-idle={count ? undefined : true}
          disabled={!count} aria-hidden={count ? undefined : true} tabIndex={count ? undefined : -1} onClick={() => onFilters(NO_FILTERS)}>
          <Icon name="close" size={15} /> Sacar filtros
        </button>
        {extra}
      </div>
      {open && open !== 'veg' ? (
        <FilterPanel which={open} anchor={pills.current.get(open) ?? null} filters={filters} orders={orders} meal={meal} shown={shown}
          onFilters={onFilters} onOrders={onOrders} onClose={close} />
      ) : null}
    </div>
  );
}

type PanelProps = Omit<Props, 'open'> & { which: Exclude<FilterKey, 'veg'>; anchor: HTMLElement | null; onClose: () => void };

// Under its pill on a computer; from below on a phone. A veil around it closes it, so a tap outside never also opens
// what was under it.
function FilterPanel({ which, anchor, filters, orders, meal, shown, onFilters, onOrders, onClose }: PanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    const placeIt = () => {
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const width = Math.min(PANEL_WIDTH[which], window.innerWidth - 32);
      setPlace({ top: rect.bottom + 8, left: Math.max(16, Math.min(rect.left, window.innerWidth - width - 16)), width });
    };
    // While the page still rises in, as right after entering Recetas or reloading it with a panel open, the pill moves
    // with it: the panel follows it until it lands, or it would stay up to 12 px low.
    let frame = 0;
    const follow = () => {
      placeIt();
      const rising = anchor && document.getAnimations().some(({ effect }) => effect instanceof KeyframeEffect
        && effect.target instanceof Element && effect.target.contains(anchor) && Number.isFinite(effect.getComputedTiming().endTime));
      frame = rising ? requestAnimationFrame(follow) : 0;
    };
    follow();
    window.addEventListener('scroll', placeIt, true);
    window.addEventListener('resize', placeIt);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', placeIt, true); window.removeEventListener('resize', placeIt); };
  }, [anchor, which]);
  useEffect(() => {
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose(); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const choosing = which === 'meal' || which === 'occasion' || which === 'flavor';
  const clearable = which === 'order' ? orders.join() !== DEFAULT_ORDERS.join() : pillActive(which, filters);
  let content: ReactNode;
  if (choosing) {
    content = (
      <div className={styles.tiles}>
        {LIST_OPTIONS[which].map(option => {
          const chosen = filters[which].includes(option.value);
          return (
            <button key={option.value} type="button" className={styles.tile} aria-pressed={chosen}
              onClick={() => onFilters({ ...filters, [which]: toggled(filters[which], option.value) })}>
              <FoodVisual className={styles.tileArt} id={OPTION_ART[which][option.value]} />
              <span>{option.label}</span>
              {chosen ? <span className={styles.tick} aria-hidden="true"><Icon name="check" size={13} /></span> : null}
            </button>
          );
        })}
      </div>
    );
  } else if (which === 'time') {
    content = (
      <div className={`${styles.tiles} ${styles.two}`}>
        {MINUTE_TOPS.map(minutes => (
          <button key={minutes} type="button" className={styles.tile} aria-pressed={filters.maxTime === minutes}
            aria-label={`Hasta ${minutes} minutos`}
            onClick={() => onFilters({ ...filters, maxTime: filters.maxTime === minutes ? null : minutes })}>
            <span className={styles.minutes}><small>hasta</small>{minutes}<small>minutos</small></span>
          </button>
        ))}
      </div>
    );
  } else if (which === 'difficulty') {
    content = (
      <div className={styles.rows}>
        {LEVELS.map(level => (
          <button key={level} type="button" className={styles.row} aria-pressed={filters.difficulty.includes(level)}
            onClick={() => onFilters({ ...filters, difficulty: toggled(filters.difficulty, level) })}>
            <span className={styles.dots} aria-hidden="true">{LEVELS.map(dot => <i key={dot} data-on={dot <= level || undefined} />)}</span>
            {DIFFICULTY_LABELS[level]}
          </button>
        ))}
      </div>
    );
  } else {
    content = (
      <div className={styles.rows}>
        {ORDER_OPTIONS.map(option => (
          <button key={option.value} type="button" className={styles.row} aria-pressed={orders.includes(option.value)}
            onClick={() => onOrders(toggled(orders, option.value))}>
            <span className={styles.switch} aria-hidden="true" />
            <span className={styles.rowText}><strong>{option.label}</strong><small>{orderHint(option.value, meal)}</small></span>
          </button>
        ))}
        <p className={styles.note}>Se combinan en este orden.</p>
      </div>
    );
  }

  return createPortal(
    <>
      <div className={styles.veil} onClick={onClose} aria-hidden="true" />
      <div ref={panel} className={styles.panel} style={place} role="dialog" aria-label={FILTER_LABELS[which]} tabIndex={-1}>
        <div className={styles.head}>
          <h2>{FILTER_LABELS[which]}</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar"><Icon name="close" size={18} /></button>
        </div>
        <div className={styles.body}>{content}</div>
        <div className={styles.foot}>
          {clearable ? (
            <button type="button" className={`${ui.ghost} ${ui.small}`}
              onClick={() => (which === 'order' ? onOrders(DEFAULT_ORDERS) : onFilters(cleared(which, filters)))}>
              {which === 'order' ? 'Volver a la hora' : 'Sacar'}
            </button>
          ) : <span />}
          <button type="button" className={`${ui.button} ${ui.small}`} onClick={onClose}>{shown === 0 ? 'Ninguna receta' : shown === 1 ? 'Ver 1 receta' : `Ver ${shown} recetas`}</button>
        </div>
      </div>
    </>,
    document.body,
  );
}
