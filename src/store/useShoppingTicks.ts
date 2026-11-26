import { create } from 'zustand';

// What was ticked in Compras while shopping (Ángela, 25/11): crossed out and nothing else until «Guardar lo comprado».
// The ticks stay on this device even if the app closes or reloads in the middle of the shop; they are not in the sheet.
const STORAGE_KEY = 'volkos-food:shopping-ticks';

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function store(ids: string[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)); } catch { /* storage unavailable: they last while the app is open */ }
}

type ShoppingTicks = {
  ids: string[];
  // Foods being saved by «Guardar lo comprado»: they keep their tick until the sheet answers, so one it refuses is
  // still ticked when it comes back to its bag.
  saving: string[];
  toggle: (itemId: string) => void;
  // Takes these off: a food no longer to buy.
  drop: (itemIds: string[]) => void;
  markSaving: (itemIds: string[]) => void;
  // The sheet answered: saved, the tick goes; refused, it stays.
  settle: (itemId: string, saved: boolean) => void;
};

export const useShoppingTicks = create<ShoppingTicks>((set, get) => ({
  ids: read(),
  saving: [],
  toggle: itemId => {
    const ids = get().ids.includes(itemId) ? get().ids.filter(id => id !== itemId) : [...get().ids, itemId];
    store(ids);
    set({ ids });
  },
  drop: itemIds => {
    if (!itemIds.some(id => get().ids.includes(id))) return;
    const ids = get().ids.filter(id => !itemIds.includes(id));
    store(ids);
    set({ ids });
  },
  markSaving: itemIds => set({ saving: [...new Set([...get().saving, ...itemIds])] }),
  settle: (itemId, saved) => {
    const ids = saved ? get().ids.filter(id => id !== itemId) : get().ids;
    if (saved) store(ids);
    set({ ids, saving: get().saving.filter(id => id !== itemId) });
  },
}));
