import { useEffect } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { displayLabel } from '@/utils/foodPresentation';
import {
  AVAILABILITY_STATE_LABELS,
  COOKABLE_AVAILABILITY_STATES,
} from '@/consts';
import { useStore } from '@/store/useStore';
import styles from './SecondaryScreens.module.css';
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
    <main className={styles.screen}>
      <section className={styles.container}>
        <button
          className={styles.secondaryButton}
          type="button"
          onClick={onBack}
        >
          <Icon name="arrow-left" size={16} /> Volver al recetario
        </button>

        {isLoadingDetail ? (
          <div className={styles.notice}>
            Cargando detalle...
          </div>
        ) : null}

        {!recipe && !isLoadingDetail ? (
          <div className={styles.warningNotice}>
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
              title="Ingredientes"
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
              title="Básicos de cocina"
              rows={baseRows}
              availableRecipe={availableRecipe}
            />

            <RecipeRowsSection
              title="Herramientas"
              rows={toolRows}
              availableRecipe={availableRecipe}
            />

            <RecipeRowsSection
              title="Insumos"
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
    <header className={styles.header}>
      <div className={styles.mediaRow}>
        <FoodVisual className={styles.visual} value={recipe.img} category="recipe" />

        <div className={styles.body}>
          <div className={styles.spread}>
            <div className={styles.minWidth}>
              <p className={styles.eyebrow}>
                Del recetario a tu mesa
              </p>
              <h1 className={styles.title}>
                {recipe.name}
              </h1>
            </div>
            <div className={styles.rightActions}>
              {availableRecipe ? (
                <p className={canCook ? styles.ok : styles.warning}>
                  {AVAILABILITY_STATE_LABELS[availableRecipe.availabilityState]}
                </p>
              ) : null}
              <button
                className={styles.button}
                type="button"
                disabled={!canCook}
                onClick={() => onCookRecipe(recipe.id)}
              >
                Cocinar esta receta <Icon name="arrow-right" size={16} />
              </button>
            </div>
          </div>

          {recipe.description ? (
            <p className={styles.text}>{recipe.description}</p>
          ) : null}
        </div>
      </div>

      <dl className={styles.metaGrid}>
        <MetaItem label="Momento" value={formatList(recipe.meal)} />
        <MetaItem label="Ocasión" value={displayLabel(recipe.occasion)} />
        <MetaItem
          label="Tiempo"
          value={recipe.time ? `${recipe.time} min` : ''}
        />
        <MetaItem label="Dificultad" value={displayLabel(recipe.difficulty)} />
        <MetaItem
          label="Porciones"
          value={recipe.servings ? String(recipe.servings) : ''}
        />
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
    <div className={styles.tightStack}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.metaValue}>{value || '-'}</dd>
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
    <section className={styles.warningNotice}>
      <h2 className={styles.subheading}>Faltantes y avisos</h2>
      <ul className={styles.list}>
        {notices.map((notice) => (
          <li className={styles.listItem} key={notice}>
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
    <section className={styles.section}>
      <h2 className={styles.heading}>{title}</h2>
      <div className={styles.stack}>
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
    <section className={styles.section}>
      <h2 className={styles.heading}>Alternativas</h2>
      <div className={styles.section}>
        {Array.from(groupedRows.entries()).map(([groupId, rows]) => (
          <div
            className={styles.compactPanel}
            key={groupId}
          >
            <div className={styles.spreadCenter}>
              <h3 className={styles.subheading}>{groupId}</h3>
              <p className={styles.muted}>
                {getAlternativeGroupLabel(groupId, availableRecipe)}
              </p>
            </div>
            <div className={styles.stack}>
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
    <article className={styles.compactPanel}>
      <div className={styles.spread}>
        <div className={styles.minWidth}>
          <h3 className={styles.subheading}>{itemName}</h3>
          <p className={styles.smallMuted}>
            {displayLabel(itemKind)}
          </p>
        </div>
        <p className={rowState.className}>
          {rowState.label}
        </p>
      </div>

      <div className={styles.twoColumns}>
        <p className={styles.text}>
          Receta: {formatRecipeItemQuantity(row.recipeItem, row.item)}
        </p>
        <p className={styles.text}>Stock: {formatInventoryQuantity(row)}</p>
      </div>

      <div className={styles.actions}>
        <Tag>{formatRequirement(row.recipeItem.requirement)}</Tag>
        {noDeduct ? <Tag>No descuenta</Tag> : null}
        {row.recipeItem.groupId ? <Tag>Una opción del grupo</Tag> : null}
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
    <section className={styles.stack}>
      <h2 className={styles.heading}>{title}</h2>
      <div className={styles.notice}>
        {text.split('\n').map((paragraph, index) => (
          <p className={styles.text} key={`${paragraph}:${index}`}>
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
    <span className={styles.tag}>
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
      className: styles.error,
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
      className: styles.warning,
    };
  }

  if (hasAvailabilityItem(availableRecipe?.supplyWarnings, row.item.id)) {
    return {
      label: 'Aviso',
      className: styles.warning,
    };
  }

  if (hasAvailabilityItem(availableRecipe?.lowStockWarnings, row.item.id)) {
    return {
      label: 'Bajo stock',
      className: styles.warning,
    };
  }

  return {
    label: 'Disponible',
    className: styles.ok,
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

  return 'Elegí una opción de este grupo';
}

function formatRecipeItemQuantity(recipeItem: RecipeItem, item: Item | null) {
  const quantity = recipeItem.quantity ?? 1;
  const unit = recipeItem.unit || item?.unit || '';

  return `${quantity} ${displayLabel(unit)}`.trim();
}

function formatInventoryQuantity(row: RecipeDetailRow) {
  if (!row.inventoryItem) {
    return 'Sin stock activo';
  }

  const unit = row.item?.unit || '';

  return `${row.inventoryItem.quantity} ${displayLabel(unit)}`.trim();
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
    return values.length > 0 ? values.map(displayLabel).join(', ') : '';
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
  pushNotice(notices, 'Herramienta faltante', availableRecipe.missingTools);
  pushNotice(notices, 'Insumo para revisar', availableRecipe.supplyWarnings);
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
