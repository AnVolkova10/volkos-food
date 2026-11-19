// How a recipe reads against the current stock.
import type {
  AvailabilityAlternativeGroup,
  AvailabilityItem,
  AvailableRecipe,
  InventoryItem,
  Item,
  RecipeItem,
} from '@/types';
import { countWord, groupHeading, groupSettings } from '@/domain/groups';
import { isByState, splitRunningOut, stockStatus } from '@/domain/measures';
import { combineRepeatedRows } from '@/domain/recipeRows';
import { displayLabel } from '@/utils/foodPresentation';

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

  return combineRepeatedRows(recipeItems.filter((recipeItem) => recipeItem.recipeId === recipeId))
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

// What goes by state is not deducted: it says hay, queda poco or no hay.
export function isNoDeductRow(row: RecipeDetailRow) {
  return Boolean(row.item && isByState(row.item));
}

export function getRowState(
  row: RecipeDetailRow,
  availableRecipe: AvailableRecipe | undefined,
): RowState {
  if (!row.item) {
    return { label: 'Revisar dato', tone: 'error' };
  }

  if (hasAvailabilityItem(availableRecipe?.missingRequiredItems, row.item.id)
    || hasAvailabilityItem(availableRecipe?.missingOptionalItems, row.item.id)
    || hasAvailabilityItem(availableRecipe?.missingTools, row.item.id)
    || hasAlternativeOption(availableRecipe?.alternativeGroups, row.item.id)
    || hasAlternativeOption(
      availableRecipe?.missingAlternativeGroups,
      row.item.id,
    )
    || hasAlternativeOption(availableRecipe?.missingOptionalGroups, row.item.id)) {
    return { label: isByState(row.item) ? 'No hay' : 'Falta', tone: 'missing' };
  }

  if (hasAvailabilityItem(availableRecipe?.supplyWarnings, row.item.id)) {
    return { label: 'Aviso', tone: 'warning' };
  }

  // The stock in the store is fresher than the backend's list, which arrives a few seconds after each change.
  const status = row.item.kind === 'tool' ? 'ok' : stockStatus(row.item, row.inventoryItem);

  if (status === 'out') {
    return { label: isByState(row.item) ? 'No hay' : 'Se terminó', tone: 'missing' };
  }

  if (status === 'low') {
    return { label: 'Queda poco', tone: 'warning' };
  }

  return { label: 'Hay', tone: 'ok' };
}

// A group as the detail shows it: «Dos de estos» or «Opcional: uno de estos», and what it lacks now: «no hay
// ninguno», «falta uno», «faltan dos».
export function describeGroup(
  groupId: string,
  rows: RecipeDetailRow[],
  availableRecipe: AvailableRecipe | undefined,
) {
  const missing = availableRecipe?.missingAlternativeGroups.find((group) => group.groupId === groupId)
    ?? availableRecipe?.missingOptionalGroups.find((group) => group.groupId === groupId);
  const lack = !missing
    ? ''
    : missing.availableOptions.length === 0
      ? 'no hay ninguno'
      : `falta${missing.shortfall > 1 ? 'n' : ''} ${countWord(missing.shortfall)}`;
  return { heading: groupHeading(groupSettings(rows.map((row) => row.recipeItem))), lack };
}

export function formatRecipeItemQuantity(recipeItem: RecipeItem, item: Item | null) {
  const quantity = recipeItem.quantity ?? 1;
  const unit = item?.unit || '';

  return `${quantity} ${displayLabel(unit)}`.trim();
}

export function formatInventoryQuantity(row: RecipeDetailRow) {
  if (!row.inventoryItem) {
    return 'Sin stock activo';
  }

  const unit = row.item?.unit || '';

  return `${row.inventoryItem.quantity} ${displayLabel(unit)}`.trim();
}

// 'base' is an old value: it reads as required.
export function formatRequirement(requirement: RecipeItem['requirement']) {
  return requirement === 'optional' ? 'Opcional' : 'Requerido';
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
  pushNotice(notices, 'Opcional faltante', availableRecipe.missingOptionalItems);
  pushNotice(notices, 'Herramienta faltante', availableRecipe.missingTools);
  pushNotice(notices, 'Insumo para revisar', availableRecipe.supplyWarnings);
  const runningOut = splitRunningOut(availableRecipe.lowStockWarnings);
  pushNotice(notices, 'Se terminó', runningOut.gone);
  pushNotice(notices, 'Queda poco', runningOut.low);

  availableRecipe.missingAlternativeGroups.forEach((group) => {
    const options = group.shortfall === 1 ? 'una opción' : `${countWord(group.shortfall)} opciones`;
    notices.push(
      `Falta${group.shortfall > 1 ? 'n' : ''} ${options} de: ${formatAvailabilityItems(
        group.missingOptions,
      )}`,
    );
  });
  availableRecipe.missingOptionalGroups.forEach((group) => {
    notices.push(`Opcional faltante: ${group.missingOptions.map((item) => item.name).join(' o ')}`);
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
