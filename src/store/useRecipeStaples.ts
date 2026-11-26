import { create } from 'zustand';

// The foods kept at hand in the recipe form, small, above its finder, to put them in with a tap (Ángela, 25/11: salt,
// oil and garlic; the utensils are few and easy to find in «Utensilios»). Like the key, they stay on this device, and
// they change in Ajustes.
const STORAGE_KEY = 'volkos-food:recipe-staples';
export const DEFAULT_STAPLES = ['salt', 'oil', 'garlic'];

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return Array.isArray(saved) && saved.every(id => typeof id === 'string') ? saved : DEFAULT_STAPLES;
  } catch {
    return DEFAULT_STAPLES;
  }
}

export const useRecipeStaples = create<{ ids: string[]; change: (ids: string[]) => void }>(set => ({
  ids: read(),
  change: ids => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)); } catch { /* storage unavailable: it lasts while the app is open */ }
    set({ ids });
  },
}));
