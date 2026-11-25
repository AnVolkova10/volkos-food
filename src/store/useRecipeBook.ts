import { create } from 'zustand';
import type { RecipeGroup } from '@/consts';
import { NO_FILTERS } from '@/domain/recipeFinder';
import type { RecipeFilters, RecipeOrder } from '@/domain/recipeFinder';

// How the recipe book is being looked at. It lasts while the app is open, so opening a recipe and coming back keeps
// the search, the group, the filters and the order.
type RecipeBook = {
  search: string;
  group: 'all' | RecipeGroup;
  filters: RecipeFilters;
  // The orders that are on; they combine (src/domain/recipeFinder.ts). «Según la hora» to begin with.
  orders: RecipeOrder[];
  filtersOpen: boolean;
  change: (changes: Partial<Pick<RecipeBook, 'search' | 'group' | 'filters' | 'orders' | 'filtersOpen'>>) => void;
  // «Ver todas»: every recipe again, in the same order.
  showAll: () => void;
};

export const useRecipeBook = create<RecipeBook>(set => ({
  search: '',
  group: 'all',
  filters: NO_FILTERS,
  orders: ['hour'],
  filtersOpen: false,
  change: changes => set(changes),
  showAll: () => set({ search: '', group: 'all', filters: NO_FILTERS }),
}));
