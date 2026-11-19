// What can be cooked with the current stock (docs/MEDIDAS.md, E16). The app computes it, so it updates the moment
// the stock changes. A recipe counts what it needs and is missing: a food, something followed by state, a tool, or a
// «one of» group with no option. Fruit and vegetables are bought across the street, so on their own they only send
// you to the greengrocer's; one other missing thing is «falta poco», two or more and it is not available.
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
import { familyOf } from '../utils/foodArtwork.ts';
import { roundQuantity } from '../utils/quantity.ts';
import { stockStatus, trackOf } from './measures.ts';
import { combineRepeatedRows } from './recipeRows.ts';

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

// What the greengrocer's sells: what sits in the «Frutas y verduras» tray of the table.
export const isProduce = (item: Item) => item.kind !== 'tool' && familyOf(item) === 'produce';

// `factorOf` scales what each recipe takes: for N portions it is N over the portions the recipe makes.
export function buildAvailableRecipes({ items, inventory, recipes, recipeItems }: Kitchen, factorOf: (recipe: Recipe) => number = () => 1): AvailableRecipe[] {
  // The last row wins when an id repeats.
  const itemById = new Map(items.map(item => [item.id, item]));
  const stockByItemId = new Map(inventory.filter(row => row.active).map(row => [row.itemId, row]));
  const rowsByRecipeId = new Map<string, RecipeItem[]>();
  recipeItems.forEach(row => rowsByRecipeId.set(row.recipeId, [...(rowsByRecipeId.get(row.recipeId) ?? []), row]));

  return recipes.map(recipe => {
    if (!recipe.active) return unavailable(recipe, 'recipe_inactive', 'La receta está inactiva.');
    const rows = combineRepeatedRows(rowsByRecipeId.get(recipe.id) ?? []);
    if (rows.length === 0) return unavailable(recipe, 'recipe_without_items', 'La receta no tiene ingredientes.');

    const result = emptyResult(recipe, 'available');
    const groups = new Map<string, RecipeItem[]>();
    rows.forEach(row => {
      if (row.groupId) groups.set(row.groupId, [...(groups.get(row.groupId) ?? []), row]);
      else applyRow(row, itemById, stockByItemId, result, factorOf(recipe));
    });
    groups.forEach((options, groupId) => applyGroup(groupId, options, itemById, stockByItemId, result, factorOf(recipe)));
    result.availabilityState = resolveState(result);
    return result;
  });
}

function evaluate(row: RecipeItem, itemById: Map<string, Item>, stockByItemId: Map<string, InventoryItem>, factor: number): Evaluation {
  const item = itemById.get(row.itemId);
  if (!item || !item.active) {
    return { dataError: issue('itemId', 'broken_reference', `La receta usa un alimento que no existe o está archivado: ${row.itemId}.`, row) };
  }

  const track = trackOf(item);
  const stock = stockByItemId.get(item.id) ?? null;
  const status = stockStatus(item, stock);
  const carriesAmount = track !== 'state' && item.kind !== 'tool';
  const requiredQuantity = carriesAmount ? roundQuantity((row.quantity === null ? DEFAULT_QUANTITY : row.quantity) * factor) : null;
  // A recipe takes a food in its own unit: the row carries no other.
  const unit = carriesAmount ? item.unit : '';
  const availabilityItem: AvailabilityItem = {
    itemId: item.id,
    name: item.name,
    kind: item.kind,
    requiredQuantity,
    availableQuantity: stock ? stock.quantity : 0,
    unit,
    requirement: row.requirement,
    status,
    greengrocer: isProduce(item),
  };

  // Preparations are never bought, so they never run low; tools are there or not.
  const lowStockWarning = stock && item.kind !== 'prep' && item.kind !== 'tool' && status !== 'ok' ? availabilityItem : null;
  const isAvailable = item.kind === 'tool'
    ? Boolean(stock && stock.quantity >= 1)
    : track === 'state'
      ? status !== 'out'
      : Boolean(stock && roundQuantity(stock.quantity - (requiredQuantity ?? DEFAULT_QUANTITY)) >= 0);
  return { availabilityItem, lowStockWarning, isAvailable };
}

function applyRow(row: RecipeItem, itemById: Map<string, Item>, stockByItemId: Map<string, InventoryItem>, result: AvailableRecipe, factor: number) {
  const evaluation = evaluate(row, itemById, stockByItemId, factor);
  if (evaluation.dataError) {
    result.dataErrors.push(evaluation.dataError);
    return;
  }
  if (evaluation.lowStockWarning) result.lowStockWarnings.push(evaluation.lowStockWarning);
  const { availabilityItem, isAvailable } = evaluation;
  if (isAvailable) return;

  if (availabilityItem.kind === 'supply') result.supplyWarnings.push(availabilityItem);
  else if (row.requirement === 'optional') result.missingOptionalItems.push(availabilityItem);
  else if (availabilityItem.kind === 'tool') result.missingTools.push(availabilityItem);
  // 'base' is an old value: it reads as required.
  else result.missingRequiredItems.push(availabilityItem);
}

function applyGroup(groupId: string, rows: RecipeItem[], itemById: Map<string, Item>, stockByItemId: Map<string, InventoryItem>, result: AvailableRecipe, factor: number) {
  const group: AvailabilityAlternativeGroup = { groupId, groupRule: 'one_of', requirement: 'required', availableOptions: [], missingOptions: [], greengrocer: false };
  rows.forEach(row => {
    const evaluation = evaluate(row, itemById, stockByItemId, factor);
    if (evaluation.dataError) {
      result.dataErrors.push(evaluation.dataError);
      return;
    }
    if (evaluation.lowStockWarning) result.lowStockWarnings.push(evaluation.lowStockWarning);
    (evaluation.isAvailable ? group.availableOptions : group.missingOptions).push(evaluation.availabilityItem);
  });
  if (group.availableOptions.length > 0) {
    result.alternativeGroups.push(group);
    return;
  }
  group.greengrocer = group.missingOptions.some(option => option.greengrocer);
  result.missingAlternativeGroups.push(group);
}

function resolveState(result: AvailableRecipe): AvailabilityState {
  if (result.dataErrors.length > 0) return 'unavailable';
  const missing = [...result.missingRequiredItems, ...result.missingTools, ...result.missingAlternativeGroups];
  if (missing.length === 0) return result.missingOptionalItems.length > 0 ? 'missing_optional_only' : 'available';
  const elsewhere = missing.filter(entry => !entry.greengrocer).length;
  if (elsewhere === 0) return 'greengrocer';
  return elsewhere === 1 ? 'missing_few' : 'blocked';
}

function emptyResult(recipe: Recipe, availabilityState: AvailabilityState): AvailableRecipe {
  return {
    recipe,
    availabilityState,
    missingRequiredItems: [],
    missingOptionalItems: [],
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
