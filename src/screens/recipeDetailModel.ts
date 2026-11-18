// How a recipe reads against the current stock.
import type {
  AvailabilityAlternativeGroup,
  AvailabilityItem,
  AvailableRecipe,
  InventoryItem,
  Item,
  RecipeItem,
} from '@/types';
import { displayLabel } from '@/utils/foodPresentation';
import { splitRunningOut, stockStatus } from '@/utils/stockStatus';

export type RowState = { label: string; tone: 'ok' | 'missing' | 'warning' | 'error' };

export type RecipeDetailRow = {
  recipeItem: RecipeItem;
  item: Item | null;
  inventoryItem: InventoryItem | null;
};

export function buildRecipeDetailRows(
  recipeId: string,
  recipeItems: RecipeItem[],
  items: Item[],
  inventory: InventoryItem[],
) {
  const itemById = new Map(items.map((item) => [item.id, item]));
  const inventoryByItemId = new Map(
    inventory
      .filter((inventoryItem) => inventoryItem.active)
      .map((inventoryItem) => [inventoryItem.itemId, inventoryItem]),
  );

  return recipeItems
    .filter((recipeItem) => recipeItem.recipeId === recipeId)
    .map((recipeItem) => ({
      recipeItem,
      item: itemById.get(recipeItem.itemId) ?? null,
      inventoryItem: inventoryByItemId.get(recipeItem.itemId) ?? null,
    }));
}

export function groupRowsByAlternative(rows: RecipeDetailRow[]) {
  const groupedRows = new Map<string, RecipeDetailRow[]>();

  rows.forEach((row) => {
    if (!row.recipeItem.groupId) {
      return;
    }

    const currentRows = groupedRows.get(row.recipeItem.groupId) ?? [];
    currentRows.push(row);
    groupedRows.set(row.recipeItem.groupId, currentRows);
  });

  return groupedRows;
}

export function isFoodRow(row: RecipeDetailRow) {
  return row.item?.kind === 'ingredient' || row.item?.kind === 'prep';
}

export function isNoDeductRow(row: RecipeDetailRow) {
  return Boolean(row.item?.base || row.recipeItem.requirement === 'base');
}

export function getRowState(
  row: RecipeDetailRow,
  availableRecipe: AvailableRecipe | undefined,
): RowState {
  if (!row.item) {
    return { label: 'Revisar dato', tone: 'error' };
  }

  if (hasAvailabilityItem(availableRecipe?.missingRequiredItems, row.item.id)
    || hasAvailabilityItem(availableRecipe?.missingBaseItems, row.item.id)
    || hasAvailabilityItem(availableRecipe?.missingOptionalItems, row.item.id)
    || hasAvailabilityItem(availableRecipe?.missingTools, row.item.id)
    || hasAlternativeOption(availableRecipe?.alternativeGroups, row.item.id)
    || hasAlternativeOption(
      availableRecipe?.missingAlternativeGroups,
      row.item.id,
    )) {
    return { label: 'Falta', tone: 'missing' };
  }

  if (hasAvailabilityItem(availableRecipe?.supplyWarnings, row.item.id)) {
    return { label: 'Aviso', tone: 'warning' };
  }

  // The stock in the store is fresher than the backend's list, which arrives a few seconds after each change.
  const status = row.item.kind === 'tool' ? 'ok' : stockStatus(row.item, row.inventoryItem?.quantity ?? 0);

  if (status === 'out') {
    return { label: 'Se terminó', tone: 'missing' };
  }

  if (status === 'low') {
    return { label: 'Queda poco', tone: 'warning' };
  }

  return { label: 'Hay', tone: 'ok' };
}

export function getAlternativeGroupLabel(
  groupId: string,
  availableRecipe: AvailableRecipe | undefined,
) {
  const availableGroup = availableRecipe?.alternativeGroups.find(
    (group) => group.groupId === groupId,
  );

  if (availableGroup) {
    return `Opciones disponibles: ${formatAvailabilityItems(
      availableGroup.availableOptions,
    )}`;
  }

  const missingGroup = availableRecipe?.missingAlternativeGroups.find(
    (group) => group.groupId === groupId,
  );

  if (missingGroup) {
    return 'Sin opciones disponibles';
  }

  return 'Elegí una opción de este grupo';
}

export function formatRecipeItemQuantity(recipeItem: RecipeItem, item: Item | null) {
  const quantity = recipeItem.quantity ?? 1;
  const unit = recipeItem.unit || item?.unit || '';

  return `${quantity} ${displayLabel(unit)}`.trim();
}

export function formatInventoryQuantity(row: RecipeDetailRow) {
  if (!row.inventoryItem) {
    return 'Sin stock activo';
  }

  const unit = row.item?.unit || '';

  return `${row.inventoryItem.quantity} ${displayLabel(unit)}`.trim();
}

export function formatRequirement(requirement: RecipeItem['requirement']) {
  if (requirement === 'required') {
    return 'Requerido';
  }

  if (requirement === 'optional') {
    return 'Opcional';
  }

  return 'Base';
}

export function formatList(values: string[] | string) {
  if (Array.isArray(values)) {
    return values.length > 0 ? values.map(displayLabel).join(', ') : '';
  }

  return values;
}

export function buildNotices(
  availableRecipe: AvailableRecipe | undefined,
  dataIssues: { message: string }[],
  brokenRows: RecipeDetailRow[],
) {
  const notices: string[] = [];

  if (!availableRecipe) {
    return notices;
  }

  pushNotice(
    notices,
    'Falta requerido',
    availableRecipe.missingRequiredItems,
  );
  pushNotice(notices, 'Falta básico', availableRecipe.missingBaseItems);
  pushNotice(notices, 'Opcional faltante', availableRecipe.missingOptionalItems);
  pushNotice(notices, 'Herramienta faltante', availableRecipe.missingTools);
  pushNotice(notices, 'Insumo para revisar', availableRecipe.supplyWarnings);
  const runningOut = splitRunningOut(availableRecipe.lowStockWarnings);
  pushNotice(notices, 'Se terminó', runningOut.gone);
  pushNotice(notices, 'Queda poco', runningOut.low);

  availableRecipe.missingAlternativeGroups.forEach((group) => {
    notices.push(
      `Falta una opción de ${group.groupId}: ${formatAvailabilityItems(
        group.missingOptions,
      )}`,
    );
  });

  availableRecipe.dataErrors.forEach((issue) => {
    notices.push(issue.message);
  });

  brokenRows.forEach((row) => {
    notices.push(`RecipeItems referencia un item inexistente: ${row.recipeItem.itemId}`);
  });

  dataIssues
    .filter((issue) => issue.message.includes(availableRecipe.recipe.id))
    .forEach((issue) => {
      notices.push(issue.message);
    });

  return Array.from(new Set(notices));
}

export function pushNotice(
  notices: string[],
  label: string,
  items: AvailabilityItem[],
) {
  if (items.length === 0) {
    return;
  }

  notices.push(`${label}: ${formatAvailabilityItems(items)}`);
}

export function formatAvailabilityItems(items: AvailabilityItem[]) {
  return items.map((item) => item.name).join(', ');
}

export function hasAvailabilityItem(
  items: AvailabilityItem[] | undefined,
  itemId: string,
) {
  return Boolean(items?.some((item) => item.itemId === itemId));
}

export function hasAlternativeOption(
  groups: AvailabilityAlternativeGroup[] | undefined,
  itemId: string,
) {
  return Boolean(
    groups?.some((group) =>
      group.missingOptions.some((item) => item.itemId === itemId),
    ),
  );
}
