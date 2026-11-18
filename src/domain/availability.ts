// What can be cooked with the current stock. Same rules as apps-script/Availability.gs, kept in step by
// tests/availabilityParity.test.mjs: the app computes this itself, so it updates the moment the stock changes.
import type {
  AvailabilityAlternativeGroup,
  AvailabilityItem,
  AvailabilityState,
  AvailableRecipe,
  DataIssue,
  InventoryItem,
  Item,
  Recipe,
  RecipeItem,
} from '@/types';

export type Kitchen = {
  items: Item[];
  inventory: InventoryItem[];
  recipes: Recipe[];
  recipeItems: RecipeItem[];
};

type Evaluation =
  | { dataError: DataIssue; availabilityItem?: AvailabilityItem }
  | { dataError?: undefined; availabilityItem: AvailabilityItem; lowStockWarning: AvailabilityItem | null; isAvailable: boolean };

const RECIPE_ITEMS_TAB = 'RecipeItems';
// An ingredient row without an amount counts as one of its unit.
const DEFAULT_QUANTITY = 1;

export function buildAvailableRecipes({ items, inventory, recipes, recipeItems }: Kitchen): AvailableRecipe[] {
  // Like the backend: the last row wins when an id repeats.
  const itemById = new Map(items.map(item => [item.id, item]));
  const stockByItemId = new Map(inventory.filter(row => row.active).map(row => [row.itemId, row]));
  const rowsByRecipeId = new Map<string, RecipeItem[]>();
  recipeItems.forEach(row => rowsByRecipeId.set(row.recipeId, [...(rowsByRecipeId.get(row.recipeId) ?? []), row]));

  return recipes.map(recipe => {
    if (!recipe.active) return unavailable(recipe, 'recipe_inactive', 'La receta está inactiva.');
    const rows = rowsByRecipeId.get(recipe.id) ?? [];
    if (rows.length === 0) return unavailable(recipe, 'recipe_without_items', 'La receta no tiene RecipeItems.');

    const result = emptyResult(recipe, 'available');
    const groups = new Map<string, RecipeItem[]>();
    rows.forEach(row => {
      if (row.groupId) groups.set(row.groupId, [...(groups.get(row.groupId) ?? []), row]);
      else applyRow(row, itemById, stockByItemId, result);
    });
    groups.forEach((options, groupId) => applyGroup(groupId, options, itemById, stockByItemId, result));
    result.availabilityState = resolveState(result);
    return result;
  });
}

function evaluate(row: RecipeItem, itemById: Map<string, Item>, stockByItemId: Map<string, InventoryItem>): Evaluation {
  const item = itemById.get(row.itemId);
  if (!item || !item.active) {
    return { dataError: issue('itemId', 'broken_reference', `La receta referencia un item inexistente o inactivo: ${row.itemId}.`, row) };
  }

  const stock = stockByItemId.get(item.id);
  const requiredQuantity = row.quantity === null ? DEFAULT_QUANTITY : row.quantity;
  const availableQuantity = stock ? stock.quantity : 0;
  const unit = row.unit || item.unit;
  const availabilityItem: AvailabilityItem = {
    itemId: item.id,
    name: item.name,
    kind: item.kind,
    requiredQuantity,
    availableQuantity,
    unit,
    requirement: row.requirement,
    base: item.base,
  };

  if ((item.kind === 'ingredient' || item.kind === 'prep') && unit !== item.unit && stock) {
    return { availabilityItem, dataError: issue('unit', 'unit_mismatch', `La unidad de receta no coincide con la unidad del item para ${item.name}.`, row) };
  }

  // Preparations are never bought, so they never run low.
  const lowStockWarning = stock && item.kind !== 'prep' && typeof item.low === 'number' && stock.quantity <= item.low ? availabilityItem : null;
  const needed = item.kind === 'tool' ? 1 : requiredQuantity;
  return { availabilityItem, lowStockWarning, isAvailable: Boolean(stock && availableQuantity >= needed) };
}

function applyRow(row: RecipeItem, itemById: Map<string, Item>, stockByItemId: Map<string, InventoryItem>, result: AvailableRecipe) {
  const evaluation = evaluate(row, itemById, stockByItemId);
  if (evaluation.dataError) {
    result.dataErrors.push(evaluation.dataError);
    return;
  }
  if (evaluation.lowStockWarning) result.lowStockWarnings.push(evaluation.lowStockWarning);
  const { availabilityItem, isAvailable } = evaluation;
  if (isAvailable) return;

  if (availabilityItem.kind === 'supply') result.supplyWarnings.push(availabilityItem);
  else if (availabilityItem.kind === 'tool') (row.requirement === 'required' ? result.missingTools : result.missingOptionalItems).push(availabilityItem);
  else if (row.requirement === 'optional') result.missingOptionalItems.push(availabilityItem);
  else if (row.requirement === 'base') result.missingBaseItems.push(availabilityItem);
  else result.missingRequiredItems.push(availabilityItem);
}

function applyGroup(groupId: string, rows: RecipeItem[], itemById: Map<string, Item>, stockByItemId: Map<string, InventoryItem>, result: AvailableRecipe) {
  const group: AvailabilityAlternativeGroup = { groupId, groupRule: 'one_of', requirement: 'required', availableOptions: [], missingOptions: [] };
  rows.forEach(row => {
    const evaluation = evaluate(row, itemById, stockByItemId);
    if (evaluation.dataError) {
      result.dataErrors.push(evaluation.dataError);
      return;
    }
    if (evaluation.lowStockWarning) result.lowStockWarnings.push(evaluation.lowStockWarning);
    (evaluation.isAvailable ? group.availableOptions : group.missingOptions).push(evaluation.availabilityItem);
  });
  (group.availableOptions.length > 0 ? result.alternativeGroups : result.missingAlternativeGroups).push(group);
}

function resolveState(result: AvailableRecipe): AvailabilityState {
  if (result.dataErrors.length > 0) return 'unavailable';
  if (result.missingTools.length > 0) return 'blocked';

  const required = result.missingRequiredItems.length;
  const base = result.missingBaseItems.length;
  const groups = result.missingAlternativeGroups.length;
  if (required + base + groups === 0) return result.missingOptionalItems.length > 0 ? 'missing_optional_only' : 'available';
  if (required === 1 && base === 0 && groups === 0) return 'missing_few';
  if (required === 0 && base === 1 && groups === 0) return 'missing_base_only';
  if (required === 0 && base === 0 && groups === 1) return 'missing_few';
  return 'blocked';
}

function emptyResult(recipe: Recipe, availabilityState: AvailabilityState): AvailableRecipe {
  return {
    recipe,
    availabilityState,
    missingRequiredItems: [],
    missingOptionalItems: [],
    missingBaseItems: [],
    missingTools: [],
    supplyWarnings: [],
    lowStockWarnings: [],
    alternativeGroups: [],
    missingAlternativeGroups: [],
    dataErrors: [],
  };
}

function unavailable(recipe: Recipe, code: string, message: string): AvailableRecipe {
  const result = emptyResult(recipe, 'unavailable');
  result.dataErrors.push({ severity: 'error', code, message });
  return result;
}

function issue(field: string, code: string, message: string, row: RecipeItem): DataIssue {
  return { severity: 'error', code, message, tab: RECIPE_ITEMS_TAB, id: `${row.recipeId}:${row.itemId}`, field };
}
