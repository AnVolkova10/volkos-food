import { useEffect, useMemo, useState } from 'react';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { COOKABLE_AVAILABILITY_STATES } from '@/consts';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { displayLabel } from '@/utils/foodPresentation';
import { useStore } from '@/store/useStore';
import styles from './SecondaryScreens.module.css';
import type {
  AvailabilityItem,
  CookRecipeConsumptionOverride,
  CookRecipeResponseData,
  InventoryItem,
  Item,
  Recipe,
  RecipeItem,
} from '@/types';

type CookRecipeScreenProps = {
  recipeId: string;
  onBack: () => void;
};

type CookReviewItem = {
  recipeItem: RecipeItem;
  item: Item;
  inventoryItem: InventoryItem | null;
  quantity: number;
  unit: string;
};

type CookReviewGroup = {
  groupId: string;
  options: CookReviewItem[];
};

type CookReviewModel = {
  recipe: Recipe | null;
  requiredItems: CookReviewItem[];
  optionalItems: CookReviewItem[];
  alternativeGroups: CookReviewGroup[];
  noDeductItems: CookReviewItem[];
  signature: string;
};

export function CookRecipeScreen({
  recipeId,
  onBack,
}: CookRecipeScreenProps) {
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
  const isSaving = useStore((state) => state.isSaving);
  const hasLoadedItems = useStore((state) => state.hasLoadedItems);
  const hasLoadedInventory = useStore((state) => state.hasLoadedInventory);
  const hasLoadedRecipeItems = useStore((state) => state.hasLoadedRecipeItems);
  const hasLoadedAvailableRecipes = useStore(
    (state) => state.hasLoadedAvailableRecipes,
  );
  const error = useStore((state) => state.error);
  const loadItems = useStore((state) => state.loadItems);
  const loadInventory = useStore((state) => state.loadInventory);
  const loadRecipeItems = useStore((state) => state.loadRecipeItems);
  const loadAvailableRecipes = useStore((state) => state.loadAvailableRecipes);
  const cookRecipe = useStore((state) => state.cookRecipe);

  const [quantityByItemId, setQuantityByItemId] = useState<
    Record<string, string>
  >({});
  const [optionalSelectionByItemId, setOptionalSelectionByItemId] = useState<
    Record<string, boolean>
  >({});
  const [alternativeSelectionByGroupId, setAlternativeSelectionByGroupId] =
    useState<Record<string, string>>({});
  const [initializedSignature, setInitializedSignature] = useState('');
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [cookResult, setCookResult] = useState<CookRecipeResponseData | null>(
    null,
  );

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

  useEffect(() => {
    setInitializedSignature('');
    setCookResult(null);
    setHasTriedSubmit(false);
  }, [recipeId]);

  const availableRecipe = availableRecipes.find(
    (candidate) => candidate.recipe.id === recipeId,
  );
  const isCookable = Boolean(
    availableRecipe
      && COOKABLE_AVAILABILITY_STATES.includes(
        availableRecipe.availabilityState,
      ),
  );
  const isLoading =
    isLoadingAvailableRecipes
    || isLoadingItems
    || isLoadingInventory
    || isLoadingRecipeItems;
  const reviewModel = useMemo(
    () => buildCookReviewModel(recipeId, availableRecipe?.recipe ?? null, {
      items,
      inventory,
      recipeItems,
    }),
    [availableRecipe?.recipe, inventory, items, recipeId, recipeItems],
  );

  useEffect(() => {
    if (
      !reviewModel.recipe
      || !hasLoadedInventory
      || !hasLoadedItems
      || !hasLoadedRecipeItems
      || initializedSignature === reviewModel.signature
    ) {
      return;
    }

    setQuantityByItemId(buildInitialQuantityState(reviewModel));
    setOptionalSelectionByItemId(buildInitialOptionalSelectionState(reviewModel));
    setAlternativeSelectionByGroupId(
      buildInitialAlternativeSelectionState(reviewModel),
    );
    setInitializedSignature(reviewModel.signature);
  }, [
    hasLoadedInventory,
    hasLoadedItems,
    hasLoadedRecipeItems,
    initializedSignature,
    reviewModel,
  ]);

  const validationErrors = validateCookReview({
    reviewModel,
    quantityByItemId,
    optionalSelectionByItemId,
    alternativeSelectionByGroupId,
    isCookable,
  });
  const visibleValidationErrors = hasTriedSubmit ? validationErrors : [];

  const submitCook = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHasTriedSubmit(true);
    setCookResult(null);

    if (validationErrors.length > 0 || cookResult) {
      return;
    }

    const result = await cookRecipe({
      recipeId,
      consumptionOverrides: buildConsumptionOverrides({
        reviewModel,
        quantityByItemId,
        optionalSelectionByItemId,
        alternativeSelectionByGroupId,
      }),
    });

    if (!result) {
      return;
    }

    setCookResult(result);
    setHasTriedSubmit(false);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  return (
    <main className={styles.screen}>
      <section className={styles.container}>
        <button
          className={styles.secondaryButton}
          type="button"
          onClick={onBack}
        >
          <Icon name="arrow-left" size={16} /> Volver a la receta
        </button>

        <header className={styles.header}>
          <div className={styles.mediaRow}>
            <FoodVisual className={styles.visual} value={reviewModel.recipe?.img} category="recipe" />
            <div className={styles.compactBody}>
              <p className={styles.eyebrow}>
                A cocinar
              </p>
              <h1 className={styles.title}>
                {reviewModel.recipe?.name ?? 'Cocinar receta'}
              </h1>
              <p className={styles.muted}>
                Revisá qué se va a descontar antes de confirmar.
              </p>
            </div>
          </div>
        </header>

        {isLoading ? (
          <div className={styles.notice}>
            Cargando revisión...
          </div>
        ) : null}

        {!isLoading && !reviewModel.recipe ? (
          <div className={styles.warningNotice}>
            No encontré la receta para cocinar.
          </div>
        ) : null}

        {!isLoading && reviewModel.recipe && !isCookable ? (
          <div className={styles.warningNotice}>
            Esta receta todavía no está lista para cocinar. Revisá los faltantes
            en el detalle.
          </div>
        ) : null}

        {error ? (
          <div className={styles.errorNotice}>
            <p className={styles.strong}>{error.message}</p>
          </div>
        ) : null}

        {cookResult ? (
          <CookResultNotice result={cookResult} />
        ) : null}

        {visibleValidationErrors.length > 0 ? (
          <div className={styles.warningNotice}>
            <p className={styles.strong}>Revisá antes de cocinar:</p>
            <ul className={styles.errorList}>
              {visibleValidationErrors.map((validationError) => (
                <li key={validationError}>{validationError}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {reviewModel.recipe && isCookable ? (
          <form className={styles.form} onSubmit={submitCook}>
            <CookReviewSection
              title="Se descuenta"
              items={reviewModel.requiredItems}
              quantityByItemId={quantityByItemId}
              setQuantity={setQuantityByItemId}
            />

            <OptionalReviewSection
              items={reviewModel.optionalItems}
              optionalSelectionByItemId={optionalSelectionByItemId}
              quantityByItemId={quantityByItemId}
              setOptionalSelection={setOptionalSelectionByItemId}
              setQuantity={setQuantityByItemId}
            />

            <AlternativeReviewSection
              groups={reviewModel.alternativeGroups}
              alternativeSelectionByGroupId={alternativeSelectionByGroupId}
              quantityByItemId={quantityByItemId}
              setAlternativeSelection={setAlternativeSelectionByGroupId}
              setQuantity={setQuantityByItemId}
            />

            <NoDeductSection items={reviewModel.noDeductItems} />

            <div className={styles.actions}>
              <button
                className={styles.button}
                type="submit"
                disabled={isSaving || Boolean(cookResult)}
              >
                {isSaving
                  ? 'Cocinando'
                  : cookResult
                    ? 'Cocinado'
                  : 'Confirmar y actualizar despensa'}
              </button>
              <button
                className={styles.secondaryButton}
                type="button"
                onClick={onBack}
                disabled={isSaving}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : null}
      </section>
    </main>
  );
}

type CookResultNoticeProps = {
  result: CookRecipeResponseData;
};

function CookResultNotice({ result }: CookResultNoticeProps) {
  return (
    <section className={styles.successNotice}>
      <h2 className={styles.subheading}>Inventario actualizado</h2>
      <p className={styles.text}>
        Se actualizaron {result.inventory.length} item
        {result.inventory.length === 1 ? '' : 's'}.
      </p>
      {result.lowStockWarnings.length > 0 ? (
        <p className={styles.warning}>
          Bajo stock: {formatAvailabilityItems(result.lowStockWarnings)}
        </p>
      ) : null}
    </section>
  );
}

type CookReviewSectionProps = {
  title: string;
  items: CookReviewItem[];
  quantityByItemId: Record<string, string>;
  setQuantity: Dispatch<SetStateAction<Record<string, string>>>;
};

function CookReviewSection({
  title,
  items,
  quantityByItemId,
  setQuantity,
}: CookReviewSectionProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>{title}</h2>
      <div className={styles.stack}>
        {items.map((item) => (
          <CookReviewCard
            item={item}
            key={item.item.id}
            quantity={quantityByItemId[item.item.id] ?? String(item.quantity)}
            onQuantityChange={(quantity) =>
              updateRecordValue(setQuantity, item.item.id, quantity)
            }
          />
        ))}
      </div>
    </section>
  );
}

type OptionalReviewSectionProps = {
  items: CookReviewItem[];
  optionalSelectionByItemId: Record<string, boolean>;
  quantityByItemId: Record<string, string>;
  setOptionalSelection: Dispatch<SetStateAction<Record<string, boolean>>>;
  setQuantity: Dispatch<SetStateAction<Record<string, string>>>;
};

function OptionalReviewSection({
  items,
  optionalSelectionByItemId,
  quantityByItemId,
  setOptionalSelection,
  setQuantity,
}: OptionalReviewSectionProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section className={styles.section}>
      <div className={styles.tightStack}>
        <h2 className={styles.heading}>Opcionales</h2>
        <p className={styles.muted}>
          Si están marcados, se descuentan. Si los desmarcás, no se usan.
        </p>
      </div>
      <div className={styles.stack}>
        {items.map((item) => {
          const isSelected = optionalSelectionByItemId[item.item.id] ?? false;

          return (
            <CookReviewCard
              item={item}
              key={item.item.id}
              quantity={quantityByItemId[item.item.id] ?? String(item.quantity)}
              selected={isSelected}
              toggleLabel="Usar opcional"
              onSelectedChange={(selected) =>
                updateRecordValue(setOptionalSelection, item.item.id, selected)
              }
              onQuantityChange={(quantity) =>
                updateRecordValue(setQuantity, item.item.id, quantity)
              }
            />
          );
        })}
      </div>
    </section>
  );
}

type AlternativeReviewSectionProps = {
  groups: CookReviewGroup[];
  alternativeSelectionByGroupId: Record<string, string>;
  quantityByItemId: Record<string, string>;
  setAlternativeSelection: Dispatch<SetStateAction<Record<string, string>>>;
  setQuantity: Dispatch<SetStateAction<Record<string, string>>>;
};

function AlternativeReviewSection({
  groups,
  alternativeSelectionByGroupId,
  quantityByItemId,
  setAlternativeSelection,
  setQuantity,
}: AlternativeReviewSectionProps) {
  if (groups.length === 0) {
    return null;
  }

  return (
    <section className={styles.section}>
      <div className={styles.tightStack}>
        <h2 className={styles.heading}>Alternativas</h2>
        <p className={styles.muted}>
          Elegí una opción por grupo antes de confirmar.
        </p>
      </div>
      <div className={styles.section}>
        {groups.map((group) => (
          <article
            className={styles.compactPanel}
            key={group.groupId}
          >
            <h3 className={styles.subheading}>{group.groupId}</h3>
            <div className={styles.stack}>
              {group.options.map((item) => {
                const selectedItemId =
                  alternativeSelectionByGroupId[group.groupId] ?? '';

                return (
                  <CookReviewCard
                    item={item}
                    key={item.item.id}
                    quantity={
                      quantityByItemId[item.item.id] ?? String(item.quantity)
                    }
                    selected={selectedItemId === item.item.id}
                    toggleLabel="Elegir"
                    onSelectedChange={() =>
                      updateRecordValue(
                        setAlternativeSelection,
                        group.groupId,
                        item.item.id,
                      )
                    }
                    onQuantityChange={(quantity) =>
                      updateRecordValue(setQuantity, item.item.id, quantity)
                    }
                  />
                );
              })}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

type NoDeductSectionProps = {
  items: CookReviewItem[];
};

function NoDeductSection({ items }: NoDeductSectionProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section className={styles.section}>
      <div className={styles.tightStack}>
        <h2 className={styles.heading}>No se descuenta</h2>
        <p className={styles.muted}>
          Queda como contexto de la receta, pero no modifica inventario.
        </p>
      </div>
      <div className={styles.stack}>
        {items.map((item) => (
          <article
            className={styles.compactPanel}
            key={item.item.id}
          >
            <div className={styles.spread}>
              <div className={styles.minWidth}>
                <h3 className={styles.subheading}>
                  {item.item.name}
                </h3>
                <p className={styles.smallMuted}>
                  {formatRecipeQuantity(item)}
                </p>
              </div>
              <p className={styles.neutral}>
                No descuenta
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

type CookReviewCardProps = {
  item: CookReviewItem;
  quantity: string;
  selected?: boolean;
  toggleLabel?: string;
  onSelectedChange?: (selected: boolean) => void;
  onQuantityChange: (quantity: string) => void;
};

function CookReviewCard({
  item,
  quantity,
  selected,
  toggleLabel,
  onSelectedChange,
  onQuantityChange,
}: CookReviewCardProps) {
  const hasToggle = typeof selected === 'boolean';
  const isDisabled = hasToggle && !selected;

  return (
    <article
      className={isDisabled ? styles.disabledPanel : styles.normalPanel}
    >
      <div className={styles.spread}>
        <div className={styles.minWidth}>
          <h3 className={styles.subheading}>{item.item.name}</h3>
          <p className={styles.smallMuted}>
            Disponible: {formatStock(item)}
          </p>
        </div>
        {hasToggle && onSelectedChange ? (
          <label className={styles.checkLabel}>
            <input
              className={styles.checkbox}
              type="checkbox"
              checked={selected}
              onChange={(event) => onSelectedChange(event.target.checked)}
            />
            {toggleLabel}
          </label>
        ) : null}
      </div>

      <label className={styles.tightStack}>
        <span className={styles.label}>
          Cantidad a descontar
        </span>
        <div className={styles.inputRow}>
          <input
            className={styles.input}
            inputMode="decimal"
            aria-label={`Cantidad de ${item.item.name} a descontar`}
            value={quantity}
            disabled={isDisabled}
            onChange={(event) => onQuantityChange(event.target.value)}
          />
          <span className={styles.unit}>
            {displayLabel(item.unit)}
          </span>
        </div>
      </label>
    </article>
  );
}

function buildCookReviewModel(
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

function groupReviewItemsByAlternative(items: CookReviewItem[]) {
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

function shouldDeductItem(reviewItem: CookReviewItem) {
  const item = reviewItem.item;

  return (
    (item.kind === 'ingredient' || item.kind === 'prep')
    && !item.base
    && reviewItem.recipeItem.requirement !== 'base'
  );
}

function buildInitialQuantityState(reviewModel: CookReviewModel) {
  const quantityByItemId: Record<string, string> = {};

  getAllEditableItems(reviewModel).forEach((item) => {
    quantityByItemId[item.item.id] = String(item.quantity);
  });

  return quantityByItemId;
}

function buildInitialOptionalSelectionState(reviewModel: CookReviewModel) {
  return reviewModel.optionalItems.reduce<Record<string, boolean>>(
    (selectionByItemId, item) => ({
      ...selectionByItemId,
      [item.item.id]: isItemAvailableForConsumption(item),
    }),
    {},
  );
}

function buildInitialAlternativeSelectionState(reviewModel: CookReviewModel) {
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

function validateCookReview(options: {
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

function validateSelectedItem(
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

function buildConsumptionOverrides(options: {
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

function buildSelectedOverride(
  item: CookReviewItem,
  quantityByItemId: Record<string, string>,
): CookRecipeConsumptionOverride {
  return {
    itemId: item.item.id,
    quantity: parseDecimal(quantityByItemId[item.item.id] ?? '') ?? item.quantity,
    unit: item.unit,
  };
}

function getAllEditableItems(reviewModel: CookReviewModel) {
  return [
    ...reviewModel.requiredItems,
    ...reviewModel.optionalItems,
    ...reviewModel.alternativeGroups.flatMap((group) => group.options),
  ];
}

function isItemAvailableForConsumption(item: CookReviewItem) {
  return Boolean(
    item.inventoryItem
      && item.unit === item.item.unit
      && item.inventoryItem.quantity >= item.quantity,
  );
}

function updateRecordValue<TValue>(
  setState: Dispatch<SetStateAction<Record<string, TValue>>>,
  key: string,
  value: TValue,
) {
  setState((currentValue) => ({
    ...currentValue,
    [key]: value,
  }));
}

function parseDecimal(value: string) {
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

function formatStock(item: CookReviewItem) {
  if (!item.inventoryItem) {
    return 'sin stock';
  }

  return `${item.inventoryItem.quantity} ${displayLabel(item.item.unit)}`;
}

function formatRecipeQuantity(item: CookReviewItem) {
  return `${item.quantity} ${displayLabel(item.unit)}`.trim();
}

function formatAvailabilityItems(items: AvailabilityItem[]) {
  return items.map((item) => item.name).join(', ');
}
