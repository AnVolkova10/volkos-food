// What a recipe leaves to keep, as the hummus to its jar (backend 25; Ángela, 25/11). The sheet keeps the amount in
// the food's own unit; the screen shows it as the food's card does: what is measured in grams in its containers, a
// quarter at a time (1 jar of hummus, 250 g), what is measured in portions one at a time, what is counted in its unit.
import type { Item, ProducedPayload, Recipe } from '@/types';
import { roundQuantity } from '../utils/quantity.ts';
import { cardView, isByState } from './measures.ts';

// The food a recipe leaves, while the kitchen can still add to it: active, and an ingredient or a preparation.
export function yieldFood(recipe: Pick<Recipe, 'yieldItemId'> | null | undefined, itemById: Map<string, Item>): Item | null {
  const item = recipe?.yieldItemId ? itemById.get(recipe.yieldItemId) : undefined;
  return item && item.active && (item.kind === 'ingredient' || item.kind === 'prep') ? item : null;
}

// How the amount moves on screen, a quarter of a jar or one portion at a time, and in what unit it reads.
export function yieldView(item: Item) {
  const view = cardView(item);
  return { ...view, scale: view.scale > 0 ? view.scale : 1 };
}

// From the sheet's amount to the screen's, and back.
export const yieldShown = (item: Item, stored: number) => roundQuantity(stored / yieldView(item).scale);
export const yieldStored = (item: Item, shown: number) => roundQuantity(shown * yieldView(item).scale);

// Where cooking starts: what the recipe yields, times the portions cooked. With no amount written, one container.
export function startingYield(item: Item, yieldQuantity: number | null, factor = 1): number {
  const shown = yieldQuantity === null ? 1 : yieldShown(item, yieldQuantity);
  return roundQuantity(shown * factor);
}

// What the cook request adds: nothing at 0; what goes by state, only «hay».
export function producedPayload(item: Item | null, shown: number | null): ProducedPayload[] {
  if (!item) return [];
  if (isByState(item)) return [{ itemId: item.id }];
  return shown !== null && shown > 0 ? [{ itemId: item.id, quantity: yieldStored(item, shown), unit: item.unit }] : [];
}
