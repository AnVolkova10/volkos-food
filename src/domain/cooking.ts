// What cooking a recipe takes from the stock: the rows the cook panel shows, the checks before confirming, the
// list it sends, what is left running out, and what goes by state, to mark after cooking. Amounts are in each
// food's own unit (grams for what is measured in grams), the same the sheet stores, so nothing is converted.
import type { AvailabilityItem, CookRecipeConsumptionOverride, InventoryItem, Item, Recipe, RecipeItem, RecipeItemGroupRule } from '@/types';
import { roundQuantity } from '../utils/quantity.ts';
import { countWord, groupHeading, groupSettings, takesMore } from './groups.ts';
import { isByState, isDeductible, stockStatus } from './measures.ts';
import { combineRepeatedRows } from './recipeRows.ts';

export type CookReviewItem = {
  recipeItem: RecipeItem;
  item: Item;
  inventoryItem: InventoryItem | null;
  quantity: number;
  unit: string;
};

// A group the panel asks about: its options that leave the stock, and how many of them to choose. A required group
// takes exactly its count when every option is deducted, and «uno o más» up to every option; when some go by state,
// choosing one of those deducts nothing, so fewer can be ticked. An optional group goes from none.
export type CookReviewGroup = { groupId: string; rule: RecipeItemGroupRule; optional: boolean; options: CookReviewItem[]; min: number; max: number };

export type CookReviewModel = {
  recipe: Recipe | null;
  requiredItems: CookReviewItem[];
  optionalItems: CookReviewItem[];
  alternativeGroups: CookReviewGroup[];
  noDeductItems: CookReviewItem[];
  signature: string;
};

// What the person chose in the panel: amounts as typed, optional rows kept, the options chosen in each group, and
// what else went in this time (buildCookExtra).
export type CookSelection = {
  reviewModel: CookReviewModel;
  quantityByItemId: Record<string, string>;
  optionalSelectionByItemId: Record<string, boolean>;
  alternativeSelectionByGroupId: Record<string, string[]>;
  extras?: CookReviewItem[];
};

type Kitchen = { items: Item[]; inventory: InventoryItem[]; recipeItems: RecipeItem[] };

// Only ingredients and preparations leave the stock, and never what is followed by state.
function isDeducted({ item }: CookReviewItem) {
  return isDeductible(item);
}

function canBeTaken(entry: CookReviewItem) {
  return Boolean(entry.inventoryItem && entry.inventoryItem.quantity >= entry.quantity);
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

const chosenOptions = (group: CookReviewGroup, selection: Record<string, string[]>) =>
  group.options.filter(entry => (selection[group.groupId] ?? []).includes(entry.item.id));

// `factor` scales every amount: cooking N portions of a recipe that makes M takes N / M of each.
export function buildCookReviewModel(recipeId: string, recipe: Recipe | null, data: Kitchen, factor = 1): CookReviewModel {
  const itemById = new Map(data.items.map(item => [item.id, item]));
  const stockByItemId = new Map(data.inventory.filter(row => row.active).map(row => [row.itemId, row]));
  // A food the recipe repeats is one row with the total: the panel keys amounts by food.
  const rows = combineRepeatedRows(data.recipeItems.filter(recipeItem => recipeItem.recipeId === recipeId))
    .flatMap((recipeItem): CookReviewItem[] => {
      const item = itemById.get(recipeItem.itemId);
      if (!item || !item.active) return [];
      return [{ recipeItem, item, inventoryItem: stockByItemId.get(item.id) ?? null, quantity: roundQuantity((recipeItem.quantity ?? 1) * factor), unit: item.unit }];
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
      .map(([groupId, entries]): CookReviewGroup => {
        const { rule, count, orMore, optional } = groupSettings(entries.map(entry => entry.recipeItem));
        const options = entries.filter(isDeducted);
        const max = orMore ? options.length : Math.min(count, options.length);
        const min = optional ? 0 : Math.min(max, Math.max(0, count - (entries.length - options.length)));
        return { groupId, rule, optional, options, min, max };
      })
      .filter(group => group.options.length > 0),
    noDeductItems: rows.filter(entry => !isDeducted(entry)),
    signature: [
      recipeId,
      ...rows.map(entry => [
        entry.item.id, entry.recipeItem.groupId, entry.recipeItem.groupRule, entry.recipeItem.requirement, entry.quantity, entry.unit, entry.inventoryItem?.quantity ?? '',
      ].join(':')),
    ].join('|'),
  };
}

// Something the recipe does not take but went in this time (Ángela, 19/11 and 25/11), with the amount it starts at:
// it is deducted with the rest, in the same request, and the recipe stays as it is. What goes by state is not
// deducted; after cooking, a tap says how it was left, as with the recipe's own.
export function buildCookExtra(item: Item, inventory: InventoryItem[], quantity: number | null): CookReviewItem {
  return {
    recipeItem: { recipeId: '', itemId: item.id, quantity, requirement: 'required', groupId: '', groupRule: '', notes: '' },
    item,
    inventoryItem: inventory.find(row => row.itemId === item.id && row.active) ?? null,
    quantity: quantity ?? 0,
    unit: item.unit,
  };
}

// «Elegí uno», «Elegí dos», «Elegí uno o más», «Elegí hasta dos», «Opcional: hasta dos de estos». A required group
// that can take fewer than its top is «uno o más», which never takes none, or has options that go by state.
export function cookGroupHeading(group: CookReviewGroup) {
  if (group.optional) return groupHeading({ count: group.max, optional: true });
  if (group.min === group.max) return `Elegí ${countWord(group.max)}`;
  return takesMore(group.rule) && group.min > 0 ? `Elegí ${countWord(group.min)} o más` : `Elegí hasta ${countWord(group.max)}`;
}

// Ticking an option: when the group already has as many as it takes, the first one chosen makes room.
export function toggleGroupOption(group: CookReviewGroup, chosen: string[], itemId: string, checked: boolean): string[] {
  if (!checked) return chosen.filter(id => id !== itemId);
  if (chosen.includes(itemId)) return chosen;
  return [...chosen, itemId].slice(-group.max);
}

export function buildInitialQuantityState(model: CookReviewModel): Record<string, string> {
  return Object.fromEntries(editableItems(model).map(entry => [entry.item.id, String(entry.quantity)]));
}

// An optional row starts chosen when there is enough of it.
export function buildInitialOptionalSelectionState(model: CookReviewModel): Record<string, boolean> {
  return Object.fromEntries(model.optionalItems.map(entry => [entry.item.id, canBeTaken(entry)]));
}

// A required group starts on the options that can be taken only when there is nothing to choose: just as many on
// hand as it has to take («uno de estos» with only one on hand). With more, or when an option that goes by state can
// stand in (the cream cheese instead of the butter on toast), the person chooses. An optional group starts with none.
export function buildInitialAlternativeSelectionState(model: CookReviewModel): Record<string, string[]> {
  return Object.fromEntries(model.alternativeGroups.map(group => {
    const available = group.options.filter(canBeTaken);
    return [group.groupId, !group.optional && group.min > 0 && available.length === group.min ? available.map(entry => entry.item.id) : []];
  }));
}

const optionCount = (count: number) => (count === 1 ? 'una opción' : `${countWord(count)} opciones`);
const orList = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} o ${names.at(-1)}` : names[0] ?? '');

function checkGroupChoice(group: CookReviewGroup, chosen: number, errors: string[]) {
  const names = orList(group.options.map(entry => entry.item.name));
  if (group.min === group.max && chosen !== group.max) errors.push(`Elegí ${optionCount(group.max)}: ${names}.`);
  else if (chosen < group.min) errors.push(`Elegí al menos ${optionCount(group.min)}: ${names}.`);
  else if (chosen > group.max) errors.push(`Elegí hasta ${optionCount(group.max)}: ${names}.`);
}

function checkTaken(entry: CookReviewItem, quantityByItemId: Record<string, string>, errors: string[]) {
  const quantity = parseTyped(quantityByItemId[entry.item.id] ?? '');
  if (quantity === null || quantity <= 0) errors.push(`${entry.item.name}: la cantidad debe ser mayor a 0.`);
  else if (!entry.inventoryItem) errors.push(`${entry.item.name}: no hay stock activo.`);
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
    const chosen = chosenOptions(group, options.alternativeSelectionByGroupId);
    chosen.forEach(entry => checkTaken(entry, quantities, errors));
    checkGroupChoice(group, chosen.length, errors);
  });
  (options.extras ?? []).filter(isDeducted).forEach(entry => checkTaken(entry, quantities, errors));
  return errors;
}

// Every row the panel shows, with the amount typed (or the recipe's), 0 for an optional row left out, and the
// options chosen in each group. consumptionsToSend drops the zeros.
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
    ...model.alternativeGroups.flatMap(group => chosenOptions(group, options.alternativeSelectionByGroupId).map(take)),
    ...(options.extras ?? []).filter(isDeducted).map(take),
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
// cooking, a tap says if it ran low or ran out. Nothing knows how much was used, so the person says it. What was added
// this time is offered whatever it said, since it was just used.
export function stateItemsToMark(model: CookReviewModel, extras: CookReviewItem[] = []): CookReviewItem[] {
  const seen = new Set<string>();
  const fromRecipe = model.noDeductItems.filter(entry => {
    if (!isByState(entry.item) || seen.has(entry.item.id)) return false;
    seen.add(entry.item.id);
    return stockStatus(entry.item, entry.inventoryItem) !== 'out';
  });
  return [...fromRecipe, ...extras.filter(entry => isByState(entry.item) && !seen.has(entry.item.id))];
}
