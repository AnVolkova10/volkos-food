// How recipes are sorted by what the kitchen has today: «Para hoy», «A la verdulería», «Falta poco», «No disponible».
import { COOKABLE_AVAILABILITY_STATES, RECIPE_GROUP_BY_STATE } from '@/consts';
import type { RecipeGroup } from '@/consts';
import type { AvailabilityAlternativeGroup, AvailabilityItem, AvailableRecipe } from '@/types';
import { countWord } from '@/domain/groups';
import { splitRunningOut } from '@/domain/measures';

export function groupOf(entry: AvailableRecipe): RecipeGroup { return RECIPE_GROUP_BY_STATE[entry.availabilityState]; }
export function isReady(entry: AvailableRecipe) { return COOKABLE_AVAILABILITY_STATES.includes(entry.availabilityState); }
// Close to cookable: only a trip across the street, or one thing, away.
export function isAlmost(entry: AvailableRecipe) { return groupOf(entry) === 'greengrocer' || groupOf(entry) === 'almost'; }
export function normalize(value: string) { return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es').trim(); }
export function formatItems(items: AvailabilityItem[]) { return [...new Set(items.map((item) => item.name))].join(', '); }

// «una opción entre cebolla, cebolla morada», «dos opciones entre…»: as many as the group still lacks.
const describeGroup = (group: AvailabilityAlternativeGroup) =>
  `${group.shortfall === 1 ? 'una opción' : `${countWord(group.shortfall)} opciones`} entre ${formatItems(group.missingOptions)}`;

// What the card says is missing: what to buy across the street, apart from the rest.
export function getMissingText(entry: AvailableRecipe) {
  if (isReady(entry)) {
    const optional = [formatItems(entry.missingOptionalItems), ...entry.missingOptionalGroups.map((group) => group.missingOptions.map((item) => item.name).join(' o '))].filter(Boolean);
    return optional.length ? `Opcional: ${optional.join(', ')}` : '';
  }
  const items = [...entry.missingRequiredItems, ...entry.missingTools];
  const elsewhere = [formatItems(items.filter((item) => !item.greengrocer)), ...entry.missingAlternativeGroups.filter((group) => !group.greengrocer).map(describeGroup)].filter(Boolean);
  const greengrocer = [formatItems(items.filter((item) => item.greengrocer)), ...entry.missingAlternativeGroups.filter((group) => group.greengrocer).map(describeGroup)].filter(Boolean);
  const parts = [
    elsewhere.length ? `Te falta: ${elsewhere.join('; ')}` : '',
    greengrocer.length ? `De la verdulería: ${greengrocer.join('; ')}` : '',
  ].filter(Boolean);
  if (parts.length) return parts.join(' · ');
  return entry.dataErrors.length ? 'Revisá los datos de esta receta.' : '';
}

// «Se terminó» for what is gone, «Queda poco» for what is at or under its minimum or says so.
export function getStockNote(entry: AvailableRecipe) {
  // A supply short of what the recipe asks still has some: it reads as running low.
  const supplies = entry.supplyWarnings.map((item) => (item.status === 'ok' ? { ...item, status: 'low' as const } : item));
  const { gone, low } = splitRunningOut(filterAlreadyExplainedItems(entry, [...supplies, ...entry.lowStockWarnings]));
  return [gone.length ? `Se terminó: ${formatItems(gone)}` : '', low.length ? `Queda poco: ${formatItems(low)}` : ''].filter(Boolean).join(' · ');
}

export function filterAlreadyExplainedItems(entry: AvailableRecipe, items: AvailabilityItem[]) {
  const explainedIds = new Set([
    ...entry.missingRequiredItems, ...entry.missingOptionalItems, ...entry.missingTools,
    ...[...entry.missingAlternativeGroups, ...entry.missingOptionalGroups].flatMap((group) => group.missingOptions),
  ].map((item) => item.itemId));
  return items.filter((item) => !explainedIds.has(item.itemId));
}
