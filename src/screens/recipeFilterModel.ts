// What the filter bar of the recipe book shows (Ángela, 25/11): one pill per filter, a drawing of the table for each
// option, and on each pill what is chosen. Pure, so it can be tested without a browser.
import { DIFFICULTY_LABELS, RECIPE_FLAVOR_OPTIONS, RECIPE_MEAL_OPTIONS, RECIPE_OCCASION_OPTIONS } from '../consts/index.ts';
import type { FieldOption } from '../types/index.ts';
import { drawnOr } from '../utils/foodArtwork.ts';
import type { Meal, RecipeFilters, RecipeOrder } from '../domain/recipeFinder.ts';

export type FilterKey = 'order' | 'meal' | 'occasion' | 'flavor' | 'veg' | 'time' | 'difficulty';
export type ListKey = 'meal' | 'occasion' | 'flavor';

export const FILTER_LABELS: Record<FilterKey, string> = {
  order: 'Ordenar',
  meal: 'Momento',
  occasion: 'Ocasión',
  flavor: 'Sabor',
  veg: 'Veg',
  time: 'Tiempo',
  difficulty: 'Dificultad',
};

export const LIST_OPTIONS: Record<ListKey, FieldOption[]> = {
  meal: RECIPE_MEAL_OPTIONS,
  occasion: RECIPE_OCCASION_OPTIONS,
  flavor: RECIPE_FLAVOR_OPTIONS,
};

// The drawing of each option, by the id of a food of the table. An option without one shows only its name.
export const OPTION_ART: Record<ListKey, Record<string, string>> = {
  meal: {
    breakfast: 'coffee',
    lunch: 'breaded_beef',
    dinner: 'pasta',
    aftersnack: 'tea',
    snack: 'red_apple',
    dessert: 'vanilla_pudding',
  },
  occasion: {
    everyday: 'egg',
    // Three drawings of their own come in Astra's next batch (Ángela, 26/11): a pizza, a tupper with food and a lunch
    // box. Until then, the table's.
    sharing: drawnOr('pizza', 'pizza_flour'),
    meal_prep: drawnOr('meal_prep_tupper', 'chickpea_hummus_prep'),
    craving: 'dulce_de_leche',
    to_go: drawnOr('lunchbox', 'aluminum_foil'),
    special: 'sweet_rose_wine',
  },
  flavor: {
    salty: 'salt',
    sweet: 'honey',
    sour: 'lemon',
    spicy: 'crushed_red_pepper',
    umami: 'soy_sauce',
    bitter: 'yerba_mate',
  },
};
export const VEG_ART = 'broccoli';

export const MINUTE_TOPS = [10, 30];
export const LEVELS = Object.keys(DIFFICULTY_LABELS).map(Number) as (keyof typeof DIFFICULTY_LABELS)[];

export const ORDER_OPTIONS: { value: RecipeOrder; label: string; short: string }[] = [
  { value: 'hour', label: 'Según la hora', short: 'Hora' },
  { value: 'quickest', label: 'Más rápidas', short: 'Rápidas' },
  { value: 'easiest', label: 'Más fáciles', short: 'Fáciles' },
];

const MEAL_FIRST: Record<Meal, string> = {
  breakfast: 'Primero lo del desayuno',
  lunch: 'Primero lo del almuerzo',
  aftersnack: 'Primero lo de la merienda',
  dinner: 'Primero lo de la cena',
};
export const orderHint = (order: RecipeOrder, meal: Meal) =>
  order === 'hour' ? MEAL_FIRST[meal] : order === 'quickest' ? 'Las de menos minutos arriba' : 'Las más simples arriba';

// «Cena», «Cena · Almuerzo», «Cena · Almuerzo +1».
function names(labels: string[]) {
  if (labels.length <= 2) return labels.join(' · ');
  return `${labels.slice(0, 2).join(' · ')} +${labels.length - 2}`;
}

// What a pill says: its name while nothing is chosen, and what is chosen once something is.
export function pillText(key: FilterKey, filters: RecipeFilters, orders: readonly RecipeOrder[]): string {
  switch (key) {
    case 'order': {
      if (orders.length === 0) return 'Como en la planilla';
      if (orders.length === 1) return ORDER_OPTIONS.find(option => option.value === orders[0])!.label;
      return names(ORDER_OPTIONS.filter(option => orders.includes(option.value)).map(option => option.short));
    }
    case 'meal':
    case 'occasion':
    case 'flavor':
      return filters[key].length ? names(LIST_OPTIONS[key].filter(option => filters[key].includes(option.value)).map(option => option.label)) : FILTER_LABELS[key];
    case 'veg':
      return FILTER_LABELS.veg;
    case 'time':
      return filters.maxTime === null ? FILTER_LABELS.time : `Hasta ${filters.maxTime} min`;
    case 'difficulty':
      return filters.difficulty.length
        ? names([...filters.difficulty].sort((a, b) => a - b).map(level => DIFFICULTY_LABELS[level as keyof typeof DIFFICULTY_LABELS]))
        : FILTER_LABELS.difficulty;
  }
}

// Whether a pill has something chosen, so it is painted. The order is not a filter: it never is.
export function pillActive(key: FilterKey, filters: RecipeFilters): boolean {
  switch (key) {
    case 'order': return false;
    case 'meal':
    case 'occasion':
    case 'flavor': return filters[key].length > 0;
    case 'veg': return filters.veg;
    case 'time': return filters.maxTime !== null;
    case 'difficulty': return filters.difficulty.length > 0;
  }
}

// The drawing a painted pill carries: the one of its first chosen option. Only what is chosen carries one (Ángela,
// 25/11): «Veg» too, only when it is on.
export function pillArt(key: FilterKey, filters: RecipeFilters): string | null {
  if (key === 'veg') return filters.veg ? VEG_ART : null;
  if (key !== 'meal' && key !== 'occasion' && key !== 'flavor') return null;
  const first = LIST_OPTIONS[key].find(option => filters[key].includes(option.value));
  return first ? OPTION_ART[key][first.value] ?? null : null;
}

// A filter emptied, as «Sacar» in its panel does.
export function cleared(key: FilterKey, filters: RecipeFilters): RecipeFilters {
  switch (key) {
    case 'meal':
    case 'occasion':
    case 'flavor': return { ...filters, [key]: [] };
    case 'veg': return { ...filters, veg: false };
    case 'time': return { ...filters, maxTime: null };
    case 'difficulty': return { ...filters, difficulty: [] };
    default: return filters;
  }
}

export const toggled = <T,>(list: readonly T[], value: T) => (list.includes(value) ? list.filter(chosen => chosen !== value) : [...list, value]);
