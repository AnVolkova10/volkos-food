import { ITEM_CATEGORY_OPTIONS_BY_KIND, ITEM_DIET_OPTIONS, ITEM_KIND_OPTIONS, ITEM_STORAGE_OPTIONS, ITEM_TASTE_OPTIONS, ITEM_UNIT_OPTIONS, RECIPE_DIFFICULTY_OPTIONS, RECIPE_MEAL_OPTIONS, RECIPE_OCCASION_OPTIONS } from '@/consts';

const labels = new Map([...Object.values(ITEM_CATEGORY_OPTIONS_BY_KIND).flat(), ...ITEM_KIND_OPTIONS, ...ITEM_STORAGE_OPTIONS, ...ITEM_UNIT_OPTIONS, ...ITEM_DIET_OPTIONS, ...ITEM_TASTE_OPTIONS, ...RECIPE_DIFFICULTY_OPTIONS, ...RECIPE_MEAL_OPTIONS, ...RECIPE_OCCASION_OPTIONS].map(option => [option.value, option.label]));

export function displayLabel(value: string) {
  return labels.get(value) ?? value.replaceAll('_', ' ');
}

export function formatQuantity(quantity: number, unit: string) {
  return `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(quantity)} ${unit === 'unit' ? (quantity === 1 ? 'unidad' : 'unidades') : displayLabel(unit)}`;
}
