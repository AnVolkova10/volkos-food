// What cooking a recipe takes from the stock: the rows the cook panel shows, the checks before confirming, the
// list it sends, what is left running out, and what goes by state, to mark after cooking. Amounts are in each
// food's own unit (grams for what is measured in grams), the same the sheet stores, so nothing is converted.
import type { AvailabilityItem, CookRecipeConsumptionOverride, InventoryItem, Item, Recipe, RecipeItem } from '@/types';
import { roundQuantity } from '../utils/quantity.ts';
import { isByState, isDeductible, stockStatus } from './measures.ts';
import { combineRepeatedRows } from './recipeRows.ts';

export type CookReviewItem = {
  recipeItem: RecipeItem;
  item: Item;
  inventoryItem: InventoryItem | null;
  quantity: number;
  unit: string;
};

export type CookReviewGroup = { groupId: string; options: CookReviewItem[] };

export type CookReviewModel = {
  recipe: Recipe | null;
  requiredItems: CookReviewItem[];
  optionalItems: CookReviewItem[];
  alternativeGroups: CookReviewGroup[];
  noDeductItems: CookReviewItem[];
  signature: string;
};

// What the person chose in the panel: amounts as typed, optional rows kept, one option per group.
export type CookSelection = {
  reviewModel: CookReviewModel;
  quantityByItemId: Record<string, string>;
  optionalSelectionByItemId: Record<string, boolean>;
  alternativeSelectionByGroupId: Record<string, string>;
};

type Kitchen = { items: Item[]; inventory: InventoryItem[]; recipeItems: RecipeItem[] };

// Only ingredients and preparations leave the stock, and never what is followed by state.
function isDeducted({ item }: CookReviewItem) {
  return isDeductible(item);
}

function canBeTaken(entry: CookReviewItem) {
  return Boolean(entry.inventoryItem && entry.unit === entry.item.unit && entry.inventoryItem.quantity >= entry.quantity);
}

// Amounts typed in the panel: a decimal comma is fine; empty, negative or not a number is null.
function parseTyped(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed.replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

const editableItems = (model: CookReviewModel) => [
  ...model.requiredItems,
  ...model.optionalItems,
  ...model.alternativeGroups.flatMap(group => group.options),
];

const chosenOption = (group: CookReviewGroup, selection: Record<string, string>) =>
  group.options.find(entry => entry.item.id === (selection[group.groupId] ?? ''));

export function buildCookReviewModel(recipeId: string, recipe: Recipe | null, data: Kitchen): CookReviewModel {
  const itemById = new Map(data.items.map(item => [item.id, item]));
  const stockByItemId = new Map(data.inventory.filter(row => row.active).map(row => [row.itemId, row]));
  // A food the recipe repeats is one row with the total: the panel keys amounts by food.
  const rows = combineRepeatedRows(data.recipeItems.filter(recipeItem => recipeItem.recipeId === recipeId))
    .flatMap((recipeItem): CookReviewItem[] => {
      const item = itemById.get(recipeItem.itemId);
      if (!item || !item.active) return [];
      return [{ recipeItem, item, inventoryItem: stockByItemId.get(item.id) ?? null, quantity: recipeItem.quantity ?? 1, unit: recipeItem.unit || item.unit }];
    });
  const ungrouped = rows.filter(entry => !entry.recipeItem.groupId && isDeducted(entry));
  const groups = new Map<string, CookReviewItem[]>();
  for (const entry of rows) {
    const { groupId } = entry.recipeItem;
    if (groupId) groups.set(groupId, [...(groups.get(groupId) ?? []), entry]);
  }
  return {
    recipe,
    // 'base' is an old value: it reads as required.
    requiredItems: ungrouped.filter(entry => entry.recipeItem.requirement !== 'optional'),
    optionalItems: ungrouped.filter(entry => entry.recipeItem.requirement === 'optional'),
    // A group whose options all go by state asks for nothing: none of them leaves the stock.
    alternativeGroups: [...groups]
      .map(([groupId, options]) => ({ groupId, options: options.filter(isDeducted) }))
      .filter(group => group.options.length > 0),
    noDeductItems: rows.filter(entry => !isDeducted(entry)),
    signature: [
      recipeId,
      ...rows.map(entry => [entry.item.id, entry.recipeItem.groupId, entry.quantity, entry.unit, entry.inventoryItem?.quantity ?? ''].join(':')),
    ].join('|'),
  };
}

export function buildInitialQuantityState(model: CookReviewModel): Record<string, string> {
  return Object.fromEntries(editableItems(model).map(entry => [entry.item.id, String(entry.quantity)]));
}

// An optional row starts chosen when there is enough of it.
export function buildInitialOptionalSelectionState(model: CookReviewModel): Record<string, boolean> {
  return Object.fromEntries(model.optionalItems.map(entry => [entry.item.id, canBeTaken(entry)]));
}

// A group starts on its only option that can be taken; with two or more, the person chooses.
export function buildInitialAlternativeSelectionState(model: CookReviewModel): Record<string, string> {
  return Object.fromEntries(model.alternativeGroups.map(group => {
    const available = group.options.filter(canBeTaken);
    return [group.groupId, available.length === 1 ? available[0].item.id : ''];
  }));
}

function checkTaken(entry: CookReviewItem, quantityByItemId: Record<string, string>, errors: string[]) {
  const quantity = parseTyped(quantityByItemId[entry.item.id] ?? '');
  if (quantity === null || quantity <= 0) errors.push(`${entry.item.name}: la cantidad debe ser mayor a 0.`);
  else if (!entry.inventoryItem) errors.push(`${entry.item.name}: no hay stock activo.`);
  else if (entry.unit !== entry.item.unit) errors.push(`${entry.item.name}: la unidad no coincide con inventario.`);
  else if (quantity > entry.inventoryItem.quantity) errors.push(`${entry.item.name}: no hay cantidad suficiente.`);
}

export function validateCookReview(options: CookSelection & { isCookable: boolean }): string[] {
  const { reviewModel: model, quantityByItemId: quantities } = options;
  if (!model.recipe) return ['Falta la receta.'];
  if (!options.isCookable) return ['La receta no está lista para cocinar.'];
  const errors: string[] = [];
  model.requiredItems.forEach(entry => checkTaken(entry, quantities, errors));
  model.optionalItems.forEach(entry => {
    if (options.optionalSelectionByItemId[entry.item.id]) checkTaken(entry, quantities, errors);
  });
  model.alternativeGroups.forEach(group => {
    const chosen = chosenOption(group, options.alternativeSelectionByGroupId);
    if (chosen) checkTaken(chosen, quantities, errors);
    else errors.push(`Elegí una opción para ${group.groupId}.`);
  });
  return errors;
}

// Every row the panel shows, with the amount typed (or the recipe's), 0 for an optional row left out, and the
// chosen option of each group. consumptionsToSend drops the zeros.
export function buildConsumptionOverrides(options: CookSelection): CookRecipeConsumptionOverride[] {
  const { reviewModel: model, quantityByItemId: quantities } = options;
  const take = (entry: CookReviewItem) => ({
    itemId: entry.item.id,
    quantity: parseTyped(quantities[entry.item.id] ?? '') ?? entry.quantity,
    unit: entry.unit,
  });
  return [
    ...model.requiredItems.map(take),
    ...model.optionalItems.map(entry => (options.optionalSelectionByItemId[entry.item.id] ? take(entry) : { itemId: entry.item.id, quantity: 0, unit: entry.unit })),
    ...model.alternativeGroups.flatMap(group => {
      const chosen = chosenOption(group, options.alternativeSelectionByGroupId);
      return chosen ? [take(chosen)] : [];
    }),
  ];
}

// Only what is really deducted goes to the backend, rounded.
export function consumptionsToSend(overrides: CookRecipeConsumptionOverride[]) {
  return overrides
    .filter(override => Number.isFinite(override.quantity) && override.quantity > 0)
    .map(override => ({ itemId: override.itemId, quantity: roundQuantity(override.quantity), unit: override.unit }));
}

// Foods that ended at 0 or at their minimum after cooking.
export function runningOutAfterCooking(items: Item[], changedRows: InventoryItem[]): AvailabilityItem[] {
  const itemById = new Map(items.map(item => [item.id, item]));
  return changedRows.flatMap(row => {
    const item = itemById.get(row.itemId);
    const status = item ? stockStatus(item, row) : 'ok';
    if (!item || status === 'ok') return [];
    return [{
      itemId: item.id,
      name: item.name,
      kind: item.kind,
      requiredQuantity: null,
      availableQuantity: row.quantity,
      unit: item.unit,
      requirement: 'required' as const,
      status,
      greengrocer: false,
    }];
  });
}

// What the recipe uses that goes by state (the butter, the salt), once each and only while there is some: after
// cooking, a tap says if it ran low or ran out. Nothing knows how much was used, so the person says it.
export function stateItemsToMark(model: CookReviewModel): CookReviewItem[] {
  const seen = new Set<string>();
  return model.noDeductItems.filter(entry => {
    if (!isByState(entry.item) || seen.has(entry.item.id)) return false;
    seen.add(entry.item.id);
    return stockStatus(entry.item, entry.inventoryItem) !== 'out';
  });
}
