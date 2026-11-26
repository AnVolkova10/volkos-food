import type { InventoryItem, Item } from '@/types';
import { daysUntil } from './dates.ts';
import { familyOf } from './foodArtwork.ts';
import type { FoodFamily } from './foodArtwork.ts';
import { stockStatus } from '../domain/measures.ts';

// What the table shows: every active item of the catalogue, in the tray it belongs to.
export type Grouping = 'family' | 'storage';

export type TableEntry = {
  item: Item;
  row: InventoryItem | null;
  quantity: number;
  // Nothing left (or never counted): a silhouette, at the end of its tray, or in «Se terminó».
  out: boolean;
  low: boolean;
  dueInDays: number | null;
};

export type TableGroup = { id: string; label: string; entries: TableEntry[] };

export const OUT_GROUP = 'out';

export const FAMILY_ORDER: FoodFamily[] = ['produce', 'protein', 'dairy', 'pantry', 'seasoning', 'sauces', 'sweet', 'prep', 'tools', 'supply'];

export const FAMILY_LABELS: Record<FoodFamily, string> = {
  produce: 'Frutas y verduras',
  protein: 'Proteínas',
  dairy: 'Lácteos',
  pantry: 'Almacén',
  seasoning: 'Condimentos',
  sauces: 'Aderezos y aceites',
  sweet: 'Dulces e infusiones',
  prep: 'Preparaciones',
  tools: 'Utensilios',
  supply: 'Insumos',
};

export function buildEntries(items: Item[], inventory: InventoryItem[], now = new Date()): TableEntry[] {
  const rows = new Map(inventory.filter(row => row.active).map(row => [row.itemId, row]));
  return items.filter(item => item.active).map(item => {
    const row = rows.get(item.id) ?? null;
    const quantity = row && Number.isFinite(row.quantity) ? Math.max(0, row.quantity) : 0;
    const status = stockStatus(item, row);
    return {
      item, row, quantity,
      out: status === 'out',
      low: status === 'low',
      dueInDays: row && status !== 'out' ? daysUntil(row.dueDate, now) : null,
    };
  });
}

// What ran out goes at the end of its own tray, after what there is, so each place or type says what it lacks
// (Ángela, 26/11). With `outTray`, from Ajustes, it all goes together in «Se terminó», last, as before. A tray with
// everything gone is there either way: with `outTray` it is empty and goes.
export function buildTable(
  entries: TableEntry[],
  grouping: Grouping,
  storage: { order: string[]; label: (value: string) => string },
  { outTray = false }: { outTray?: boolean } = {},
): TableGroup[] {
  const groups = new Map<string, TableGroup>();
  const add = (id: string, label: string, entry: TableEntry) => {
    const group = groups.get(id) ?? { id, label, entries: [] };
    group.entries.push(entry);
    groups.set(id, group);
  };
  for (const entry of entries) {
    if (entry.out && outTray) add(OUT_GROUP, 'Se terminó', entry);
    else if (grouping === 'family') { const family = familyOf(entry.item); add(family, FAMILY_LABELS[family], entry); }
    else { const place = entry.item.storage.trim(); add(`storage:${place}`, place ? storage.label(place) : 'Sin lugar', entry); }
  }
  const rank = (id: string) => {
    if (id === OUT_GROUP) return Number.MAX_SAFE_INTEGER;
    const known = grouping === 'family' ? FAMILY_ORDER.indexOf(id as FoodFamily) : storage.order.indexOf(id.slice('storage:'.length));
    return known === -1 ? FAMILY_ORDER.length + storage.order.length : known;
  };
  return [...groups.values()]
    .sort((a, b) => rank(a.id) - rank(b.id) || a.label.localeCompare(b.label, 'es'))
    .map(group => ({
      ...group,
      entries: group.entries.sort((a, b) => Number(a.out) - Number(b.out) || a.item.cat.localeCompare(b.item.cat) || a.item.name.localeCompare(b.item.name, 'es')),
    }));
}
