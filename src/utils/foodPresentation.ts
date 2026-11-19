import {
  ITEM_CATEGORY_OPTIONS_BY_KIND, ITEM_DIET_OPTIONS, ITEM_KIND_OPTIONS, ITEM_MARKET_OPTIONS, ITEM_STORAGE_OPTIONS,
  ITEM_UNIT_OPTIONS, RECIPE_MEAL_OPTIONS, RECIPE_OCCASION_OPTIONS,
} from '@/consts';
import { capitalize } from './text';

const labels = new Map([
  ...Object.values(ITEM_CATEGORY_OPTIONS_BY_KIND).flat(), ...ITEM_KIND_OPTIONS, ...ITEM_STORAGE_OPTIONS, ...ITEM_UNIT_OPTIONS,
  ...ITEM_DIET_OPTIONS, ...ITEM_MARKET_OPTIONS, ...RECIPE_MEAL_OPTIONS, ...RECIPE_OCCASION_OPTIONS,
].map(option => [option.value, option.label]));

// Sheet values are stored in English; the app speaks Spanish.
export function displayLabel(value: string) {
  return labels.get(value) ?? capitalize(value.replaceAll('_', ' '));
}

export const STORAGE_ORDER = ITEM_STORAGE_OPTIONS.map(option => option.value);
