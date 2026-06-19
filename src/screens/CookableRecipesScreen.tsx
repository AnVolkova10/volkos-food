import { useEffect } from 'react';
import {
  ALMOST_COOKABLE_AVAILABILITY_STATES,
  AVAILABILITY_STATE_LABELS,
  COOKABLE_AVAILABILITY_STATES,
} from '@/consts';
import { useStore } from '@/store/useStore';
import type { AvailabilityItem, AvailableRecipe } from '@/types';

type CookableRecipesScreenProps = {
  onOpenRecipe: (recipeId: string) => void;
};

export function CookableRecipesScreen({
  onOpenRecipe,
}: CookableRecipesScreenProps) {
  const availableRecipes = useStore((state) => state.availableRecipes);
  const isLoadingAvailableRecipes = useStore(
    (state) => state.isLoadingAvailableRecipes,
  );
  const hasLoadedAvailableRecipes = useStore(
    (state) => state.hasLoadedAvailableRecipes,
  );
  const error = useStore((state) => state.error);
  const dataIssues = useStore((state) => state.dataIssues);
  const loadAvailableRecipes = useStore((state) => state.loadAvailableRecipes);

  useEffect(() => {
    if (!hasLoadedAvailableRecipes) {
      void loadAvailableRecipes();
    }
  }, [hasLoadedAvailableRecipes, loadAvailableRecipes]);

  const cookableRecipes = availableRecipes.filter((availableRecipe) =>
    COOKABLE_AVAILABILITY_STATES.includes(availableRecipe.availabilityState),
  );
  const almostRecipes = availableRecipes.filter((availableRecipe) =>
    ALMOST_COOKABLE_AVAILABILITY_STATES.includes(
      availableRecipe.availabilityState,
    ),
  );

  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-5 text-slate-950 sm:px-6">
      <section className="mx-auto grid w-full max-w-3xl gap-5">
        <header className="grid gap-3">
          <div className="grid gap-1">
            <p className="m-0 text-sm font-bold uppercase text-emerald-700">
              Volko&apos;s Food
            </p>
            <h1 className="m-0 text-3xl leading-none font-bold">
              ¿Qué puedo cocinar?
            </h1>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-sm text-slate-600">
              {formatAvailabilitySummary(
                cookableRecipes.length,
                almostRecipes.length,
                isLoadingAvailableRecipes,
                hasLoadedAvailableRecipes,
              )}
            </p>
            <button
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => void loadAvailableRecipes()}
              disabled={isLoadingAvailableRecipes}
            >
              {isLoadingAvailableRecipes ? 'Actualizando' : 'Actualizar'}
            </button>
          </div>
        </header>

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="m-0 font-semibold">{error.message}</p>
          </div>
        ) : null}

        {dataIssues.length > 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="m-0 font-semibold">
              Hay issues de datos para revisar.
            </p>
          </div>
        ) : null}

        {isLoadingAvailableRecipes && !hasLoadedAvailableRecipes ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Calculando recetas disponibles...
          </div>
        ) : null}

        {!isLoadingAvailableRecipes && hasLoadedAvailableRecipes && !error ? (
          <div className="grid gap-6">
            <RecipeSection
              title="Puedo cocinar"
              recipes={cookableRecipes}
              emptyText="No hay recetas listas ahora."
              variant="cookable"
              onOpenRecipe={onOpenRecipe}
            />
            <RecipeSection
              title="Me falta poco"
              recipes={almostRecipes}
              emptyText="No hay recetas que se arreglen con una sola cosa."
              variant="almost"
              onOpenRecipe={onOpenRecipe}
            />
          </div>
        ) : null}
      </section>
    </main>
  );
}

type RecipeSectionVariant = 'cookable' | 'almost';

type RecipeSectionProps = {
  title: string;
  recipes: AvailableRecipe[];
  emptyText: string;
  variant: RecipeSectionVariant;
  onOpenRecipe: (recipeId: string) => void;
};

function RecipeSection({
  title,
  recipes,
  emptyText,
  variant,
  onOpenRecipe,
}: RecipeSectionProps) {
  return (
    <section className="grid gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="m-0 text-lg font-semibold">{title}</h2>
        <p className="m-0 text-sm text-slate-500">
          {formatSectionCount(recipes.length)}
        </p>
      </div>

      {recipes.length > 0 ? (
        <div className="grid gap-3">
          {recipes.map((availableRecipe) => (
            <RecipeCard
              availableRecipe={availableRecipe}
              key={availableRecipe.recipe.id}
              variant={variant}
              onOpenRecipe={onOpenRecipe}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
          {emptyText}
        </div>
      )}
    </section>
  );
}

type RecipeCardProps = {
  availableRecipe: AvailableRecipe;
  variant: RecipeSectionVariant;
  onOpenRecipe: (recipeId: string) => void;
};

function RecipeCard({
  availableRecipe,
  variant,
  onOpenRecipe,
}: RecipeCardProps) {
  const supplyWarningItems = getSupplyWarningItems(availableRecipe);
  const lowStockItems = getLowStockItems(availableRecipe);

  return (
    <button
      className="grid w-full cursor-pointer gap-3 rounded-lg border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300 hover:bg-white/80 focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 focus-visible:outline-none"
      type="button"
      onClick={() => onOpenRecipe(availableRecipe.recipe.id)}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-md bg-slate-100 text-2xl">
          {availableRecipe.recipe.img || '-'}
        </span>

        <div className="grid min-w-0 flex-1 gap-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="m-0 text-xl leading-tight font-semibold">
                {availableRecipe.recipe.name}
              </h3>
              <p className="m-0 text-sm text-slate-500">
                {formatRecipeMeta(availableRecipe)}
              </p>
            </div>
            <p
              className={`m-0 text-sm font-semibold ${getStateClassName(
                variant,
              )}`}
            >
              {AVAILABILITY_STATE_LABELS[availableRecipe.availabilityState]}
            </p>
          </div>

          {availableRecipe.recipe.description ? (
            <p className="m-0 text-sm text-slate-700">
              {availableRecipe.recipe.description}
            </p>
          ) : null}
        </div>
      </div>

      {variant === 'cookable'
      && availableRecipe.missingOptionalItems.length > 0 ? (
        <p className="m-0 text-sm text-slate-600">
          Opcional faltante:{' '}
          {formatAvailabilityItems(availableRecipe.missingOptionalItems)}
        </p>
      ) : null}

      {variant === 'almost' ? (
        <p className="m-0 text-sm text-amber-700">
          {formatAlmostMissingText(availableRecipe)}
        </p>
      ) : null}

      {supplyWarningItems.length > 0 ? (
        <p className="m-0 text-sm text-amber-700">
          Avisos: {formatAvailabilityItems(supplyWarningItems)}
        </p>
      ) : null}

      {lowStockItems.length > 0 ? (
        <p className="m-0 text-sm text-amber-700">
          Bajo stock: {formatAvailabilityItems(lowStockItems)}
        </p>
      ) : null}
    </button>
  );
}

function formatAvailabilitySummary(
  cookableCount: number,
  almostCount: number,
  isLoading: boolean,
  hasLoaded: boolean,
) {
  if (isLoading) {
    return 'Calculando disponibilidad';
  }

  if (!hasLoaded) {
    return 'Pendiente de lectura';
  }

  const cookableText = `${cookableCount} receta${
    cookableCount === 1 ? '' : 's'
  } lista${cookableCount === 1 ? '' : 's'}`;

  if (almostCount === 0) {
    return cookableText;
  }

  return `${cookableText} · ${almostCount} casi lista${almostCount === 1 ? '' : 's'}`;
}

function formatSectionCount(count: number) {
  return `${count} receta${count === 1 ? '' : 's'}`;
}

function getStateClassName(variant: RecipeSectionVariant) {
  return variant === 'almost' ? 'text-amber-700' : 'text-emerald-700';
}

function formatAlmostMissingText(availableRecipe: AvailableRecipe) {
  if (availableRecipe.missingRequiredItems.length > 0) {
    return `Te falta: ${formatAvailabilityItems(availableRecipe.missingRequiredItems)}`;
  }

  if (availableRecipe.missingBaseItems.length > 0) {
    return `Te falta básico: ${formatAvailabilityItems(availableRecipe.missingBaseItems)}`;
  }

  if (availableRecipe.missingAlternativeGroups.length > 0) {
    return `Te falta una opción: ${formatAlternativeGroups(availableRecipe)}`;
  }

  return AVAILABILITY_STATE_LABELS[availableRecipe.availabilityState];
}

function formatAlternativeGroups(availableRecipe: AvailableRecipe) {
  return availableRecipe.missingAlternativeGroups
    .map((group) => formatAvailabilityItems(group.missingOptions))
    .join('; ');
}

function formatRecipeMeta(availableRecipe: AvailableRecipe) {
  const parts = [
    formatList(availableRecipe.recipe.meal),
    availableRecipe.recipe.occasion,
    availableRecipe.recipe.time ? `${availableRecipe.recipe.time} min` : '',
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(' - ') : availableRecipe.recipe.id;
}

function formatList(values: string[] | string) {
  if (Array.isArray(values)) {
    return values.length > 0 ? values.join(', ') : '';
  }

  return values;
}

function formatAvailabilityItems(items: AvailabilityItem[]) {
  return items.map((item) => item.name).join(', ');
}

function getSupplyWarningItems(availableRecipe: AvailableRecipe) {
  return filterAlreadyExplainedItems(
    availableRecipe,
    availableRecipe.supplyWarnings,
  );
}

function getLowStockItems(availableRecipe: AvailableRecipe) {
  return filterAlreadyExplainedItems(
    availableRecipe,
    availableRecipe.lowStockWarnings,
  );
}

function filterAlreadyExplainedItems(
  availableRecipe: AvailableRecipe,
  items: AvailabilityItem[],
) {
  const alreadyExplainedItemIds = new Set(
    [
      ...availableRecipe.missingRequiredItems,
      ...availableRecipe.missingOptionalItems,
      ...availableRecipe.missingBaseItems,
      ...availableRecipe.missingTools,
      ...availableRecipe.missingAlternativeGroups.flatMap(
        (group) => group.missingOptions,
      ),
    ].map((item) => item.itemId),
  );

  return items.filter((item) => !alreadyExplainedItemIds.has(item.itemId));
}
