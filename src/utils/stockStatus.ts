// One rule for how much of something is left. Every screen asks here instead of comparing numbers itself.
import type { Item } from '@/types';
import { roundQuantity } from './quantity.ts';

export type StockStatus = 'out' | 'low' | 'ok';

// Gone wins over running low: something at 0 «se terminó», it never «queda poco».
// Preparations are not bought, so they are either there or gone.
export function stockStatus(item: Pick<Item, 'kind' | 'low'>, quantity: number): StockStatus {
  if (!Number.isFinite(quantity) || roundQuantity(quantity) <= 0) return 'out';
  if (item.kind !== 'prep' && quantity <= item.low) return 'low';
  return 'ok';
}

// The backend lists in one bag everything at or under its minimum, including what is already at 0.
export function splitRunningOut<T extends { availableQuantity: number }>(entries: T[]) {
  const gone = entries.filter(entry => roundQuantity(entry.availableQuantity) <= 0);
  const low = entries.filter(entry => roundQuantity(entry.availableQuantity) > 0);
  return { gone, low };
}
