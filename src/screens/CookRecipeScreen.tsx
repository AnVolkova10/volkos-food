import { useEffect, useMemo, useState } from 'react';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { COOKABLE_AVAILABILITY_STATES } from '@/consts';
import { useStore } from '@/store/useStore';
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
    <main className="min-h-dvh bg-slate-50 px-4 py-5 text-slate-950 sm:px-6">
      <section className="mx-auto grid w-full max-w-3xl gap-5">
        <button
          className="w-fit cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
          type="button"
          onClick={onBack}
        >
          Volver
        </button>

        <header className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-14 shrink-0 place-items-center rounded-md bg-slate-100 text-3xl">
              {reviewModel.recipe?.img || '-'}
            </span>
            <div className="grid min-w-0 flex-1 gap-1">
              <p className="m-0 text-sm font-bold uppercase text-emerald-700">
                Volko&apos;s Food
              </p>
              <h1 className="m-0 text-3xl leading-none font-bold">
                {reviewModel.recipe?.name ?? 'Cocinar receta'}
              </h1>
              <p className="m-0 text-sm text-slate-600">
                Revisá qué se va a descontar antes de confirmar.
              </p>
            </div>
          </div>
        </header>

        {isLoading ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Cargando revisión...
          </div>
        ) : null}

        {!isLoading && !reviewModel.recipe ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            No encontré la receta para cocinar.
          </div>
        ) : null}

        {!isLoading && reviewModel.recipe && !isCookable ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Esta receta todavía no está lista para cocinar. Revisá los faltantes
            en el detalle.
          </div>
        ) : null}

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="m-0 font-semibold">{error.message}</p>
          </div>
        ) : null}

        {cookResult ? (
          <CookResultNotice result={cookResult} />
        ) : null}

        {visibleValidationErrors.length > 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="m-0 font-semibold">Revisá antes de cocinar:</p>
            <ul className="m-0 mt-2 grid gap-1 pl-5">
              {visibleValidationErrors.map((validationError) => (
                <li key={validationError}>{validationError}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {reviewModel.recipe && isCookable ? (
          <form className="grid gap-5" onSubmit={submitCook}>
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

            <div className="flex flex-wrap gap-2">
              <button
                className="cursor-pointer rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                type="submit"
                disabled={isSaving || Boolean(cookResult)}
              >
                {isSaving
                  ? 'Cocinando'
                  : cookResult
                    ? 'Cocinado'
                    : 'Confirmar y descontar'}
              </button>
              <button
                className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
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
    <section className="grid gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
      <h2 className="m-0 text-base font-semibold">Inventario actualizado</h2>
      <p className="m-0">
        Se actualizaron {result.inventory.length} item
        {result.inventory.length === 1 ? '' : 's'}.
      </p>
      {result.lowStockWarnings.length > 0 ? (
        <p className="m-0 text-amber-800">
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
    <section className="grid gap-3">
      <h2 className="m-0 text-lg font-semibold">{title}</h2>
      <div className="grid gap-2">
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
    <section className="grid gap-3">
      <div className="grid gap-1">
        <h2 className="m-0 text-lg font-semibold">Opcionales</h2>
        <p className="m-0 text-sm text-slate-500">
          Si están marcados, se descuentan. Si los desmarcás, no se usan.
        </p>
      </div>
      <div className="grid gap-2">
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
    <section className="grid gap-3">
      <div className="grid gap-1">
        <h2 className="m-0 text-lg font-semibold">Alternativas</h2>
        <p className="m-0 text-sm text-slate-500">
          Elegí una opción por grupo antes de confirmar.
        </p>
      </div>
      <div className="grid gap-3">
        {groups.map((group) => (
          <article
            className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3"
            key={group.groupId}
          >
            <h3 className="m-0 text-base font-semibold">{group.groupId}</h3>
            <div className="grid gap-2">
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
    <section className="grid gap-3">
      <div className="grid gap-1">
        <h2 className="m-0 text-lg font-semibold">No se descuenta</h2>
        <p className="m-0 text-sm text-slate-500">
          Queda como contexto de la receta, pero no modifica inventario.
        </p>
      </div>
      <div className="grid gap-2">
        {items.map((item) => (
          <article
            className="rounded-lg border border-slate-200 bg-white p-3"
            key={item.item.id}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="m-0 text-base font-semibold">
                  {item.item.name}
                </h3>
                <p className="m-0 text-xs text-slate-500">
                  {item.item.id} · {formatRecipeQuantity(item)}
                </p>
              </div>
              <p className="m-0 text-sm font-semibold text-slate-500">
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
      className={`grid gap-3 rounded-lg border p-3 ${
        isDisabled
          ? 'border-slate-200 bg-slate-100 text-slate-500'
          : 'border-slate-200 bg-white text-slate-950'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="m-0 text-base font-semibold">{item.item.name}</h3>
          <p className="m-0 text-xs text-slate-500">
            {item.item.id} · stock {formatStock(item)}
          </p>
        </div>
        {hasToggle && onSelectedChange ? (
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              className="size-4 cursor-pointer accent-slate-900"
              type="checkbox"
              checked={selected}
              onChange={(event) => onSelectedChange(event.target.checked)}
            />
            {toggleLabel}
          </label>
        ) : null}
      </div>

      <label className="grid gap-1">
        <span className="text-xs font-semibold uppercase text-slate-500">
          Cantidad a descontar
        </span>
        <div className="flex gap-2">
          <input
            className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
            inputMode="decimal"
            value={quantity}
            disabled={isDisabled}
            onChange={(event) => onQuantityChange(event.target.value)}
          />
          <span className="grid min-h-10 min-w-14 place-items-center rounded-md bg-slate-100 px-3 text-sm font-semibold text-slate-600">
            {item.unit}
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

  return `${item.inventoryItem.quantity} ${item.item.unit}`;
}

function formatRecipeQuantity(item: CookReviewItem) {
  return `${item.quantity} ${item.unit}`.trim();
}

function formatAvailabilityItems(items: AvailabilityItem[]) {
  return items.map((item) => item.name).join(', ');
}
