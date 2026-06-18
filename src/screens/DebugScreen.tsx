import { useEffect } from 'react';
import { useStore } from '@/store/useStore';

export function DebugScreen() {
  const items = useStore((state) => state.items);
  const inventory = useStore((state) => state.inventory);
  const recipes = useStore((state) => state.recipes);
  const isLoadingItems = useStore((state) => state.isLoadingItems);
  const isLoadingInventory = useStore((state) => state.isLoadingInventory);
  const isLoadingRecipes = useStore((state) => state.isLoadingRecipes);
  const error = useStore((state) => state.error);
  const dataIssues = useStore((state) => state.dataIssues);
  const lastUpdatedAt = useStore((state) => state.lastUpdatedAt);
  const hasLoadedItems = useStore((state) => state.hasLoadedItems);
  const hasLoadedInventory = useStore((state) => state.hasLoadedInventory);
  const hasLoadedRecipes = useStore((state) => state.hasLoadedRecipes);
  const loadItems = useStore((state) => state.loadItems);
  const loadInventory = useStore((state) => state.loadInventory);
  const loadRecipes = useStore((state) => state.loadRecipes);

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
    if (!hasLoadedRecipes) {
      void loadRecipes();
    }
  }, [hasLoadedRecipes, loadRecipes]);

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
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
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
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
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
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Item ID</th>
                    <th className="py-2 pr-3 font-semibold">Quantity</th>
                    <th className="py-2 pr-3 font-semibold">Unit</th>
                    <th className="py-2 pr-3 font-semibold">Storage</th>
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
                        {inventoryItem.unit || '-'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {inventoryItem.storage || '-'}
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
              <h2 className="m-0 text-xl font-semibold">Recipes</h2>
              <p className="m-0 text-sm text-slate-500">
                {formatStatus(isLoadingRecipes, recipes.length, hasLoadedRecipes)}
              </p>
            </div>
            <button
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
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
      </section>
    </main>
  );
}

function formatStatus(
  isLoading: boolean,
  count: number,
  hasLoadedItems: boolean,
) {
  if (isLoading) {
    return 'Leyendo desde Apps Script';
  }

  if (!hasLoadedItems) {
    return 'Pendiente de lectura';
  }

  return `${count} item${count === 1 ? '' : 's'}`;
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
