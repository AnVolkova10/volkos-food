import { create } from 'zustand';
import { buildAvailableRecipes } from '@/domain/availability';
import { consumptionsToSend, runningOutAfterCooking } from '@/domain/cooking';
import { checkKey } from '@/services/appsScriptClient';
import { foodApi } from '@/services/foodApi';
import { DEMO, forgetPrueba } from '@/services/mode';
import { readWriteKey, saveWriteKey } from '@/services/writeKey';
import type {
  ApiResponse,
  AvailableRecipe,
  CookRecipePayload,
  CookRecipeResponseData,
  DataIssue,
  InventoryItem,
  Item,
  ItemPrice,
  DifficultyLevel,
  Recipe,
  RecipeItem,
  RecipeRow,
  SaveItemPayload,
  SaveItemResponseData,
  SaveRecipePayload,
  StockState,
} from '@/types';
import { roundQuantity } from '@/utils/quantity';
import { applySave, readFood, savedRows, writeFood } from './foodRows';
import type { FoodData, FoodRows } from './foodRows';

export type ResourceData = {
  items: Item[];
  inventory: InventoryItem[];
  itemPrices: ItemPrice[];
  recipes: Recipe[];
  recipeItems: RecipeItem[];
  // Computed in the app from the four tabs above; it updates the moment any of them changes.
  availableRecipes: AvailableRecipe[];
};

export type ResourceKey = keyof ResourceData;
type SheetKey = Exclude<ResourceKey, 'availableRecipes'>;

export const RESOURCE_KEYS: ResourceKey[] = ['items', 'inventory', 'availableRecipes', 'recipeItems', 'recipes', 'itemPrices'];
const SHEET_KEYS: SheetKey[] = ['items', 'inventory', 'itemPrices', 'recipes', 'recipeItems'];
const AVAILABILITY_INPUTS: SheetKey[] = ['items', 'inventory', 'recipes', 'recipeItems'];
// Which part of the app a data warning belongs to, by the tab it names.
const KEY_BY_TAB: Record<string, SheetKey> = { Items: 'items', Inventory: 'inventory', ItemPrices: 'itemPrices', Recipes: 'recipes', RecipeItems: 'recipeItems' };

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
// A saved recipe, and its rows when the save sent them.
export type SavedRecipe = { recipe: Recipe; recipeItems: RecipeItem[] | null };
// A saved food as the sheet answered it.
export type SavedItem = SaveItemResponseData & { item: Item };

export type Toast = { id: number; tone: 'ok' | 'error'; message: string };

// Whether this device may see the kitchen: 'asking' while a device with no key and nothing saved waits for the
// first answer, 'locked' once the backend refused its key.
export type Access = 'open' | 'asking' | 'locked';
export type UnlockResult = 'open' | 'wrong' | 'unreachable' | 'unsaved';

export type Store = ResourceData & {
  access: Access;
  status: Record<ResourceKey, ResourceStatus>;
  pendingWrites: number;
  toasts: Toast[];
  // Every tab comes in one request, so loading one part refreshes all of them.
  load: (key: ResourceKey, force?: boolean) => Promise<boolean>;
  loadAll: (force?: boolean) => Promise<void>;
  // Tries a key typed at the door: it stays on the device only if the backend takes it.
  unlock: (key: string) => Promise<UnlockResult>;
  // Shows an amount on the table right away; `setQuantity` must follow to save it.
  showQuantity: (itemId: string, quantity: number) => void;
  setQuantity: (itemId: string, quantity: number) => Promise<WriteResult<InventoryItem>>;
  // For a food followed by state: shows it at once and saves it; a failure puts back what the sheet had.
  setStockState: (itemId: string, state: StockState) => Promise<WriteResult<InventoryItem>>;
  // Creates or edits a food with its stock and its prices, in one request. An edit shows at once; a refusal undoes it.
  saveItem: (payload: SaveItemPayload) => Promise<WriteResult<SavedItem>>;
  // Creates, edits or archives a recipe with all its ingredients, in one request.
  saveRecipe: (payload: SaveRecipePayload) => Promise<WriteResult<SavedRecipe>>;
  cookRecipe: (payload: CookRecipePayload) => Promise<WriteResult<CookRecipeResponseData>>;
  notify: (tone: Toast['tone'], message: string) => void;
  dismissToast: (id: number) => void;
  clearCache: () => void;
};

// v2 since Sprint 4: measured amounts moved to their measure (2,4 packages became 1200 g), so a copy saved before
// would show, and let someone save, amounts in the old unit. v3 since the audit of 19/11: ids, categories and
// recipe fields changed. An old copy is dropped.
const CACHE_KEY = 'volkos-food:cache:v3';
const OLD_CACHE_KEYS = ['volkos-food:cache:v1', 'volkos-food:cache:v2'];
try { OLD_CACHE_KEYS.forEach(key => localStorage.removeItem(key)); } catch { /* storage unavailable */ }

type CacheShape = { data: Partial<Record<SheetKey, unknown[]>>; updatedAt: Partial<Record<ResourceKey, string>> };

function readCache(): CacheShape {
  // A visitor's device never keeps a copy of the real kitchen: the prueba keeps its own (src/demo/browser.ts).
  if (DEMO) {
    try { localStorage.removeItem(CACHE_KEY); } catch { /* storage unavailable */ }
    return { data: {}, updatedAt: {} };
  }
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (!parsed || typeof parsed !== 'object') return { data: {}, updatedAt: {} };
    const { data, updatedAt } = parsed as Partial<CacheShape>;
    const safeData: Partial<Record<SheetKey, unknown[]>> = {};
    for (const key of SHEET_KEYS) if (Array.isArray(data?.[key])) safeData[key] = data[key];
    return { data: safeData, updatedAt: updatedAt ?? {} };
  } catch {
    return { data: {}, updatedAt: {} };
  }
}

const cached = readCache();

// Rows saved before Sprint 4, on this device or by an older backend, lack how a food is followed and its state.
export function normalizeItem(item: Item): Item {
  return { ...item, track: item.track ?? '', container: item.container ?? '', content: item.content ?? null, portion: typeof item.portion === 'number' && item.portion > 0 ? item.portion : null };
}

const OLD_LEVELS: Record<string, DifficultyLevel | null> = { easy: 2, medium: 3, hard: 4, new: null };
const list = (value: string | string[] | undefined) => (Array.isArray(value) ? value : String(value ?? '').split(',')).map(entry => entry.trim()).filter(Boolean);

// The backend answers the level and the occasions as the sheet's text («2», «everyday, sharing»); the app uses a
// number and a list. Words of before the audit are read as their level.
export function normalizeRecipe(recipe: RecipeRow): Recipe {
  const text = String(recipe.difficulty ?? '').trim();
  const level = text in OLD_LEVELS ? OLD_LEVELS[text] : Number(text);
  return {
    ...recipe,
    difficulty: level && [1, 2, 3, 4, 5].includes(level) ? (level as DifficultyLevel) : null,
    occasion: list(recipe.occasion),
    flavor: list(recipe.flavor),
    yieldItemId: recipe.yieldItemId ?? '',
    yieldQuantity: typeof recipe.yieldQuantity === 'number' && Number.isFinite(recipe.yieldQuantity) ? recipe.yieldQuantity : null,
  };
}

export function normalizeInventoryRow(row: InventoryItem): InventoryItem {
  return { ...row, state: row.state ?? '' };
}

const cachedStatus = (key: SheetKey): ResourceStatus => ({
  loading: false,
  loaded: Boolean(cached.data[key]),
  fresh: false,
  error: null,
  issues: [],
  updatedAt: cached.updatedAt[key] ?? null,
});

// What can be cooked is ready when its four tabs are: its status follows theirs.
function availabilityStatus(status: Record<ResourceKey, ResourceStatus>): ResourceStatus {
  const inputs = AVAILABILITY_INPUTS.map(key => status[key]);
  return {
    loading: inputs.some(input => input.loading),
    loaded: inputs.every(input => input.loaded),
    fresh: inputs.every(input => input.fresh),
    error: inputs.find(input => input.error)?.error ?? null,
    issues: [],
    updatedAt: inputs.reduce<string | null>((latest, input) => (input.updatedAt && (!latest || input.updatedAt > latest) ? input.updatedAt : latest), null),
  };
}

const computeAvailability = (data: Pick<ResourceData, SheetKey>) => buildAvailableRecipes(data);

const issue = (code: string, message: string): DataIssue => ({ severity: 'error', code, message });
const firstError = (issues: DataIssue[]) => issues.find(entry => entry.severity === 'error') ?? null;
const activeRow = (inventory: InventoryItem[], itemId: string) => inventory.find(row => row.itemId === itemId && row.active) ?? null;

function splitIssuesByKey(issues: DataIssue[]) {
  const byKey = Object.fromEntries(SHEET_KEYS.map(key => [key, [] as DataIssue[]])) as Record<SheetKey, DataIssue[]>;
  issues.forEach(entry => byKey[KEY_BY_TAB[entry.tab ?? ''] ?? 'items'].push(entry));
  return byKey;
}

// The one request travelling, so screens never ask for the same thing twice.
let inflight: Promise<LoadResult> | null = null;
type LoadResult = 'ok' | 'refused' | 'failed';

const emptyStatus = (): ResourceStatus => ({ loading: false, loaded: false, fresh: false, error: null, issues: [], updatedAt: null });

// Quantity edits show at once. `confirmed` keeps what the sheet last said for
// items with an unsettled edit; `queued` keeps only the latest amount per item.
const confirmed = new Map<string, InventoryItem | null>();
const queued = new Map<string, { quantity: number; resolvers: ((result: WriteResult<InventoryItem>) => void)[] }>();
const writing = new Set<string>();

// State taps show at once. `stateBase` keeps what the sheet last said while a tap is unsettled; `stateTicket` knows
// which tap is the newest, so an older answer never undoes a newer tap.
const stateBase = new Map<string, InventoryItem | null>();
const stateTicket = new Map<string, number>();
let tickets = 0;

// Edits of a food on their way, in the order they were made: what each one changes is already on screen. `base` is
// the food as it was before it, as last known: a refusal puts it back, and a read brings it up to date.
type FoodSave = { from: string; to: string; payload: SaveItemPayload; at: string; base: FoodRows };
const foodSaves: FoodSave[] = [];

// Saves go one at a time from this device; the backend also serialises them with a lock.
let writeTail: Promise<unknown> = Promise.resolve();
let toastId = 0;

export const useStore = create<Store>((set, get) => {
  const setSheetStatus = (patch: Partial<ResourceStatus>) =>
    set(state => ({ status: { ...state.status, ...Object.fromEntries(SHEET_KEYS.map(key => [key, { ...state.status[key], ...patch }])) } }));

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

  // A fresh read must not undo amounts the user just typed, or states just tapped.
  const keepUnsettledQuantities = (serverRows: InventoryItem[]) => {
    let rows = serverRows;
    for (const itemId of confirmed.keys()) {
      const serverRow = activeRow(serverRows, itemId);
      const shown = activeRow(get().inventory, itemId);
      confirmed.set(itemId, serverRow);
      if (shown) rows = upsertInventoryRow(rows, { ...(serverRow ?? shown), quantity: shown.quantity });
    }
    for (const itemId of stateTicket.keys()) {
      const serverRow = activeRow(serverRows, itemId);
      const shown = activeRow(get().inventory, itemId);
      stateBase.set(itemId, serverRow);
      if (shown) rows = upsertInventoryRow(rows, { ...(serverRow ?? shown), state: shown.state });
    }
    return rows;
  };

  // Shows a food's rows. An amount typed on the table, or a state tapped there, that is still on its way stays on
  // screen; what the rows say becomes what the sheet has under it.
  const putFood = (id: string, rows: FoodRows) => {
    const next = rows.item?.id ?? id;
    const shown = activeRow(get().inventory, id);
    let stock = rows.stock;
    if (stock && shown && confirmed.has(next)) { confirmed.set(next, stock); stock = { ...stock, quantity: shown.quantity }; }
    if (stock && shown && stateTicket.has(next)) { stateBase.set(next, stock); stock = { ...stock, state: shown.state }; }
    set(state => writeFood(state, id, { ...rows, stock }));
  };

  // An edit of a food is answered: `truth` is the food as it is now, and the later edits of it still on their way go
  // back on top, as they were shown.
  const settleFoodSave = (save: FoodSave, truth: FoodRows) => {
    foodSaves.splice(foodSaves.indexOf(save), 1);
    let rows = truth;
    let shownAs = save.to;
    for (const later of foodSaves) {
      if (later.from !== shownAs) continue;
      later.base = rows;
      rows = applySave(rows, later.payload, later.at);
      shownAs = later.to;
    }
    putFood(shownAs, rows);
  };

  // A fresh read must not undo the edits of a food still on their way: each goes back on top of what the sheet says,
  // and what the sheet says becomes what a refusal would put back.
  const keepFoodSaves = (data: FoodData) => foodSaves.reduce((current, save) => {
    const id = current.items.some(item => item.id === save.from) ? save.from : save.to;
    save.base = readFood(current, id);
    return writeFood(current, id, applySave(save.base, save.payload, save.at));
  }, data);

  // The backend refused this device's key: nothing of the kitchen stays on screen or saved on the device.
  const lock = () => {
    try { localStorage.removeItem(CACHE_KEY); } catch { /* storage unavailable */ }
    set(state => ({
      access: 'locked',
      items: [], inventory: [], itemPrices: [], recipes: [], recipeItems: [],
      status: { ...state.status, ...Object.fromEntries(SHEET_KEYS.map(key => [key, emptyStatus()])) },
    }));
  };
  // A read that fails for any other reason leaves things as they were; a device still waiting at the door goes in
  // to see the usual error and its retry.
  const stopAsking = () => set(state => (state.access === 'asking' ? { access: 'open' } : {}));

  const loadSheet = (force: boolean): Promise<LoadResult> => {
    if (inflight) return inflight;
    if (!force && SHEET_KEYS.every(key => get().status[key].fresh)) return Promise.resolve('ok');
    setSheetStatus({ loading: true });
    inflight = (async () => {
      try {
        const response = await foodApi.getBootstrap();
        if (!response.ok) {
          if (response.errors.some(entry => entry.code === 'unauthorized')) {
            lock();
            return 'refused';
          }
          setSheetStatus({ loading: false, error: firstError(response.errors) ?? issue('load_failed', 'No pudimos leer la planilla.'), issues: response.errors });
          stopAsking();
          return 'failed';
        }
        const updatedAt = response.meta.timestamp ?? new Date().toISOString();
        const issuesByKey = splitIssuesByKey(response.errors);
        const food = keepFoodSaves({
          items: response.data.items.map(normalizeItem),
          inventory: response.data.inventory.map(normalizeInventoryRow),
          itemPrices: response.data.itemPrices,
          recipeItems: response.data.recipeItems,
        });
        const inventory = keepUnsettledQuantities(food.inventory);
        set(state => ({
          access: 'open',
          items: food.items,
          inventory,
          itemPrices: food.itemPrices,
          recipes: response.data.recipes.map(normalizeRecipe),
          recipeItems: food.recipeItems,
          status: {
            ...state.status,
            ...Object.fromEntries(SHEET_KEYS.map(key => [key, { loading: false, loaded: true, fresh: true, error: null, issues: issuesByKey[key], updatedAt }])),
          },
        }));
        return 'ok';
      } catch {
        setSheetStatus({ loading: false, error: issue('unexpected_frontend_error', 'No pudimos leer la planilla.') });
        stopAsking();
        return 'failed';
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  };

  const initialData = {
    items: ((cached.data.items ?? []) as Item[]).map(normalizeItem),
    inventory: ((cached.data.inventory ?? []) as InventoryItem[]).map(normalizeInventoryRow),
    itemPrices: (cached.data.itemPrices ?? []) as ItemPrice[],
    recipes: ((cached.data.recipes ?? []) as RecipeRow[]).map(normalizeRecipe),
    recipeItems: (cached.data.recipeItems ?? []) as RecipeItem[],
  };
  const initialStatus = Object.fromEntries(SHEET_KEYS.map(key => [key, cachedStatus(key)])) as Record<ResourceKey, ResourceStatus>;
  initialStatus.availableRecipes = availabilityStatus(initialStatus);

  return {
    ...initialData,
    // A device with no key and nothing saved knocks first; one with a saved copy opens with it, as always.
    // A visitor goes straight into the prueba, which needs no key.
    access: !DEMO && !readWriteKey() && SHEET_KEYS.every(key => !cached.data[key]) ? 'asking' : 'open',
    availableRecipes: computeAvailability(initialData),
    status: initialStatus,
    pendingWrites: 0,
    toasts: [],

    load: async (_key, force = false) => (await loadSheet(force)) === 'ok',

    loadAll: async (force = false) => {
      await loadSheet(force);
    },

    unlock: async key => {
      // From the prueba: the real sheet checks the key, and the page reloads into the app (Gate.tsx).
      if (DEMO) {
        const result = await checkKey(key);
        if (result !== 'open') return result;
        // Some private windows take it without keeping it: read it back.
        if (!saveWriteKey(key) || readWriteKey() !== key.trim()) return 'unsaved';
        forgetPrueba();
        return 'open';
      }
      // A read sent before the key was typed would answer for the old key: let it finish, then ask again.
      if (inflight) await inflight;
      saveWriteKey(key);
      const result = await loadSheet(true);
      if (result === 'ok') return 'open';
      if (result === 'failed') return 'unreachable';
      saveWriteKey('');
      return 'wrong';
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
        ...(shown ?? { itemId, dueDate: '', notes: '', active: true, state: '' }),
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
        const current = activeRow(get().inventory, itemId) ?? { itemId, quantity, dueDate: '', notes: '', updatedAt: '', active: true, state: '' as const };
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
          // The date and notes sent back must come from a read made during this visit; the backend writes
          // them only if they differ from the sheet.
          if (!get().status.inventory.fresh) await get().load('inventory');
          const job = queued.get(itemId);
          queued.delete(itemId);
          if (!job) return;
          writing.add(itemId);
          const result = await guarded<WriteResult<InventoryItem>>(async () => {
            if (!get().status.inventory.fresh) return { ok: false, error: issue('stale_inventory', 'No pudimos confirmar el stock actual. Reintentá cuando vuelva la conexión.') };
            const base = confirmed.get(itemId) ?? null;
            const response = await foodApi.updateInventoryItem({
              itemId, quantity: job.quantity, dueDate: base?.dueDate ?? '', active: true,
            });
            const saved = response.data.inventoryItem;
            return response.ok && saved ? { ok: true, data: normalizeInventoryRow(saved) } : failed(response, 'No se pudo guardar la cantidad.');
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

    setStockState: (itemId, stockState) => {
      const shown = activeRow(get().inventory, itemId);
      if (!stateTicket.has(itemId)) stateBase.set(itemId, shown);
      const ticket = ++tickets;
      stateTicket.set(itemId, ticket);
      const optimistic: InventoryItem = {
        ...(shown ?? { itemId, quantity: 0, dueDate: '', notes: '', active: true }),
        state: stockState,
        updatedAt: new Date().toISOString(),
      };
      set(state => ({ inventory: upsertInventoryRow(state.inventory, optimistic) }));
      return write(async () => {
        const result = await guarded<WriteResult<InventoryItem>>(async () => {
          const response = await foodApi.updateInventoryItem({ itemId, state: stockState });
          const saved = response.data.inventoryItem;
          return response.ok && saved ? { ok: true, data: normalizeInventoryRow(saved) } : failed(response, 'No se pudo guardar el estado.');
        }, 'No se pudo guardar el estado.');
        const newest = stateTicket.get(itemId) === ticket;
        if (result.ok && !newest) stateBase.set(itemId, result.data);
        if (newest) {
          const back = result.ok ? result.data : stateBase.get(itemId) ?? null;
          stateTicket.delete(itemId);
          stateBase.delete(itemId);
          set(state => ({
            inventory: back ? upsertInventoryRow(state.inventory, back) : state.inventory.filter(row => !(row.itemId === itemId && row.active)),
          }));
        }
        return result;
      });
    },

    // The backend checks everything before writing: either the whole food is saved or nothing is. An edit shows at
    // once, before the sheet answers (Ángela, 25/11: the panel closes and it saves on its own); a new food waits.
    saveItem: payload => {
      let save: FoodSave | null = null;
      if (payload.originalId !== undefined) {
        const at = new Date().toISOString();
        const base = readFood(get(), payload.originalId);
        const next = applySave(base, payload, at);
        save = { from: payload.originalId, to: next.item?.id ?? payload.originalId, payload, at, base };
        foodSaves.push(save);
        putFood(save.from, next);
      }
      return write(async () => {
        const result = await guarded<WriteResult<SavedItem>>(async () => {
          const response = await foodApi.saveItem(payload);
          const item = response.data.item ? normalizeItem(response.data.item) : null;
          if (!response.ok || !item) return failed(response, 'No se pudo guardar el alimento.');
          const stock = response.data.inventoryItem;
          return { ok: true, data: { ...response.data, item, inventoryItem: stock && normalizeInventoryRow(stock) } };
        }, 'No se pudo guardar el alimento.');
        if (save) settleFoodSave(save, result.ok ? savedRows(save.base, result.data) : save.base);
        else if (result.ok) putFood(result.data.item.id, savedRows(readFood(get(), result.data.item.id), result.data));
        return result;
      });
    },

    // The backend checks everything before writing: either the whole recipe is saved or nothing is.
    saveRecipe: payload => write(() => guarded<WriteResult<SavedRecipe>>(async () => {
      const response = await foodApi.saveRecipe(payload);
      const recipe = response.data.recipe ? normalizeRecipe(response.data.recipe) : null;
      if (!response.ok || !recipe) return failed(response, 'No se pudo guardar la receta.');
      const rows = response.data.recipeItems;
      set(state => ({
        recipes: upsertBy(state.recipes, recipe, candidate => candidate.id === recipe.id),
        ...(rows ? { recipeItems: [...state.recipeItems.filter(row => row.recipeId !== recipe.id), ...rows] } : {}),
      }));
      return { ok: true, data: { recipe, recipeItems: rows } };
    }, 'No se pudo guardar la receta.')),

    // The cook panel decided what is deducted; the backend checks the stock and applies exactly that.
    // Since backend 25 it also adds what the recipe leaves to keep, in the same request.
    cookRecipe: payload => write(() => guarded<WriteResult<CookRecipeResponseData>>(async () => {
      const consumptions = consumptionsToSend(payload.consumptionOverrides ?? []);
      const produced = payload.produced ?? [];
      if (consumptions.length === 0 && produced.length === 0) return { ok: true, data: { recipeId: payload.recipeId, inventory: [], lowStockWarnings: [] } };
      const response = await foodApi.consumeInventory({ recipeId: payload.recipeId, consumptions, ...(produced.length > 0 ? { produced } : {}) });
      if (!response.ok) return failed(response, 'No se pudo descontar la receta.');
      const changed = response.data.inventory.map(normalizeInventoryRow);
      set(state => ({ inventory: changed.reduce(upsertInventoryRow, state.inventory) }));
      return { ok: true, data: { recipeId: payload.recipeId, inventory: changed, lowStockWarnings: runningOutAfterCooking(get().items, changed) } };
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

// What can be cooked follows its four tabs: any change to them recomputes it, at once.
useStore.subscribe((state, previous) => {
  const dataChanged = AVAILABILITY_INPUTS.some(key => state[key] !== previous[key]);
  const statusChanged = AVAILABILITY_INPUTS.some(key => state.status[key] !== previous.status[key]);
  if (!dataChanged && !statusChanged) return;
  useStore.setState({
    ...(dataChanged ? { availableRecipes: computeAvailability(state) } : {}),
    status: { ...state.status, availableRecipes: availabilityStatus(state.status) },
  });
});

// Keep the last answer from the sheet so the table is there the moment the app opens.
let saveTimer: number | undefined;
useStore.subscribe((state, previous) => {
  if (DEMO || SHEET_KEYS.every(key => state[key] === previous[key])) return;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    const current = useStore.getState();
    const snapshot: CacheShape = { data: {}, updatedAt: {} };
    for (const key of SHEET_KEYS) {
      if (!current.status[key].loaded) continue;
      snapshot.data[key] = current[key];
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
