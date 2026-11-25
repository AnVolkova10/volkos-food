import { create } from 'zustand';
import { RANDOM_OFF } from '@/domain/randomRecipe';
import type { RandomSettings } from '@/domain/randomRecipe';

// The two checks of «Receta al azar», in Ajustes. Like the key, they stay on this device; both start unchecked.
const STORAGE_KEY = 'volkos-food:random-recipe';

function read(): RandomSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<RandomSettings> | null;
    return { withGreengrocer: saved?.withGreengrocer === true, lunchOrDinner: saved?.lunchOrDinner === true };
  } catch {
    return RANDOM_OFF;
  }
}

export const useRandomSettings = create<RandomSettings & { change: (changes: Partial<RandomSettings>) => void }>((set, get) => ({
  ...read(),
  change: changes => {
    const next = { withGreengrocer: get().withGreengrocer, lunchOrDinner: get().lunchOrDinner, ...changes };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* storage unavailable: it lasts while the app is open */ }
    set(next);
  },
}));
