// What the finder of a recipe's ingredients shows: the foods, the utensils or the supplies; the foods divided by tray or
// by place, as on the mesa, one tray or place at a time or all with their titles (Ángela, 25/11). A search looks
// everywhere, the ones found by name first.
import type { Item } from '@/types';
import { familyOf } from '../utils/foodArtwork.ts';
import type { FoodFamily } from '../utils/foodArtwork.ts';
import { FAMILY_LABELS, FAMILY_ORDER } from '../utils/tableModel.ts';
import { foodSearchText, nameHas, normalizeText, searchNeedle } from '../utils/text.ts';

export type FinderKind = 'food' | 'tool' | 'supply';
export type FinderDivision = 'family' | 'storage';
export type FinderGroup = { id: string; label: string; items: Item[] };
export type FinderStorage = { order: string[]; label: (value: string) => string };
export type FinderState = { kind: FinderKind; search: string; division: FinderDivision; group: string | null };
// `titled`: every group shows, each under its title. `pills`: the trays or places to pick from, for the foods.
export type FinderView = { groups: FinderGroup[]; titled: boolean; pills: { id: string; label: string }[]; group: string | null };

export function finderKindOf(item: Pick<Item, 'kind'>): FinderKind {
  return item.kind === 'tool' ? 'tool' : item.kind === 'supply' ? 'supply' : 'food';
}

const byName = (a: Item, b: Item) => a.name.localeCompare(b.name, 'es');

// By name, id or category; the ones found by name first, and among them the ones whose name starts with it: Enter on
// «limon» takes the lemon, not the lemon and pepper seasoning.
export function searchFinder(items: Item[], search: string): Item[] {
  const needle = searchNeedle(search);
  const rank = (item: Item) => (normalizeText(item.name).startsWith(needle) ? 0 : nameHas(item, needle) ? 1 : 2);
  return items
    .filter(item => foodSearchText(item, item.cat).includes(needle))
    .sort((a, b) => rank(a) - rank(b) || byName(a, b));
}

// The trays or the places of the mesa, in its order. What ran out stays in its own tray: here there is no «Se terminó».
export function groupFinder(items: Item[], division: FinderDivision, storage: FinderStorage): FinderGroup[] {
  const groups = new Map<string, FinderGroup>();
  for (const item of items) {
    const family = familyOf(item);
    const place = item.storage.trim();
    const id = division === 'family' ? family : `storage:${place}`;
    const label = division === 'family' ? FAMILY_LABELS[family] : place ? storage.label(place) : 'Sin lugar';
    const group = groups.get(id) ?? { id, label, items: [] };
    group.items.push(item);
    groups.set(id, group);
  }
  const rank = (id: string) => {
    const known = division === 'family' ? FAMILY_ORDER.indexOf(id as FoodFamily) : storage.order.indexOf(id.slice('storage:'.length));
    return known === -1 ? Number.MAX_SAFE_INTEGER : known;
  };
  return [...groups.values()]
    .sort((a, b) => rank(a.id) - rank(b.id) || a.label.localeCompare(b.label, 'es'))
    .map(group => ({ ...group, items: [...group.items].sort(byName) }));
}

// Utensils and supplies are few: they go in one list, without trays. A search looks in all three, so «sartén» typed
// among the foods finds the pan instead of offering to create it.
export function finderView(items: Item[], state: FinderState, storage: FinderStorage): FinderView {
  const candidates = items.filter(item => finderKindOf(item) === state.kind);
  const groups = state.kind === 'food' ? groupFinder(candidates, state.division, storage) : [];
  const pills = groups.map(({ id, label }) => ({ id, label }));
  const searching = Boolean(state.search.trim());
  const chosen = !searching && groups.find(group => group.id === state.group);
  if (searching) return { groups: [{ id: 'found', label: '', items: searchFinder(items, state.search) }], titled: false, pills, group: null };
  if (state.kind !== 'food') return { groups: [{ id: state.kind, label: '', items: [...candidates].sort(byName) }], titled: false, pills, group: null };
  if (chosen) return { groups: [chosen], titled: false, pills, group: chosen.id };
  return { groups, titled: true, pills, group: null };
}
