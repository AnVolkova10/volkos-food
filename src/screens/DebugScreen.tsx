import { useEffect } from 'react';
import { useStore } from '@/store/useStore';
import type { AvailabilityAlternativeGroup, AvailabilityItem } from '@/types';
import { formatMoney, formatUnitPrice } from '@/utils/prices';

export function DebugScreen() {
  const items = useStore((state) => state.items);
  const inventory = useStore((state) => state.inventory);
  const itemPrices = useStore((state) => state.itemPrices);
  const recipes = useStore((state) => state.recipes);
  const recipeItems = useStore((state) => state.recipeItems);
  const availableRecipes = useStore((state) => state.availableRecipes);
  const isLoadingItems = useStore((state) => state.isLoadingItems);
  const isLoadingInventory = useStore((state) => state.isLoadingInventory);
  const isLoadingItemPrices = useStore((state) => state.isLoadingItemPrices);
  const isLoadingRecipes = useStore((state) => state.isLoadingRecipes);
  const isLoadingRecipeItems = useStore((state) => state.isLoadingRecipeItems);
  const isLoadingAvailableRecipes = useStore(
    (state) => state.isLoadingAvailableRecipes,
  );
  const error = useStore((state) => state.error);
  const dataIssues = useStore((state) => state.dataIssues);
  const lastUpdatedAt = useStore((state) => state.lastUpdatedAt);
  const hasLoadedItems = useStore((state) => state.hasLoadedItems);
  const hasLoadedInventory = useStore((state) => state.hasLoadedInventory);
  const hasLoadedItemPrices = useStore((state) => state.hasLoadedItemPrices);
  const hasLoadedRecipes = useStore((state) => state.hasLoadedRecipes);
  const hasLoadedRecipeItems = useStore((state) => state.hasLoadedRecipeItems);
  const hasLoadedAvailableRecipes = useStore(
    (state) => state.hasLoadedAvailableRecipes,
  );
  const loadItems = useStore((state) => state.loadItems);
  const loadInventory = useStore((state) => state.loadInventory);
  const loadItemPrices = useStore((state) => state.loadItemPrices);
  const loadRecipes = useStore((state) => state.loadRecipes);
  const loadRecipeItems = useStore((state) => state.loadRecipeItems);
  const loadAvailableRecipes = useStore((state) => state.loadAvailableRecipes);

  useEffect(() => {
    if (!hasLoadedItems) {
      void loadItems();
    }
  }, [hasLoadedItems, loadItems]);

  useEffect(() => {
    if (!hasLoadedInventory) {
      void loadInventory();
    }
  }, [hasLoadedInventory, loadInventory]);

  useEffect(() => {
    if (!hasLoadedItemPrices) {
      void loadItemPrices();
    }
  }, [hasLoadedItemPrices, loadItemPrices]);

  useEffect(() => {
    if (!hasLoadedRecipes) {
      void loadRecipes();
    }
  }, [hasLoadedRecipes, loadRecipes]);

  useEffect(() => {
    if (!hasLoadedRecipeItems) {
      void loadRecipeItems();
    }
  }, [hasLoadedRecipeItems, loadRecipeItems]);

  useEffect(() => {
    if (!hasLoadedAvailableRecipes) {
      void loadAvailableRecipes();
    }
  }, [hasLoadedAvailableRecipes, loadAvailableRecipes]);

  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-5 text-slate-950 sm:px-6">
      <section className="mx-auto grid w-full max-w-5xl gap-4">
        <header className="grid gap-1">
          <p className="m-0 text-sm font-bold uppercase text-emerald-700">
            Volko&apos;s Food
          </p>
          <h1 className="m-0 text-3xl leading-none font-bold">Debug</h1>
          <p className="m-0 text-sm text-slate-600">
            Validación temporal del circuito Google Sheets, Apps Script y frontend.
          </p>
        </header>

        {lastUpdatedAt ? (
          <p className="m-0 text-xs text-slate-500">
            Última lectura: {formatDateTime(lastUpdatedAt)}
          </p>
        ) : null}

        {error ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <p className="m-0 font-semibold">{error.code}</p>
            <p className="m-0">{error.message}</p>
          </div>
        ) : null}

        {dataIssues.length > 0 ? (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="m-0 font-semibold">Issues de datos</p>
            <ul className="m-0 mt-2 grid gap-1 pl-5">
              {dataIssues.map((issue, index) => (
                <li key={`${issue.code}-${issue.field ?? 'field'}-${index}`}>
                  {issue.code}: {issue.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-xl font-semibold">Items</h2>
              <p className="m-0 text-sm text-slate-500">
                {formatStatus(isLoadingItems, items.length, hasLoadedItems)}
              </p>
            </div>
            <button
              className="cursor-pointer rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => void loadItems()}
              disabled={isLoadingItems}
            >
              {isLoadingItems ? 'Cargando' : 'Recargar'}
            </button>
          </div>

          {isLoadingItems && !hasLoadedItems ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              Leyendo Items...
            </div>
          ) : null}

          {!isLoadingItems && hasLoadedItems && !error && items.length === 0 ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              No hay items cargados.
            </div>
          ) : null}

          {items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Item</th>
                    <th className="py-2 pr-3 font-semibold">Kind</th>
                    <th className="py-2 pr-3 font-semibold">Cat</th>
                    <th className="py-2 pr-3 font-semibold">Unit</th>
                    <th className="py-2 pr-3 font-semibold">Market</th>
                    <th className="py-2 pr-3 font-semibold">Storage</th>
                    <th className="py-2 pr-3 font-semibold">Low</th>
                    <th className="py-2 pr-3 font-semibold">Active</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-b border-slate-100">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="grid size-8 place-items-center rounded-md bg-slate-100 text-lg">
                            {item.img || '-'}
                          </span>
                          <div>
                            <p className="m-0 font-semibold text-slate-900">
                              {item.name}
                            </p>
                            <p className="m-0 text-xs text-slate-500">{item.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-slate-700">{item.kind}</td>
                      <td className="py-3 pr-3 text-slate-700">{item.cat}</td>
                      <td className="py-3 pr-3 text-slate-700">{item.unit}</td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatList(item.market)}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">{item.storage || '-'}</td>
                      <td className="py-3 pr-3 text-slate-700">{item.low}</td>
                      <td className="py-3 pr-3 text-slate-700">
                        {item.active ? 'true' : 'false'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-xl font-semibold">Inventory</h2>
              <p className="m-0 text-sm text-slate-500">
                {formatStatus(isLoadingInventory, inventory.length, hasLoadedInventory)}
              </p>
            </div>
            <button
              className="cursor-pointer rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => void loadInventory()}
              disabled={isLoadingInventory}
            >
              {isLoadingInventory ? 'Cargando' : 'Recargar'}
            </button>
          </div>

          {isLoadingInventory && !hasLoadedInventory ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              Leyendo Inventory...
            </div>
          ) : null}

          {!isLoadingInventory && hasLoadedInventory && !error && inventory.length === 0 ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              No hay inventory cargado.
            </div>
          ) : null}

          {inventory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Item ID</th>
                    <th className="py-2 pr-3 font-semibold">Quantity</th>
                    <th className="py-2 pr-3 font-semibold">Due</th>
                    <th className="py-2 pr-3 font-semibold">Updated</th>
                    <th className="py-2 pr-3 font-semibold">Active</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.map((inventoryItem) => (
                    <tr
                      key={inventoryItem.itemId}
                      className="border-b border-slate-100"
                    >
                      <td className="py-3 pr-3 font-semibold text-slate-900">
                        {inventoryItem.itemId}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {inventoryItem.quantity}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {inventoryItem.dueDate || '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {inventoryItem.updatedAt
                          ? formatDateTime(inventoryItem.updatedAt)
                          : '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {inventoryItem.active ? 'true' : 'false'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-xl font-semibold">ItemPrices</h2>
              <p className="m-0 text-sm text-slate-500">
                {formatStatus(
                  isLoadingItemPrices,
                  itemPrices.length,
                  hasLoadedItemPrices,
                  'precio',
                  'precios',
                )}
              </p>
            </div>
            <button
              className="cursor-pointer rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => void loadItemPrices()}
              disabled={isLoadingItemPrices}
            >
              {isLoadingItemPrices ? 'Cargando' : 'Recargar'}
            </button>
          </div>

          {isLoadingItemPrices && !hasLoadedItemPrices ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              Leyendo ItemPrices...
            </div>
          ) : null}

          {!isLoadingItemPrices && hasLoadedItemPrices && !error && itemPrices.length === 0 ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              No hay precios cargados.
            </div>
          ) : null}

          {itemPrices.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Item ID</th>
                    <th className="py-2 pr-3 font-semibold">Market</th>
                    <th className="py-2 pr-3 font-semibold">Price</th>
                    <th className="py-2 pr-3 font-semibold">Quantity</th>
                    <th className="py-2 pr-3 font-semibold">Unit</th>
                    <th className="py-2 pr-3 font-semibold">Unit price</th>
                    <th className="py-2 pr-3 font-semibold">Updated</th>
                    <th className="py-2 pr-3 font-semibold">Active</th>
                  </tr>
                </thead>
                <tbody>
                  {itemPrices.map((itemPrice, index) => (
                    <tr
                      key={`${itemPrice.itemId}-${itemPrice.market}-${index}`}
                      className="border-b border-slate-100"
                    >
                      <td className="py-3 pr-3 font-semibold text-slate-900">
                        {itemPrice.itemId}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {itemPrice.market}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatMoney(itemPrice.price, itemPrice.currency)}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {itemPrice.quantity}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {itemPrice.unit || '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatUnitPrice(itemPrice)}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {itemPrice.updatedAt
                          ? formatDateTime(itemPrice.updatedAt)
                          : '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {itemPrice.active ? 'true' : 'false'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-xl font-semibold">Recipes</h2>
              <p className="m-0 text-sm text-slate-500">
                {formatStatus(
                  isLoadingRecipes,
                  recipes.length,
                  hasLoadedRecipes,
                  'receta',
                  'recetas',
                )}
              </p>
            </div>
            <button
              className="cursor-pointer rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => void loadRecipes()}
              disabled={isLoadingRecipes}
            >
              {isLoadingRecipes ? 'Cargando' : 'Recargar'}
            </button>
          </div>

          {isLoadingRecipes && !hasLoadedRecipes ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              Leyendo Recipes...
            </div>
          ) : null}

          {!isLoadingRecipes && hasLoadedRecipes && !error && recipes.length === 0 ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              No hay recipes cargadas.
            </div>
          ) : null}

          {recipes.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Recipe</th>
                    <th className="py-2 pr-3 font-semibold">Meal</th>
                    <th className="py-2 pr-3 font-semibold">Occasion</th>
                    <th className="py-2 pr-3 font-semibold">Servings</th>
                    <th className="py-2 pr-3 font-semibold">Time</th>
                    <th className="py-2 pr-3 font-semibold">Difficulty</th>
                    <th className="py-2 pr-3 font-semibold">Active</th>
                  </tr>
                </thead>
                <tbody>
                  {recipes.map((recipe) => (
                    <tr key={recipe.id} className="border-b border-slate-100">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="grid size-8 place-items-center rounded-md bg-slate-100 text-lg">
                            {recipe.img || '-'}
                          </span>
                          <div>
                            <p className="m-0 font-semibold text-slate-900">
                              {recipe.name}
                            </p>
                            <p className="m-0 text-xs text-slate-500">{recipe.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatList(recipe.meal)}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipe.occasion || '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipe.servings ?? '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipe.time ?? '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipe.difficulty || '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipe.active ? 'true' : 'false'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-xl font-semibold">RecipeItems</h2>
              <p className="m-0 text-sm text-slate-500">
                {formatStatus(
                  isLoadingRecipeItems,
                  recipeItems.length,
                  hasLoadedRecipeItems,
                  'fila',
                  'filas',
                )}
              </p>
            </div>
            <button
              className="cursor-pointer rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => void loadRecipeItems()}
              disabled={isLoadingRecipeItems}
            >
              {isLoadingRecipeItems ? 'Cargando' : 'Recargar'}
            </button>
          </div>

          {isLoadingRecipeItems && !hasLoadedRecipeItems ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              Leyendo RecipeItems...
            </div>
          ) : null}

          {!isLoadingRecipeItems && hasLoadedRecipeItems && !error && recipeItems.length === 0 ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              No hay recipe items cargados.
            </div>
          ) : null}

          {recipeItems.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Recipe ID</th>
                    <th className="py-2 pr-3 font-semibold">Item ID</th>
                    <th className="py-2 pr-3 font-semibold">Quantity</th>
                    <th className="py-2 pr-3 font-semibold">Unit</th>
                    <th className="py-2 pr-3 font-semibold">Requirement</th>
                    <th className="py-2 pr-3 font-semibold">Group</th>
                    <th className="py-2 pr-3 font-semibold">Rule</th>
                    <th className="py-2 pr-3 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {recipeItems.map((recipeItem, index) => (
                    <tr
                      key={`${recipeItem.recipeId}-${recipeItem.itemId}-${recipeItem.groupId}-${index}`}
                      className="border-b border-slate-100"
                    >
                      <td className="py-3 pr-3 font-semibold text-slate-900">
                        {recipeItem.recipeId}
                      </td>
                      <td className="py-3 pr-3 font-semibold text-slate-900">
                        {recipeItem.itemId}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipeItem.quantity ?? '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipeItem.unit || '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipeItem.requirement}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipeItem.groupId || '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipeItem.groupRule || '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {recipeItem.notes || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-xl font-semibold">AvailableRecipes</h2>
              <p className="m-0 text-sm text-slate-500">
                {formatStatus(
                  isLoadingAvailableRecipes,
                  availableRecipes.length,
                  hasLoadedAvailableRecipes,
                  'receta evaluada',
                  'recetas evaluadas',
                )}
              </p>
            </div>
            <button
              className="cursor-pointer rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => void loadAvailableRecipes()}
              disabled={isLoadingAvailableRecipes}
            >
              {isLoadingAvailableRecipes ? 'Calculando' : 'Recalcular'}
            </button>
          </div>

          {isLoadingAvailableRecipes && !hasLoadedAvailableRecipes ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              Calculando disponibilidad...
            </div>
          ) : null}

          {!isLoadingAvailableRecipes
          && hasLoadedAvailableRecipes
          && !error
          && availableRecipes.length === 0 ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              No hay recetas evaluadas.
            </div>
          ) : null}

          {availableRecipes.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Recipe</th>
                    <th className="py-2 pr-3 font-semibold">State</th>
                    <th className="py-2 pr-3 font-semibold">Required</th>
                    <th className="py-2 pr-3 font-semibold">Base</th>
                    <th className="py-2 pr-3 font-semibold">Tools</th>
                    <th className="py-2 pr-3 font-semibold">Alternatives</th>
                    <th className="py-2 pr-3 font-semibold">Optional</th>
                    <th className="py-2 pr-3 font-semibold">Warnings</th>
                    <th className="py-2 pr-3 font-semibold">Errors</th>
                  </tr>
                </thead>
                <tbody>
                  {availableRecipes.map((availableRecipe) => (
                    <tr
                      key={availableRecipe.recipe.id}
                      className="border-b border-slate-100"
                    >
                      <td className="py-3 pr-3">
                        <p className="m-0 font-semibold text-slate-900">
                          {availableRecipe.recipe.name}
                        </p>
                        <p className="m-0 text-xs text-slate-500">
                          {availableRecipe.recipe.id}
                        </p>
                      </td>
                      <td className="py-3 pr-3 font-semibold text-slate-900">
                        {availableRecipe.availabilityState}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatAvailabilityItems(
                          availableRecipe.missingRequiredItems,
                        )}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatAvailabilityItems(availableRecipe.missingBaseItems)}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatAvailabilityItems(availableRecipe.missingTools)}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatAlternativeGroups(
                          availableRecipe.missingAlternativeGroups,
                        )}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatAvailabilityItems(availableRecipe.missingOptionalItems)}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {formatAvailabilityItems(
                          availableRecipe.supplyWarnings.concat(
                            availableRecipe.lowStockWarnings,
                          ),
                        )}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {availableRecipe.dataErrors.length > 0
                          ? availableRecipe.dataErrors
                              .map((issue) => `${issue.code}: ${issue.message}`)
                              .join(' | ')
                          : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      </section>
    </main>
  );
}

function formatStatus(
  isLoading: boolean,
  count: number,
  hasLoaded: boolean,
  singular = 'item',
  plural = 'items',
) {
  if (isLoading) {
    return 'Leyendo desde Apps Script';
  }

  if (!hasLoaded) {
    return 'Pendiente de lectura';
  }

  return `${count} ${count === 1 ? singular : plural}`;
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString('es-AR');
}

function formatList(values: string[] | string) {
  if (Array.isArray(values)) {
    return values.length > 0 ? values.join(', ') : '-';
  }

  return values || '-';
}

function formatAvailabilityItems(items: AvailabilityItem[]) {
  if (items.length === 0) {
    return '-';
  }

  return items
    .map((item) => {
      const requiredQuantity = item.requiredQuantity ?? '-';

      return `${item.name} (${item.availableQuantity}/${requiredQuantity} ${item.unit})`;
    })
    .join(', ');
}

function formatAlternativeGroups(groups: AvailabilityAlternativeGroup[]) {
  if (groups.length === 0) {
    return '-';
  }

  return groups
    .map(
      (group) =>
        `${group.groupId}: ${formatAvailabilityItems(group.missingOptions)}`,
    )
    .join(' | ');
}
