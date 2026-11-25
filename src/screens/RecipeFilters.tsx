import type { ReactNode } from 'react';
import ui from '@/components/ui.module.css';
import { DIFFICULTY_LABELS, RECIPE_FLAVOR_OPTIONS, RECIPE_MEAL_OPTIONS, RECIPE_OCCASION_OPTIONS } from '@/consts';
import { countFilters, NO_FILTERS } from '@/domain/recipeFinder';
import type { RecipeFilters, RecipeOrder } from '@/domain/recipeFinder';
import type { DifficultyLevel, FieldOption } from '@/types';
import styles from './RecipesScreen.module.css';

const ORDERS: FieldOption<RecipeOrder>[] = [
  { value: 'hour', label: 'Según la hora' },
  { value: 'quickest', label: 'Más rápidas' },
  { value: 'easiest', label: 'Más fáciles' },
];
const MINUTES = [10, 30];
const LEVELS = Object.keys(DIFFICULTY_LABELS).map(Number) as DifficultyLevel[];
type ListKey = 'meal' | 'occasion' | 'flavor';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.filterRow} role="group" aria-label={label}>
      <span className={styles.filterLabel}>{label}</span>
      <div className={styles.filterChips}>{children}</div>
    </div>
  );
}

const toggled = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter(chosen => chosen !== value) : [...list, value]);

// The «Filtros» of the recipe book: plain chips, until the book is redesigned (Sprint 12). The options come from the
// same lists as the recipe form, so a new one shows up here by itself.
export function RecipeFiltersPanel({ filters, order, onFilters, onOrder }: {
  filters: RecipeFilters;
  order: RecipeOrder;
  onFilters: (filters: RecipeFilters) => void;
  onOrder: (order: RecipeOrder) => void;
}) {
  const chip = (key: string | number, label: string, pressed: boolean, onClick: () => void, title?: string) => (
    <button key={key} type="button" className={`${ui.chip} ${styles.filterChip}`} aria-pressed={pressed} title={title} onClick={onClick}>{label}</button>
  );
  const list = (key: ListKey, options: FieldOption[]) => options.map(option =>
    chip(option.value, option.label, filters[key].includes(option.value), () => onFilters({ ...filters, [key]: toggled(filters[key], option.value) })));
  return (
    <div className={styles.filters}>
      <Row label="Ordenar">
        <div className={ui.segmented} role="radiogroup" aria-label="Ordenar">
          {ORDERS.map(option => (
            <button key={option.value} type="button" role="radio" className={ui.segment} aria-checked={order === option.value} onClick={() => onOrder(option.value)}>{option.label}</button>
          ))}
        </div>
      </Row>
      <Row label="Momento">{list('meal', RECIPE_MEAL_OPTIONS)}</Row>
      <Row label="Ocasión">{list('occasion', RECIPE_OCCASION_OPTIONS)}</Row>
      <Row label="Sabor">{list('flavor', RECIPE_FLAVOR_OPTIONS)}</Row>
      <Row label="Dieta">{chip('veg', 'Veg', filters.veg, () => onFilters({ ...filters, veg: !filters.veg }), 'Vegetarianas y veganas')}</Row>
      <Row label="Tiempo">
        {MINUTES.map(minutes => chip(minutes, `Hasta ${minutes} min`, filters.maxTime === minutes, () => onFilters({ ...filters, maxTime: filters.maxTime === minutes ? null : minutes })))}
      </Row>
      <Row label="Dificultad">
        {LEVELS.map(level => chip(level, DIFFICULTY_LABELS[level], filters.difficulty.includes(level), () => onFilters({ ...filters, difficulty: toggled(filters.difficulty, level) })))}
      </Row>
      {countFilters(filters) ? <button type="button" className={`${ui.ghost} ${ui.small} ${styles.clearFilters}`} onClick={() => onFilters(NO_FILTERS)}>Sacar los filtros</button> : null}
    </div>
  );
}
