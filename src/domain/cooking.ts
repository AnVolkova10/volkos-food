// What a cooked recipe takes from the stock, and what it leaves running out.
import type { AvailabilityItem, CookRecipeConsumptionOverride, InventoryItem, Item } from '@/types';
import { roundQuantity } from '../utils/quantity.ts';
import { stockStatus } from '../utils/stockStatus.ts';

// The cook panel lists every row that can be deducted, with 0 for what was left out: only the rest is sent.
export function consumptionsToSend(overrides: CookRecipeConsumptionOverride[]) {
  return overrides
    .filter(override => Number.isFinite(override.quantity) && override.quantity > 0)
    .map(override => ({ itemId: override.itemId, quantity: roundQuantity(override.quantity), unit: override.unit }));
}

// Foods that ended at 0 or at their minimum after cooking. Base items are left out: their amount is not tracked
// by recipes.
export function runningOutAfterCooking(items: Item[], changedRows: InventoryItem[]): AvailabilityItem[] {
  const itemById = new Map(items.map(item => [item.id, item]));
  return changedRows.flatMap(row => {
    const item = itemById.get(row.itemId);
    if (!item || item.base || stockStatus(item, row.quantity) === 'ok') return [];
    return [{
      itemId: item.id,
      name: item.name,
      kind: item.kind,
      requiredQuantity: null,
      availableQuantity: row.quantity,
      unit: item.unit,
      requirement: 'required' as const,
      base: item.base,
    }];
  });
}
