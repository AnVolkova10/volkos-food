// How recipes are sorted by what the kitchen has today.
import { ALMOST_COOKABLE_AVAILABILITY_STATES, COOKABLE_AVAILABILITY_STATES } from '@/consts';
import type { AvailabilityItem, AvailableRecipe } from '@/types';
import { splitRunningOut } from '@/utils/stockStatus';

export function isReady(entry: AvailableRecipe) { return COOKABLE_AVAILABILITY_STATES.includes(entry.availabilityState); }
export function isAlmost(entry: AvailableRecipe) { return ALMOST_COOKABLE_AVAILABILITY_STATES.includes(entry.availabilityState); }
export function normalize(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim(); }
export function formatItems(items: AvailabilityItem[]) { return [...new Set(items.map((item) => item.name))].join(', '); }
export function getMissingText(entry: AvailableRecipe) {
  if (isReady(entry)) return entry.missingOptionalItems.length ? `Opcional: ${formatItems(entry.missingOptionalItems)}` : '';
  const missing = [...entry.missingRequiredItems, ...entry.missingBaseItems, ...entry.missingTools];
  const parts = missing.length ? [formatItems(missing)] : [];
  entry.missingAlternativeGroups.forEach((group) => { parts.push(`una opción entre ${formatItems(group.missingOptions)}`); });
  if (parts.length) return `Te falta: ${parts.join('; ')}`;
  return entry.dataErrors.length ? 'Revisá los datos de esta receta.' : '';
}
// «Se terminó» for what is at 0, «Queda poco» for what is at or under its minimum.
export function getStockNote(entry: AvailableRecipe) {
  const { gone, low } = splitRunningOut(filterAlreadyExplainedItems(entry, [...entry.supplyWarnings, ...entry.lowStockWarnings]));
  return [gone.length ? `Se terminó: ${formatItems(gone)}` : '', low.length ? `Queda poco: ${formatItems(low)}` : ''].filter(Boolean).join(' · ');
}
export function filterAlreadyExplainedItems(entry: AvailableRecipe, items: AvailabilityItem[]) {
  const explainedIds = new Set([...entry.missingRequiredItems, ...entry.missingOptionalItems, ...entry.missingBaseItems, ...entry.missingTools, ...entry.missingAlternativeGroups.flatMap((group) => group.missingOptions)].map((item) => item.itemId));
  return items.filter((item) => !explainedIds.has(item.itemId));
}
