// What cooking a recipe takes from the stock, and the checks before confirming.
import type { Dispatch, SetStateAction } from 'react';
import type {
  AvailabilityItem,
  CookRecipeConsumptionOverride,
  InventoryItem,
  Item,
  Recipe,
  RecipeItem,
} from '@/types';
import { displayLabel } from '@/utils/foodPresentation';

export type CookReviewItem = {
  recipeItem: RecipeItem;
  item: Item;
  inventoryItem: InventoryItem | null;
  quantity: number;
  unit: string;
};

export type CookReviewGroup = {
  groupId: string;
  options: CookReviewItem[];
};

export type CookReviewModel = {
  recipe: Recipe | null;
  requiredItems: CookReviewItem[];
  optionalItems: CookReviewItem[];
  alternativeGroups: CookReviewGroup[];
  noDeductItems: CookReviewItem[];
  signature: string;
};

export function buildCookReviewModel(
  recipeId: string,
  recipe: Recipe | null,
  data: {
    items: Item[];
    inventory: InventoryItem[];
    recipeItems: RecipeItem[];
  },
): CookReviewModel {
  const itemById = new Map(data.items.map((item) => [item.id, item]));
  const inventoryByItemId = new Map(
    data.inventory
      .filter((inventoryItem) => inventoryItem.active)
      .map((inventoryItem) => [inventoryItem.itemId, inventoryItem]),
  );
  const reviewItems = data.recipeItems
    .filter((recipeItem) => recipeItem.recipeId === recipeId)
    .map((recipeItem) => {
      const item = itemById.get(recipeItem.itemId);

      if (!item || !item.active) {
        return null;
      }

      return {
        recipeItem,
        item,
        inventoryItem: inventoryByItemId.get(item.id) ?? null,
        quantity: recipeItem.quantity ?? 1,
        unit: recipeItem.unit || item.unit,
      };
    })
    .filter((reviewItem): reviewItem is CookReviewItem =>
      Boolean(reviewItem),
    );
  const groupedReviewItems = groupReviewItemsByAlternative(reviewItems);
  const ungroupedReviewItems = reviewItems.filter(
    (reviewItem) => !reviewItem.recipeItem.groupId,
  );
  const deductableUngroupedItems = ungroupedReviewItems.filter(shouldDeductItem);
  const noDeductItems = reviewItems.filter(
    (reviewItem) => !shouldDeductItem(reviewItem),
  );
  const alternativeGroups = Array.from(groupedReviewItems.entries())
    .map(([groupId, options]) => ({
      groupId,
      options: options.filter(shouldDeductItem),
    }))
    .filter((group) => group.options.length > 0);
  const signature = [
    recipeId,
    ...reviewItems.map((reviewItem) =>
      [
        reviewItem.item.id,
        reviewItem.recipeItem.groupId,
        reviewItem.quantity,
        reviewItem.unit,
        reviewItem.inventoryItem?.quantity ?? '',
      ].join(':'),
    ),
  ].join('|');

  return {
    recipe,
    requiredItems: deductableUngroupedItems.filter(
      (reviewItem) => reviewItem.recipeItem.requirement === 'required',
    ),
    optionalItems: deductableUngroupedItems.filter(
      (reviewItem) => reviewItem.recipeItem.requirement === 'optional',
    ),
    alternativeGroups,
    noDeductItems,
    signature,
  };
}

export function groupReviewItemsByAlternative(items: CookReviewItem[]) {
  const groupedItems = new Map<string, CookReviewItem[]>();

  items.forEach((item) => {
    if (!item.recipeItem.groupId) {
      return;
    }

    const currentItems = groupedItems.get(item.recipeItem.groupId) ?? [];
    currentItems.push(item);
    groupedItems.set(item.recipeItem.groupId, currentItems);
  });

  return groupedItems;
}

export function shouldDeductItem(reviewItem: CookReviewItem) {
  const item = reviewItem.item;

  return (
    (item.kind === 'ingredient' || item.kind === 'prep')
    && !item.base
    && reviewItem.recipeItem.requirement !== 'base'
  );
}

export function buildInitialQuantityState(reviewModel: CookReviewModel) {
  const quantityByItemId: Record<string, string> = {};

  getAllEditableItems(reviewModel).forEach((item) => {
    quantityByItemId[item.item.id] = String(item.quantity);
  });

  return quantityByItemId;
}

export function buildInitialOptionalSelectionState(reviewModel: CookReviewModel) {
  return reviewModel.optionalItems.reduce<Record<string, boolean>>(
    (selectionByItemId, item) => ({
      ...selectionByItemId,
      [item.item.id]: isItemAvailableForConsumption(item),
    }),
    {},
  );
}

export function buildInitialAlternativeSelectionState(reviewModel: CookReviewModel) {
  return reviewModel.alternativeGroups.reduce<Record<string, string>>(
    (selectionByGroupId, group) => {
      const availableOptions = group.options.filter(isItemAvailableForConsumption);

      return {
        ...selectionByGroupId,
        [group.groupId]:
          availableOptions.length === 1 ? availableOptions[0].item.id : '',
      };
    },
    {},
  );
}

export function validateCookReview(options: {
  reviewModel: CookReviewModel;
  quantityByItemId: Record<string, string>;
  optionalSelectionByItemId: Record<string, boolean>;
  alternativeSelectionByGroupId: Record<string, string>;
  isCookable: boolean;
}) {
  const errors: string[] = [];

  if (!options.reviewModel.recipe) {
    errors.push('Falta la receta.');
    return errors;
  }

  if (!options.isCookable) {
    errors.push('La receta no está lista para cocinar.');
    return errors;
  }

  options.reviewModel.requiredItems.forEach((item) => {
    validateSelectedItem(item, options.quantityByItemId, errors);
  });

  options.reviewModel.optionalItems.forEach((item) => {
    if (!options.optionalSelectionByItemId[item.item.id]) {
      return;
    }

    validateSelectedItem(item, options.quantityByItemId, errors);
  });

  options.reviewModel.alternativeGroups.forEach((group) => {
    const selectedItemId =
      options.alternativeSelectionByGroupId[group.groupId] ?? '';
    const selectedItem = group.options.find(
      (item) => item.item.id === selectedItemId,
    );

    if (!selectedItem) {
      errors.push(`Elegí una opción para ${group.groupId}.`);
      return;
    }

    validateSelectedItem(selectedItem, options.quantityByItemId, errors);
  });

  return errors;
}

export function validateSelectedItem(
  item: CookReviewItem,
  quantityByItemId: Record<string, string>,
  errors: string[],
) {
  const quantity = parseDecimal(quantityByItemId[item.item.id] ?? '');

  if (quantity === null || quantity <= 0) {
    errors.push(`${item.item.name}: la cantidad debe ser mayor a 0.`);
    return;
  }

  if (!item.inventoryItem) {
    errors.push(`${item.item.name}: no hay stock activo.`);
    return;
  }

  if (item.unit !== item.item.unit) {
    errors.push(`${item.item.name}: la unidad no coincide con inventario.`);
    return;
  }

  if (quantity > item.inventoryItem.quantity) {
    errors.push(`${item.item.name}: no hay cantidad suficiente.`);
  }
}

export function buildConsumptionOverrides(options: {
  reviewModel: CookReviewModel;
  quantityByItemId: Record<string, string>;
  optionalSelectionByItemId: Record<string, boolean>;
  alternativeSelectionByGroupId: Record<string, string>;
}): CookRecipeConsumptionOverride[] {
  const overrides: CookRecipeConsumptionOverride[] = [];

  options.reviewModel.requiredItems.forEach((item) => {
    overrides.push(buildSelectedOverride(item, options.quantityByItemId));
  });

  options.reviewModel.optionalItems.forEach((item) => {
    if (!options.optionalSelectionByItemId[item.item.id]) {
      overrides.push({
        itemId: item.item.id,
        quantity: 0,
        unit: item.unit,
      });
      return;
    }

    overrides.push(buildSelectedOverride(item, options.quantityByItemId));
  });

  options.reviewModel.alternativeGroups.forEach((group) => {
    const selectedItemId =
      options.alternativeSelectionByGroupId[group.groupId] ?? '';
    const selectedItem = group.options.find(
      (item) => item.item.id === selectedItemId,
    );

    if (!selectedItem) {
      return;
    }

    overrides.push(buildSelectedOverride(selectedItem, options.quantityByItemId));
  });

  return overrides;
}

export function buildSelectedOverride(
  item: CookReviewItem,
  quantityByItemId: Record<string, string>,
): CookRecipeConsumptionOverride {
  return {
    itemId: item.item.id,
    quantity: parseDecimal(quantityByItemId[item.item.id] ?? '') ?? item.quantity,
    unit: item.unit,
  };
}

export function getAllEditableItems(reviewModel: CookReviewModel) {
  return [
    ...reviewModel.requiredItems,
    ...reviewModel.optionalItems,
    ...reviewModel.alternativeGroups.flatMap((group) => group.options),
  ];
}

export function isItemAvailableForConsumption(item: CookReviewItem) {
  return Boolean(
    item.inventoryItem
      && item.unit === item.item.unit
      && item.inventoryItem.quantity >= item.quantity,
  );
}

export function updateRecordValue<TValue>(
  setState: Dispatch<SetStateAction<Record<string, TValue>>>,
  key: string,
  value: TValue,
) {
  setState((currentValue) => ({
    ...currentValue,
    [key]: value,
  }));
}

export function parseDecimal(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  const parsed = Number(trimmedValue.replace(',', '.'));

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
}

export function formatStock(item: CookReviewItem) {
  if (!item.inventoryItem) {
    return 'sin stock';
  }

  return `${item.inventoryItem.quantity} ${displayLabel(item.item.unit)}`;
}

export function formatRecipeQuantity(item: CookReviewItem) {
  return `${item.quantity} ${displayLabel(item.unit)}`.trim();
}

export function formatAvailabilityItems(items: AvailabilityItem[]) {
  return items.map((item) => item.name).join(', ');
}
