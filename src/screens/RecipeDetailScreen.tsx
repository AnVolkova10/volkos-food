import { useEffect } from 'react';
import {
  AVAILABILITY_STATE_LABELS,
  COOKABLE_AVAILABILITY_STATES,
} from '@/consts';
import { useStore } from '@/store/useStore';
import type {
  AvailabilityAlternativeGroup,
  AvailabilityItem,
  AvailableRecipe,
  InventoryItem,
  Item,
  Recipe,
  RecipeItem,
} from '@/types';

type RecipeDetailScreenProps = {
  recipeId: string;
  onBack: () => void;
  onCookRecipe: (recipeId: string) => void;
};

type RecipeDetailRow = {
  recipeItem: RecipeItem;
  item: Item | null;
  inventoryItem: InventoryItem | null;
};

type RowState = {
  label: string;
  className: string;
};

export function RecipeDetailScreen({
  recipeId,
  onBack,
  onCookRecipe,
}: RecipeDetailScreenProps) {
  const items = useStore((state) => state.items);
  const inventory = useStore((state) => state.inventory);
  const recipeItems = useStore((state) => state.recipeItems);
  const availableRecipes = useStore((state) => state.availableRecipes);
  const isLoadingItems = useStore((state) => state.isLoadingItems);
  const isLoadingInventory = useStore((state) => state.isLoadingInventory);
  const isLoadingRecipeItems = useStore((state) => state.isLoadingRecipeItems);
  const isLoadingAvailableRecipes = useStore(
    (state) => state.isLoadingAvailableRecipes,
  );
  const hasLoadedItems = useStore((state) => state.hasLoadedItems);
  const hasLoadedInventory = useStore((state) => state.hasLoadedInventory);
  const hasLoadedRecipeItems = useStore((state) => state.hasLoadedRecipeItems);
  const hasLoadedAvailableRecipes = useStore(
    (state) => state.hasLoadedAvailableRecipes,
  );
  const dataIssues = useStore((state) => state.dataIssues);
  const loadItems = useStore((state) => state.loadItems);
  const loadInventory = useStore((state) => state.loadInventory);
  const loadRecipeItems = useStore((state) => state.loadRecipeItems);
  const loadAvailableRecipes = useStore((state) => state.loadAvailableRecipes);

  useEffect(() => {
    if (!hasLoadedAvailableRecipes) {
      void loadAvailableRecipes();
    }

    if (!hasLoadedItems) {
      void loadItems();
    }

    if (!hasLoadedInventory) {
      void loadInventory();
    }

    if (!hasLoadedRecipeItems) {
      void loadRecipeItems();
    }
  }, [
    hasLoadedAvailableRecipes,
    hasLoadedItems,
    hasLoadedInventory,
    hasLoadedRecipeItems,
    loadAvailableRecipes,
    loadItems,
    loadInventory,
    loadRecipeItems,
  ]);

  const availableRecipe = availableRecipes.find(
    (candidate) => candidate.recipe.id === recipeId,
  );
  const recipe = availableRecipe?.recipe ?? null;
  const isLoadingDetail =
    isLoadingAvailableRecipes
    || isLoadingItems
    || isLoadingInventory
    || isLoadingRecipeItems;

  const detailRows = buildRecipeDetailRows(
    recipeId,
    recipeItems,
    items,
    inventory,
  );
  const visibleRows = detailRows.filter((row) => row.item?.active ?? true);
  const groupedRows = groupRowsByAlternative(visibleRows);
  const ungroupedRows = visibleRows.filter((row) => !row.recipeItem.groupId);
  const requiredRows = ungroupedRows.filter(
    (row) => isFoodRow(row) && row.recipeItem.requirement === 'required'
      && !isNoDeductRow(row),
  );
  const optionalRows = ungroupedRows.filter(
    (row) => isFoodRow(row) && row.recipeItem.requirement === 'optional'
      && !isNoDeductRow(row),
  );
  const baseRows = ungroupedRows.filter(
    (row) => isFoodRow(row) && isNoDeductRow(row),
  );
  const toolRows = ungroupedRows.filter((row) => row.item?.kind === 'tool');
  const supplyRows = ungroupedRows.filter((row) => row.item?.kind === 'supply');
  const brokenRows = detailRows.filter((row) => !row.item);

  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-5 text-slate-950 sm:px-6">
      <section className="mx-auto grid w-full max-w-3xl gap-5">
        <button
          className="w-fit cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
          type="button"
          onClick={onBack}
        >
          Volver
        </button>

        {isLoadingDetail ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Cargando detalle...
          </div>
        ) : null}

        {!recipe && !isLoadingDetail ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            No encontré la receta seleccionada en la disponibilidad actual.
          </div>
        ) : null}

        {recipe ? (
          <>
            <RecipeHeader
              recipe={recipe}
              availableRecipe={availableRecipe}
              onCookRecipe={onCookRecipe}
            />

            <DetailNotices
              availableRecipe={availableRecipe}
              dataIssues={dataIssues}
              brokenRows={brokenRows}
            />

            <RecipeRowsSection
              title="Requeridos"
              rows={requiredRows}
              availableRecipe={availableRecipe}
            />

            <AlternativeGroupsSection
              groupedRows={groupedRows}
              availableRecipe={availableRecipe}
            />

            <RecipeRowsSection
              title="Opcionales"
              rows={optionalRows}
              availableRecipe={availableRecipe}
            />

            <RecipeRowsSection
              title="Básicos y no descontables"
              rows={baseRows}
              availableRecipe={availableRecipe}
            />

            <RecipeRowsSection
              title="Tools"
              rows={toolRows}
              availableRecipe={availableRecipe}
            />

            <RecipeRowsSection
              title="Supplies"
              rows={supplyRows}
              availableRecipe={availableRecipe}
            />

            <RecipeTextSection title="Instrucciones" text={recipe.instructions} />
            <RecipeTextSection title="Notas" text={recipe.notes} />
          </>
        ) : null}
      </section>
    </main>
  );
}

type RecipeHeaderProps = {
  recipe: Recipe;
  availableRecipe: AvailableRecipe | undefined;
  onCookRecipe: (recipeId: string) => void;
};

function RecipeHeader({
  recipe,
  availableRecipe,
  onCookRecipe,
}: RecipeHeaderProps) {
  const canCook = Boolean(
    availableRecipe
      && COOKABLE_AVAILABILITY_STATES.includes(
        availableRecipe.availabilityState,
      ),
  );

  return (
    <header className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-14 shrink-0 place-items-center rounded-md bg-slate-100 text-3xl">
          {recipe.img || '-'}
        </span>

        <div className="grid min-w-0 flex-1 gap-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="m-0 text-sm font-bold uppercase text-emerald-700">
                Volko&apos;s Food
              </p>
              <h1 className="m-0 text-3xl leading-none font-bold">
                {recipe.name}
              </h1>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {availableRecipe ? (
                <p className="m-0 text-sm font-semibold text-emerald-700">
                  {AVAILABILITY_STATE_LABELS[availableRecipe.availabilityState]}
                </p>
              ) : null}
              <button
                className="cursor-pointer rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                type="button"
                disabled={!canCook}
                onClick={() => onCookRecipe(recipe.id)}
              >
                Cocinar
              </button>
            </div>
          </div>

          {recipe.description ? (
            <p className="m-0 text-sm text-slate-700">{recipe.description}</p>
          ) : null}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <MetaItem label="Meal" value={formatList(recipe.meal)} />
        <MetaItem label="Occasion" value={recipe.occasion} />
        <MetaItem
          label="Tiempo"
          value={recipe.time ? `${recipe.time} min` : ''}
        />
        <MetaItem label="Dificultad" value={recipe.difficulty} />
        <MetaItem
          label="Porciones"
          value={recipe.servings ? String(recipe.servings) : ''}
        />
        <MetaItem label="ID" value={recipe.id} />
      </dl>
    </header>
  );
}

type MetaItemProps = {
  label: string;
  value: string;
};

function MetaItem({ label, value }: MetaItemProps) {
  return (
    <div className="grid gap-1">
      <dt className="text-xs font-semibold uppercase text-slate-500">{label}</dt>
      <dd className="m-0 min-w-0 text-slate-900">{value || '-'}</dd>
    </div>
  );
}

type DetailNoticesProps = {
  availableRecipe: AvailableRecipe | undefined;
  dataIssues: { message: string }[];
  brokenRows: RecipeDetailRow[];
};

function DetailNotices({
  availableRecipe,
  dataIssues,
  brokenRows,
}: DetailNoticesProps) {
  const notices = buildNotices(availableRecipe, dataIssues, brokenRows);

  if (notices.length === 0) {
    return null;
  }

  return (
    <section className="grid gap-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <h2 className="m-0 text-base font-semibold">Faltantes y avisos</h2>
      <ul className="m-0 grid gap-1 p-0">
        {notices.map((notice) => (
          <li className="list-none" key={notice}>
            {notice}
          </li>
        ))}
      </ul>
    </section>
  );
}

type RecipeRowsSectionProps = {
  title: string;
  rows: RecipeDetailRow[];
  availableRecipe: AvailableRecipe | undefined;
};

function RecipeRowsSection({
  title,
  rows,
  availableRecipe,
}: RecipeRowsSectionProps) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <section className="grid gap-3">
      <h2 className="m-0 text-lg font-semibold">{title}</h2>
      <div className="grid gap-2">
        {rows.map((row, index) => (
          <RecipeItemRow
            row={row}
            availableRecipe={availableRecipe}
            key={`${row.recipeItem.recipeId}:${row.recipeItem.itemId}:${row.recipeItem.groupId}:${index}`}
          />
        ))}
      </div>
    </section>
  );
}

type AlternativeGroupsSectionProps = {
  groupedRows: Map<string, RecipeDetailRow[]>;
  availableRecipe: AvailableRecipe | undefined;
};

function AlternativeGroupsSection({
  groupedRows,
  availableRecipe,
}: AlternativeGroupsSectionProps) {
  if (groupedRows.size === 0) {
    return null;
  }

  return (
    <section className="grid gap-3">
      <h2 className="m-0 text-lg font-semibold">Alternativas</h2>
      <div className="grid gap-3">
        {Array.from(groupedRows.entries()).map(([groupId, rows]) => (
          <div
            className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3"
            key={groupId}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="m-0 text-base font-semibold">{groupId}</h3>
              <p className="m-0 text-sm text-slate-500">
                {getAlternativeGroupLabel(groupId, availableRecipe)}
              </p>
            </div>
            <div className="grid gap-2">
              {rows.map((row, index) => (
                <RecipeItemRow
                  row={row}
                  availableRecipe={availableRecipe}
                  key={`${row.recipeItem.recipeId}:${row.recipeItem.itemId}:${row.recipeItem.groupId}:${index}`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

type RecipeItemRowProps = {
  row: RecipeDetailRow;
  availableRecipe: AvailableRecipe | undefined;
};

function RecipeItemRow({ row, availableRecipe }: RecipeItemRowProps) {
  const rowState = getRowState(row, availableRecipe);
  const itemName = row.item?.name ?? row.recipeItem.itemId;
  const itemKind = row.item?.kind ?? 'dato';
  const noDeduct = isNoDeductRow(row);

  return (
    <article className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="m-0 text-base font-semibold">{itemName}</h3>
          <p className="m-0 text-xs text-slate-500">
            {row.recipeItem.itemId} · {itemKind}
          </p>
        </div>
        <p className={`m-0 text-sm font-semibold ${rowState.className}`}>
          {rowState.label}
        </p>
      </div>

      <div className="grid gap-1 text-sm text-slate-700 sm:grid-cols-2">
        <p className="m-0">
          Receta: {formatRecipeItemQuantity(row.recipeItem, row.item)}
        </p>
        <p className="m-0">Stock: {formatInventoryQuantity(row)}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Tag>{formatRequirement(row.recipeItem.requirement)}</Tag>
        {noDeduct ? <Tag>No descuenta</Tag> : null}
        {row.recipeItem.groupId ? <Tag>one_of</Tag> : null}
        {row.recipeItem.notes ? <Tag>{row.recipeItem.notes}</Tag> : null}
      </div>
    </article>
  );
}

type RecipeTextSectionProps = {
  title: string;
  text: string;
};

function RecipeTextSection({ title, text }: RecipeTextSectionProps) {
  if (!text) {
    return null;
  }

  return (
    <section className="grid gap-2">
      <h2 className="m-0 text-lg font-semibold">{title}</h2>
      <div className="grid gap-2 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700">
        {text.split('\n').map((paragraph, index) => (
          <p className="m-0" key={`${paragraph}:${index}`}>
            {paragraph}
          </p>
        ))}
      </div>
    </section>
  );
}

type TagProps = {
  children: string;
};

function Tag({ children }: TagProps) {
  return (
    <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
      {children}
    </span>
  );
}

function buildRecipeDetailRows(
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

function groupRowsByAlternative(rows: RecipeDetailRow[]) {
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

function isFoodRow(row: RecipeDetailRow) {
  return row.item?.kind === 'ingredient' || row.item?.kind === 'prep';
}

function isNoDeductRow(row: RecipeDetailRow) {
  return Boolean(row.item?.base || row.recipeItem.requirement === 'base');
}

function getRowState(
  row: RecipeDetailRow,
  availableRecipe: AvailableRecipe | undefined,
): RowState {
  if (!row.item) {
    return {
      label: 'Revisar dato',
      className: 'text-red-700',
    };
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
    return {
      label: 'Falta',
      className: 'text-amber-700',
    };
  }

  if (hasAvailabilityItem(availableRecipe?.supplyWarnings, row.item.id)) {
    return {
      label: 'Aviso',
      className: 'text-amber-700',
    };
  }

  if (hasAvailabilityItem(availableRecipe?.lowStockWarnings, row.item.id)) {
    return {
      label: 'Bajo stock',
      className: 'text-amber-700',
    };
  }

  return {
    label: 'Disponible',
    className: 'text-emerald-700',
  };
}

function getAlternativeGroupLabel(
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

  return 'Grupo one_of';
}

function formatRecipeItemQuantity(recipeItem: RecipeItem, item: Item | null) {
  const quantity = recipeItem.quantity ?? 1;
  const unit = recipeItem.unit || item?.unit || '';

  return `${quantity} ${unit}`.trim();
}

function formatInventoryQuantity(row: RecipeDetailRow) {
  if (!row.inventoryItem) {
    return 'Sin stock activo';
  }

  const unit = row.item?.unit || '';

  return `${row.inventoryItem.quantity} ${unit}`.trim();
}

function formatRequirement(requirement: RecipeItem['requirement']) {
  if (requirement === 'required') {
    return 'Requerido';
  }

  if (requirement === 'optional') {
    return 'Opcional';
  }

  return 'Base';
}

function formatList(values: string[] | string) {
  if (Array.isArray(values)) {
    return values.length > 0 ? values.join(', ') : '';
  }

  return values;
}

function buildNotices(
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
  pushNotice(notices, 'Tool faltante', availableRecipe.missingTools);
  pushNotice(notices, 'Supply para revisar', availableRecipe.supplyWarnings);
  pushNotice(notices, 'Bajo stock', availableRecipe.lowStockWarnings);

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

function pushNotice(
  notices: string[],
  label: string,
  items: AvailabilityItem[],
) {
  if (items.length === 0) {
    return;
  }

  notices.push(`${label}: ${formatAvailabilityItems(items)}`);
}

function formatAvailabilityItems(items: AvailabilityItem[]) {
  return items.map((item) => item.name).join(', ');
}

function hasAvailabilityItem(
  items: AvailabilityItem[] | undefined,
  itemId: string,
) {
  return Boolean(items?.some((item) => item.itemId === itemId));
}

function hasAlternativeOption(
  groups: AvailabilityAlternativeGroup[] | undefined,
  itemId: string,
) {
  return Boolean(
    groups?.some((group) =>
      group.missingOptions.some((item) => item.itemId === itemId),
    ),
  );
}
