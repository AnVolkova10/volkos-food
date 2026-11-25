import { create } from 'zustand';
import { RANDOM_OFF } from '@/domain/randomRecipe';
import type { RandomSettings } from '@/domain/randomRecipe';

// The checks of «Receta al azar», in Ajustes. Like the key, they stay on this device; all start unchecked.
const STORAGE_KEY = 'volkos-food:random-recipe';

function read(): RandomSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<RandomSettings> | null;
    return { withGreengrocer: saved?.withGreengrocer === true, lunchOrDinner: saved?.lunchOrDinner === true, quick: saved?.quick === true };
  } catch {
    return RANDOM_OFF;
  }
}

export const useRandomSettings = create<RandomSettings & { change: (changes: Partial<RandomSettings>) => void }>((set, get) => ({
  ...read(),
  change: changes => {
    const { withGreengrocer, lunchOrDinner, quick } = get();
    const next = { withGreengrocer, lunchOrDinner, quick, ...changes };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* storage unavailable: it lasts while the app is open */ }
    set(next);
  },
}));
