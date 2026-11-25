// A recipe at random, so there is nothing to decide (Ángela, 25/11): one that is ready, for the meal of the hour. Three
// checks in Ajustes, all off to begin with, change it: the recipes that only need the greengrocer's, lunch or dinner
// whatever the hour, and only the quick ones. The filters of the recipe book do not count here.
import type { AvailableRecipe } from '@/types';
import { RECIPE_GROUP_BY_STATE } from '../consts/index.ts';
import type { Meal } from './recipeFinder.ts';

export type RandomSettings = {
  // Also the recipes of «A la verdulería».
  withGreengrocer: boolean;
  // Lunch or dinner, whatever the hour.
  lunchOrDinner: boolean;
  // Only what takes QUICK_MINUTES or less; a recipe without its minutes is left out.
  quick: boolean;
};

export const RANDOM_OFF: RandomSettings = { withGreengrocer: false, lunchOrDinner: false, quick: false };

// «Rápidas» (Ángela, 25/11).
export const QUICK_MINUTES = 20;

export const randomMeals = (meal: Meal, settings: RandomSettings): Meal[] => (settings.lunchOrDinner ? ['lunch', 'dinner'] : [meal]);

// What the button can choose from, in the order of the sheet.
export function randomCandidates(recipes: readonly AvailableRecipe[], meal: Meal, settings: RandomSettings): AvailableRecipe[] {
  const meals: string[] = randomMeals(meal, settings);
  return recipes.filter(entry => {
    const group = RECIPE_GROUP_BY_STATE[entry.availabilityState];
    return entry.recipe.active
      && (group === 'ready' || (settings.withGreengrocer && group === 'greengrocer'))
      && entry.recipe.meal.some(value => meals.includes(value))
      && (!settings.quick || (entry.recipe.time !== null && entry.recipe.time <= QUICK_MINUTES));
  });
}

// One of the candidates: never the one on screen while there is another, and not one already shown until every one
// has been, so pressing again always brings something new. `seen` is what this round has shown.
export function pickRecipe(candidates: readonly string[], seen: readonly string[], current: string | null, random: () => number): { id: string | null; seen: string[] } {
  const others = candidates.filter(id => id !== current);
  const pool = others.length ? others : [...candidates];
  if (!pool.length) return { id: null, seen: [] };
  const shown = seen.filter(id => candidates.includes(id));
  const fresh = pool.filter(id => !shown.includes(id));
  // Everything was shown: a new round.
  const from = fresh.length ? fresh : pool;
  const id = from[Math.min(from.length - 1, Math.floor(random() * from.length))];
  return { id, seen: fresh.length ? [...shown, id] : [id] };
}

const MEAL_WORDS: Record<Meal, string> = { breakfast: 'el desayuno', lunch: 'el almuerzo', aftersnack: 'la merienda', dinner: 'la cena' };

// «el desayuno», «el almuerzo o la cena».
export const mealWords = (meal: Meal, settings: RandomSettings) => randomMeals(meal, settings).map(value => MEAL_WORDS[value]).join(' o ');

// What the notices say was looked for: «para la cena», «en 20 minutos o menos para el desayuno».
export const lookedFor = (meal: Meal, settings: RandomSettings) =>
  `${settings.quick ? `en ${QUICK_MINUTES} minutos o menos ` : ''}para ${mealWords(meal, settings)}`;
