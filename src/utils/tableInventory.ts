import type { InventoryItem, Item } from '@/types';

const countableUnits = new Set(['unit', 'unidad', 'unidades', 'u', 'units', 'bag', 'slice', 'flask', 'medium glass flask', 'plastic flask', 'big glass flask']);

// Bound bulk piles to avoid thousands of visual nodes; exact stock stays in the detail.
export function tableQuantity(quantity: number, unit: string) {
  if (!Number.isFinite(quantity) || quantity <= 0) return { copies: 0, fraction: 1, overflow: false };
  if (!countableUnits.has(unit.trim().toLowerCase())) return { copies: 1, fraction: 1, overflow: false };
  return { copies: Math.min(200, Math.ceil(quantity)), fraction: quantity % 1 || 1, overflow: quantity > 200 };
}

type TableEntry = ReturnType<typeof tableItems>[number];
type Pile = TableEntry & { x: number; y: number; radius: number; pitch: number; iconSize: number; copies: number; fraction: number; overflow: boolean };

// Deterministic circle packing: no rows, no random changes between renders.
export function layoutTable(entries: TableEntry[], width: number, height: number) {
  if (!entries.length || width <= 0 || height <= 0) return { piles: [], scale: 1, width: 0, height: 0 };
  const aspect = Math.sqrt(width / height);
  const piles: Pile[] = [];
  const ordered = entries.map(entry => {
    const count = tableQuantity(entry.quantity, entry.item.unit);
    const stackedSheets = entry.item.kind === 'supply' && entry.item.unit === 'slice';
    const pitch = stackedSheets ? 3 : 11;
    const iconSize = stackedSheets ? 22 : 40;
    return { ...entry, ...count, pitch, iconSize, radius: iconSize * Math.SQRT1_2 + Math.sqrt(Math.max(0, count.copies - 1)) * pitch };
  }).sort((a, b) => b.radius - a.radius || a.item.id.localeCompare(b.item.id));
  for (const entry of ordered) {
    let x = 0, y = 0;
    for (let step = 0; step < 16000; step++) {
      const angle = step * 2.399963;
      const distance = 5 * Math.sqrt(step);
      x = Math.cos(angle) * distance * aspect;
      y = Math.sin(angle) * distance / aspect;
      if (piles.every(pile => Math.hypot(pile.x - x, pile.y - y) >= pile.radius + entry.radius + 2)) break;
    }
    piles.push({ ...entry, x, y });
  }
  const left = Math.min(...piles.map(p => p.x - p.radius));
  const top = Math.min(...piles.map(p => p.y - p.radius));
  const packedWidth = Math.max(...piles.map(p => p.x + p.radius)) - left;
  const packedHeight = Math.max(...piles.map(p => p.y + p.radius)) - top;
  const scale = Math.min((width - 12) / packedWidth, (height - 12) / packedHeight, 1.12);
  return { piles: piles.map(p => ({ ...p, x: p.x - left, y: p.y - top })), scale, width: packedWidth, height: packedHeight };
}

export function pileOffset(index: number, seed: number, pitch = 11) {
  const angle = index * 2.399963 + seed;
  const distance = pitch * Math.sqrt(index);
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, rotation: (index * 37 + seed * 13) % 64 - 32 };
}

export function tableItems(items: Item[], inventory: InventoryItem[]) {
  const quantities = new Map(inventory.filter(row => row.active).map(row => [row.itemId, row.quantity]));
  return items.filter(item => item.active && (quantities.get(item.id) ?? 0) > 0)
    .map(item => ({ item, quantity: quantities.get(item.id)! }))
    .sort((a, b) => a.item.kind.localeCompare(b.item.kind) || a.item.cat.localeCompare(b.item.cat) || a.item.name.localeCompare(b.item.name, 'es'));
}
