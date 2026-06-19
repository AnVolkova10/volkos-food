import { useEffect } from 'react';
import {
  AVAILABILITY_STATE_LABELS,
  COOKABLE_AVAILABILITY_STATES,
} from '@/consts';
import { useStore } from '@/store/useStore';
import type { AvailabilityItem, AvailableRecipe } from '@/types';

export function CookableRecipesScreen() {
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
              {formatCookableCount(
                cookableRecipes.length,
                isLoadingAvailableRecipes,
                hasLoadedAvailableRecipes,
              )}
            </p>
            <button
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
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
            <p className="m-0 font-semibold">Hay issues de datos para revisar.</p>
          </div>
        ) : null}

        {isLoadingAvailableRecipes && !hasLoadedAvailableRecipes ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Calculando recetas disponibles...
          </div>
        ) : null}

        {!isLoadingAvailableRecipes
        && hasLoadedAvailableRecipes
        && !error
        && cookableRecipes.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            No hay recetas listas ahora.
          </div>
        ) : null}

        {cookableRecipes.length > 0 ? (
          <div className="grid gap-3">
            {cookableRecipes.map((availableRecipe) => (
              <article
                className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4"
                key={availableRecipe.recipe.id}
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-md bg-slate-100 text-2xl">
                    {availableRecipe.recipe.img || '-'}
                  </span>

                  <div className="grid min-w-0 flex-1 gap-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="m-0 text-xl leading-tight font-semibold">
                          {availableRecipe.recipe.name}
                        </h2>
                        <p className="m-0 text-sm text-slate-500">
                          {formatRecipeMeta(availableRecipe)}
                        </p>
                      </div>
                      <p className="m-0 text-sm font-semibold text-emerald-700">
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

                {availableRecipe.missingOptionalItems.length > 0 ? (
                  <p className="m-0 text-sm text-slate-600">
                    Opcional faltante:{' '}
                    {formatAvailabilityItems(availableRecipe.missingOptionalItems)}
                  </p>
                ) : null}

                {getWarningItems(availableRecipe).length > 0 ? (
                  <p className="m-0 text-sm text-amber-700">
                    Avisos: {formatAvailabilityItems(getWarningItems(availableRecipe))}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
}

function formatCookableCount(
  count: number,
  isLoading: boolean,
  hasLoaded: boolean,
) {
  if (isLoading) {
    return 'Calculando disponibilidad';
  }

  if (!hasLoaded) {
    return 'Pendiente de lectura';
  }

  return `${count} receta${count === 1 ? '' : 's'} lista${count === 1 ? '' : 's'}`;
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

function getWarningItems(availableRecipe: AvailableRecipe) {
  return availableRecipe.supplyWarnings.concat(availableRecipe.lowStockWarnings);
}
