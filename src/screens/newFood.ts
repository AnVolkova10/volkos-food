import { create } from 'zustand';
import type { Item, ItemKind } from '@/types';

// A food created from a recipe without leaving it: what was typed in its finder, and where the food goes once the
// sheet has it. Each request opens a fresh form.
export type NewFoodRequest = { session: number; name: string; kind?: ItemKind; onCreated: (item: Item) => void };

type NewFoodState = {
  request: NewFoodRequest | null;
  ask: (request: Omit<NewFoodRequest, 'session'>) => void;
};

export const useNewFood = create<NewFoodState>(set => ({
  request: null,
  ask: request => set(state => ({ request: { ...request, session: (state.request?.session ?? 0) + 1 } })),
}));
