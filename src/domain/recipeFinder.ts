// How the recipe book narrows and orders its recipes (Sprint 9, agreed with Ángela on 25/11). Inside one filter the
// options add up (lunch or dinner); across filters a recipe has to meet them all. The order always works inside the
// four groups of the book: «Para hoy», «A la verdulería», «Falta poco» and «No disponible».
import type { Diet, Recipe } from '@/types';

// The meals that own an hour of the day. The snack and the desserts have none.
export type Meal = 'breakfast' | 'lunch' | 'aftersnack' | 'dinner';

// Ángela's hours (25/11): breakfast until 12, lunch from 12 to 16, merienda from 16 to 20 and dinner from 20, which
// goes on past midnight until 5.
export function mealAt(hour: number): Meal {
  if (hour >= 5 && hour < 12) return 'breakfast';
  if (hour >= 12 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 20) return 'aftersnack';
  return 'dinner';
}

// «Según la hora»: first the recipes of the meal of the hour. «Más rápidas»: by minutes. «Más fáciles»: by level.
// They combine, always in this order (Ángela, 25/11): by the hour, and inside that the quickest, and at the same
// minutes the easiest.
export type RecipeOrder = 'hour' | 'quickest' | 'easiest';
export const ORDER_PRIORITY: RecipeOrder[] = ['hour', 'quickest', 'easiest'];

export type RecipeFilters = {
  meal: string[];
  occasion: string[];
  flavor: string[];
  // «Veg»: vegetarian or vegan (Ángela, 25/11).
  veg: boolean;
  // Minutes at most.
  maxTime: number | null;
  difficulty: number[];
};

export const NO_FILTERS: RecipeFilters = { meal: [], occasion: [], flavor: [], veg: false, maxTime: null, difficulty: [] };

export const countFilters = (filters: RecipeFilters) =>
  filters.meal.length + filters.occasion.length + filters.flavor.length + filters.difficulty.length
  + (filters.veg ? 1 : 0) + (filters.maxTime === null ? 0 : 1);

const anyOf = (chosen: readonly (string | number)[], values: readonly (string | number)[]) =>
  chosen.length === 0 || chosen.some(value => values.includes(value));

// A recipe without the data a filter asks about does not pass it: nothing is assumed. The diet comes from its foods
// (src/domain/diet.ts); null when one of them has none.
export function passesFilters(recipe: Recipe, diet: Diet | null, filters: RecipeFilters): boolean {
  return anyOf(filters.meal, recipe.meal)
    && anyOf(filters.occasion, recipe.occasion)
    && anyOf(filters.flavor, recipe.flavor)
    && (!filters.veg || diet === 'vegan' || diet === 'vegetarian')
    && (filters.maxTime === null || (recipe.time !== null && recipe.time <= filters.maxTime))
    && anyOf(filters.difficulty, recipe.difficulty === null ? [] : [recipe.difficulty]);
}

// What is not known goes last, and ties keep the order of the sheet. With no order on, the sheet's.
const UNKNOWN = Number.MAX_SAFE_INTEGER;
export function sortRecipes<T extends { recipe: Recipe }>(entries: readonly T[], orders: readonly RecipeOrder[], meal: Meal): T[] {
  const keyOf: Record<RecipeOrder, (entry: T) => number> = {
    hour: entry => (entry.recipe.meal.includes(meal) ? 0 : 1),
    quickest: entry => entry.recipe.time ?? UNKNOWN,
    easiest: entry => entry.recipe.difficulty ?? UNKNOWN,
  };
  const keys = ORDER_PRIORITY.filter(order => orders.includes(order)).map(order => keyOf[order]);
  return [...entries].sort((a, b) => {
    for (const key of keys) {
      const difference = key(a) - key(b);
      if (difference) return difference;
    }
    return 0;
  });
}
