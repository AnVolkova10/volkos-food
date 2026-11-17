import { create } from 'zustand';
import { foodApi } from '@/services/foodApi';
import type {
  AddItemPayload,
  AddRecipeWithItemsPayload,
  ApiResponse,
  AvailableRecipe,
  CookRecipePayload,
  CookRecipeResponseData,
  DataIssue,
  InventoryItem,
  Item,
  ItemPrice,
  Recipe,
  RecipeItem,
  UpdateInventoryItemPayload,
  UpdateItemPayload,
  UpsertItemPricePayload,
} from '@/types';
import { roundQuantity } from '@/utils/quantity';

export type ResourceData = {
  items: Item[];
  inventory: InventoryItem[];
  itemPrices: ItemPrice[];
  recipes: Recipe[];
  recipeItems: RecipeItem[];
  availableRecipes: AvailableRecipe[];
};

export type ResourceKey = keyof ResourceData;

export const RESOURCE_KEYS: ResourceKey[] = ['items', 'inventory', 'availableRecipes', 'recipeItems', 'recipes', 'itemPrices'];

export type ResourceStatus = {
  loading: boolean;
  // There is something to show (it may come from the last visit).
  loaded: boolean;
  // The sheet answered during this visit.
  fresh: boolean;
  error: DataIssue | null;
  issues: DataIssue[];
  updatedAt: string | null;
};

export type WriteResult<TData> = { ok: true; data: TData } | { ok: false; error: DataIssue };
export type RecipeWriteResult = WriteResult<Recipe> & { partialRecipeId?: string };

export type Toast = { id: number; tone: 'ok' | 'error'; message: string };

export type Store = ResourceData & {
  status: Record<ResourceKey, ResourceStatus>;
  pendingWrites: number;
  toasts: Toast[];
  load: (key: ResourceKey, force?: boolean) => Promise<boolean>;
  loadAll: (force?: boolean) => Promise<void>;
  // Shows an amount on the table right away; `setQuantity` must follow to save it.
  showQuantity: (itemId: string, quantity: number) => void;
  setQuantity: (itemId: string, quantity: number) => Promise<WriteResult<InventoryItem>>;
  saveInventory: (payload: UpdateInventoryItemPayload) => Promise<WriteResult<InventoryItem>>;
  addItem: (payload: AddItemPayload) => Promise<WriteResult<Item>>;
  updateItem: (payload: UpdateItemPayload) => Promise<WriteResult<Item>>;
  upsertItemPrice: (payload: UpsertItemPricePayload) => Promise<WriteResult<ItemPrice>>;
  addRecipeWithItems: (payload: AddRecipeWithItemsPayload) => Promise<RecipeWriteResult>;
  cookRecipe: (payload: CookRecipePayload) => Promise<WriteResult<CookRecipeResponseData>>;
  notify: (tone: Toast['tone'], message: string) => void;
  dismissToast: (id: number) => void;
  clearCache: () => void;
};

const CACHE_KEY = 'volkos-food:cache:v1';

const RESOURCE_LABELS: Record<ResourceKey, string> = {
  items: 'los alimentos',
  inventory: 'el stock',
  itemPrices: 'los precios',
  recipes: 'las recetas',
  recipeItems: 'los ingredientes de las recetas',
  availableRecipes: 'qué se puede cocinar',
};

const fetchers: { [TKey in ResourceKey]: () => Promise<{ response: ApiResponse<unknown>; value: ResourceData[TKey] }> } = {
  items: async () => { const response = await foodApi.getItems(); return { response, value: response.data.items }; },
  inventory: async () => { const response = await foodApi.getInventory(); return { response, value: response.data.inventory }; },
  itemPrices: async () => { const response = await foodApi.getItemPrices(); return { response, value: response.data.itemPrices }; },
  recipes: async () => { const response = await foodApi.getRecipes(); return { response, value: response.data.recipes }; },
  recipeItems: async () => { const response = await foodApi.getRecipeItems(); return { response, value: response.data.recipeItems }; },
  availableRecipes: async () => { const response = await foodApi.getAvailableRecipes(); return { response, value: response.data.availableRecipes }; },
};

type CacheShape = { data: Partial<ResourceData>; updatedAt: Partial<Record<ResourceKey, string>> };

function readCache(): CacheShape {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (!parsed || typeof parsed !== 'object') return { data: {}, updatedAt: {} };
    const { data, updatedAt } = parsed as Partial<CacheShape>;
    const safeData: Record<string, unknown> = {};
    for (const key of RESOURCE_KEYS) if (Array.isArray(data?.[key])) safeData[key] = data[key];
    return { data: safeData as Partial<ResourceData>, updatedAt: updatedAt ?? {} };
  } catch {
    return { data: {}, updatedAt: {} };
  }
}

const cached = readCache();

const initialStatus = (key: ResourceKey): ResourceStatus => ({
  loading: false,
  loaded: Boolean(cached.data[key]),
  fresh: false,
  error: null,
  issues: [],
  updatedAt: cached.updatedAt[key] ?? null,
});

const issue = (code: string, message: string): DataIssue => ({ severity: 'error', code, message });
const firstError = (issues: DataIssue[]) => issues.find(entry => entry.severity === 'error') ?? null;
const activeRow = (inventory: InventoryItem[], itemId: string) => inventory.find(row => row.itemId === itemId && row.active) ?? null;

// Requests currently travelling, so two screens never ask for the same thing twice.
const inflight = new Map<ResourceKey, Promise<boolean>>();

// Quantity edits show at once. `confirmed` keeps what the sheet last said for
// items with an unsettled edit; `queued` keeps only the latest amount per item.
const confirmed = new Map<string, InventoryItem | null>();
const queued = new Map<string, { quantity: number; resolvers: ((result: WriteResult<InventoryItem>) => void)[] }>();
const writing = new Set<string>();

// The backend takes no lock and rewrites whole rows: writes go one at a time.
let writeTail: Promise<unknown> = Promise.resolve();
let availabilityTimer: number | undefined;
let toastId = 0;

export const useStore = create<Store>((set, get) => {
  const setStatus = (key: ResourceKey, patch: Partial<ResourceStatus>) =>
    set(state => ({ status: { ...state.status, [key]: { ...state.status[key], ...patch } } }));

  const write = <TResult,>(job: () => Promise<TResult>): Promise<TResult> => {
    set(state => ({ pendingWrites: state.pendingWrites + 1 }));
    const run = writeTail.then(() => job(), () => job());
    writeTail = run.then(() => undefined, () => undefined);
    return run.finally(() => set(state => ({ pendingWrites: state.pendingWrites - 1 })));
  };

  const failed = (response: ApiResponse<unknown>, fallback: string): { ok: false; error: DataIssue } =>
    ({ ok: false, error: firstError(response.errors) ?? issue('write_failed', fallback) });

  const guarded = async <TResult extends { ok: boolean }>(job: () => Promise<TResult>, fallback: string) => {
    try {
      return await job();
    } catch {
      return { ok: false, error: issue('unexpected_frontend_error', fallback) } as const;
    }
  };

  const refreshAvailability = () => {
    window.clearTimeout(availabilityTimer);
    availabilityTimer = window.setTimeout(() => { void get().load('availableRecipes', true); }, 600);
  };

  // A fresh read must not undo amounts the user just typed.
  const keepUnsettledQuantities = (serverRows: InventoryItem[]) => {
    if (!confirmed.size) return serverRows;
    let rows = serverRows;
    for (const itemId of confirmed.keys()) {
      const serverRow = activeRow(serverRows, itemId);
      const shown = activeRow(get().inventory, itemId);
      confirmed.set(itemId, serverRow);
      if (shown) rows = upsertInventoryRow(rows, { ...(serverRow ?? shown), quantity: shown.quantity });
    }
    return rows;
  };

  return {
    items: cached.data.items ?? [],
    inventory: cached.data.inventory ?? [],
    itemPrices: cached.data.itemPrices ?? [],
    recipes: cached.data.recipes ?? [],
    recipeItems: cached.data.recipeItems ?? [],
    availableRecipes: cached.data.availableRecipes ?? [],
    status: Object.fromEntries(RESOURCE_KEYS.map(key => [key, initialStatus(key)])) as Record<ResourceKey, ResourceStatus>,
    pendingWrites: 0,
    toasts: [],

    load: (key, force = false) => {
      const travelling = inflight.get(key);
      if (travelling) return travelling;
      if (get().status[key].fresh && !force) return Promise.resolve(true);
      setStatus(key, { loading: true });
      const request = (async () => {
        try {
          const { response, value } = await fetchers[key]();
          if (!response.ok) {
            setStatus(key, {
              loading: false,
              error: firstError(response.errors) ?? issue('load_failed', `No pudimos leer ${RESOURCE_LABELS[key]}.`),
              issues: response.errors,
            });
            return false;
          }
          const data = key === 'inventory' ? keepUnsettledQuantities(value as InventoryItem[]) : value;
          set(state => ({
            [key]: data,
            status: {
              ...state.status,
              [key]: { loading: false, loaded: true, fresh: true, error: null, issues: response.errors, updatedAt: response.meta.timestamp ?? new Date().toISOString() },
            },
          }));
          return true;
        } catch {
          setStatus(key, { loading: false, error: issue('unexpected_frontend_error', `No pudimos leer ${RESOURCE_LABELS[key]}.`) });
          return false;
        } finally {
          inflight.delete(key);
        }
      })();
      inflight.set(key, request);
      return request;
    },

    loadAll: async (force = false) => {
      await Promise.all(RESOURCE_KEYS.map(key => get().load(key, force)));
    },

    showQuantity: (itemId, rawQuantity) => {
      const quantity = roundQuantity(Math.max(0, rawQuantity));
      const shown = activeRow(get().inventory, itemId);
      if (!confirmed.has(itemId)) confirmed.set(itemId, shown);
      const truth = confirmed.get(itemId) ?? null;
      // Back to what the sheet says, with nothing on its way: there is no edit left to settle.
      if (!queued.has(itemId) && !writing.has(itemId) && quantity === (truth?.quantity ?? 0)) {
        confirmed.delete(itemId);
        set(state => ({
          inventory: truth ? upsertInventoryRow(state.inventory, truth) : state.inventory.filter(row => !(row.itemId === itemId && row.active)),
        }));
        return;
      }
      const optimistic: InventoryItem = {
        ...(shown ?? { itemId, dueDate: '', notes: '', active: true }),
        quantity,
        updatedAt: new Date().toISOString(),
      };
      set(state => ({ inventory: upsertInventoryRow(state.inventory, optimistic) }));
    },

    setQuantity: (itemId, rawQuantity) => {
      const quantity = roundQuantity(Math.max(0, rawQuantity));
      get().showQuantity(itemId, quantity);
      // Saving the amount the sheet already has: nothing to send.
      if (!confirmed.has(itemId)) {
        const current = activeRow(get().inventory, itemId) ?? { itemId, quantity, dueDate: '', notes: '', updatedAt: '', active: true };
        return Promise.resolve({ ok: true, data: current });
      }

      return new Promise(resolve => {
        const waiting = queued.get(itemId);
        if (waiting) {
          waiting.quantity = quantity;
          waiting.resolvers.push(resolve);
          return;
        }
        queued.set(itemId, { quantity, resolvers: [resolve] });
        void write(async () => {
          // The backend overwrites dueDate and notes with whatever it receives,
          // so they must come from a read made during this visit.
          if (!get().status.inventory.fresh) await get().load('inventory');
          const job = queued.get(itemId);
          queued.delete(itemId);
          if (!job) return;
          writing.add(itemId);
          const result = await guarded<WriteResult<InventoryItem>>(async () => {
            if (!get().status.inventory.fresh) return { ok: false, error: issue('stale_inventory', 'No pudimos confirmar el stock actual. Reintentá cuando vuelva la conexión.') };
            const base = confirmed.get(itemId) ?? null;
            const response = await foodApi.updateInventoryItem({
              itemId, quantity: job.quantity, dueDate: base?.dueDate ?? '', notes: base?.notes ?? '', active: true,
            });
            const saved = response.data.inventoryItem;
            return response.ok && saved ? { ok: true, data: saved } : failed(response, 'No se pudo guardar la cantidad.');
          }, 'No se pudo guardar la cantidad.');

          writing.delete(itemId);
          // A later amount may be queued, or already on the table waiting to be sent.
          const shownNow = activeRow(get().inventory, itemId);
          const newerEdit = queued.has(itemId) || (shownNow !== null && shownNow.quantity !== job.quantity);
          if (result.ok) {
            if (newerEdit) confirmed.set(itemId, result.data);
            else {
              confirmed.delete(itemId);
              set(state => ({ inventory: upsertInventoryRow(state.inventory, result.data) }));
            }
            refreshAvailability();
          } else if (!newerEdit) {
            const previous = confirmed.get(itemId) ?? null;
            confirmed.delete(itemId);
            set(state => ({
              inventory: previous
                ? upsertInventoryRow(state.inventory, previous)
                : state.inventory.filter(row => !(row.itemId === itemId && row.active)),
            }));
          }
          job.resolvers.forEach(resolver => resolver(result));
        });
      });
    },

    saveInventory: payload => write(() => guarded<WriteResult<InventoryItem>>(async () => {
      const response = await foodApi.updateInventoryItem({ ...payload, quantity: roundQuantity(payload.quantity) });
      const saved = response.data.inventoryItem;
      if (!response.ok || !saved) return failed(response, 'No se pudo guardar el stock.');
      set(state => ({ inventory: upsertInventoryRow(state.inventory, saved) }));
      refreshAvailability();
      return { ok: true, data: saved };
    }, 'No se pudo guardar el stock.')),

    addItem: payload => write(() => guarded<WriteResult<Item>>(async () => {
      const response = await foodApi.addItem(payload);
      const created = response.data.item;
      if (!response.ok || !created) return failed(response, 'No se pudo agregar el alimento.');
      set(state => ({ items: upsertBy(state.items, created, item => item.id === created.id) }));
      refreshAvailability();
      return { ok: true, data: created };
    }, 'No se pudo agregar el alimento.')),

    updateItem: payload => write(() => guarded<WriteResult<Item>>(async () => {
      const response = await foodApi.updateItem(payload);
      const updated = response.data.item;
      if (!response.ok || !updated) return failed(response, 'No se pudo actualizar el alimento.');
      const previousId = response.data.previousItemId || payload.originalId;
      const rename = <TRow extends { itemId: string }>(rows: TRow[]) =>
        previousId === updated.id ? rows : rows.map(row => (row.itemId === previousId ? { ...row, itemId: updated.id } : row));
      set(state => ({
        items: state.items.map(item => (item.id === previousId ? updated : item)),
        inventory: rename(state.inventory),
        itemPrices: rename(state.itemPrices),
        recipeItems: rename(state.recipeItems),
      }));
      refreshAvailability();
      return { ok: true, data: updated };
    }, 'No se pudo actualizar el alimento.')),

    upsertItemPrice: payload => write(() => guarded<WriteResult<ItemPrice>>(async () => {
      const response = await foodApi.upsertItemPrice(payload);
      const saved = response.data.itemPrice;
      if (!response.ok || !saved) return failed(response, 'No se pudo guardar el precio.');
      set(state => ({
        itemPrices: upsertBy(state.itemPrices, saved, price => price.itemId === saved.itemId && price.market === saved.market && price.active),
      }));
      return { ok: true, data: saved };
    }, 'No se pudo guardar el precio.')),

    addRecipeWithItems: payload => write(() => guarded<RecipeWriteResult>(async () => {
      const recipeResponse = await foodApi.addRecipe(payload.recipe);
      const created = recipeResponse.data.recipe;
      if (!recipeResponse.ok || !created) return failed(recipeResponse, 'No se pudo agregar la receta.');
      set(state => ({ recipes: upsertBy(state.recipes, created, recipe => recipe.id === created.id) }));

      const saved: RecipeItem[] = [];
      let failure: RecipeWriteResult | null = null;
      for (const recipeItem of payload.recipeItems) {
        const response = await foodApi.addRecipeItem({ ...recipeItem, recipeId: created.id });
        const row = response.data.recipeItem;
        if (!response.ok || !row) {
          failure = { ...failed(response, 'La receta se creó, pero no se pudieron guardar todos sus ingredientes.'), partialRecipeId: created.id };
          break;
        }
        saved.push(row);
      }
      set(state => ({ recipeItems: [...state.recipeItems, ...saved] }));
      refreshAvailability();
      return failure ?? { ok: true, data: created };
    }, 'No se pudo agregar la receta.')),

    cookRecipe: payload => write(() => guarded<WriteResult<CookRecipeResponseData>>(async () => {
      const response = await foodApi.cookRecipe(payload);
      if (!response.ok) return failed(response, 'No se pudo descontar la receta.');
      set(state => ({ inventory: response.data.inventory.reduce(upsertInventoryRow, state.inventory) }));
      refreshAvailability();
      return { ok: true, data: response.data };
    }, 'No se pudo descontar la receta.')),

    notify: (tone, message) => set(state => ({ toasts: [...state.toasts.slice(-2), { id: ++toastId, tone, message }] })),
    dismissToast: id => set(state => ({ toasts: state.toasts.filter(toast => toast.id !== id) })),

    clearCache: () => {
      try { localStorage.removeItem(CACHE_KEY); } catch { /* storage unavailable */ }
    },
  };
});

function upsertBy<TRow>(rows: TRow[], row: TRow, matches: (candidate: TRow) => boolean) {
  const index = rows.findIndex(matches);
  return index === -1 ? [...rows, row] : rows.map((candidate, position) => (position === index ? row : candidate));
}

function upsertInventoryRow(inventory: InventoryItem[], row: InventoryItem) {
  return upsertBy(inventory, row, candidate => candidate.itemId === row.itemId && candidate.active);
}

// Keep the last answer from the sheet so the table is there the moment the app opens.
let saveTimer: number | undefined;
useStore.subscribe((state, previous) => {
  if (RESOURCE_KEYS.every(key => state[key] === previous[key])) return;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    const current = useStore.getState();
    const snapshot: CacheShape = { data: {}, updatedAt: {} };
    for (const key of RESOURCE_KEYS) {
      if (!current.status[key].loaded) continue;
      (snapshot.data as Record<string, unknown>)[key] = current[key];
      snapshot.updatedAt[key] = current.status[key].updatedAt ?? undefined;
    }
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot)); } catch { /* storage full or unavailable */ }
  }, 400);
});

export const selectSyncing = (state: Store) => RESOURCE_KEYS.some(key => state.status[key].loading);
export const selectLastSync = (state: Store) =>
  RESOURCE_KEYS.reduce<string | null>((latest, key) => {
    const at = state.status[key].updatedAt;
    return at && (!latest || at > latest) ? at : latest;
  }, null);
