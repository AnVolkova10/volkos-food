// What was typed in a food's edit whose save the sheet refused (Ángela, 25/11: if it fails, the panel opens again with
// what was written). It waits here, by the food's id, until that food's editor opens and takes it back.
import { create } from 'zustand';
import type { ItemFormValues } from './itemFormModel';

export type ItemDraft = {
  values: ItemFormValues;
  // What the form had opened with: saving the draft again sends what changed since then.
  baseline: ItemFormValues;
  message: string;
};

type Drafts = {
  drafts: Record<string, ItemDraft>;
  keep: (itemId: string, draft: ItemDraft) => void;
  take: (itemId: string) => ItemDraft | null;
};

export const useItemDrafts = create<Drafts>((set, get) => ({
  drafts: {},
  keep: (itemId, draft) => set(state => ({ drafts: { ...state.drafts, [itemId]: draft } })),
  take: itemId => {
    const draft = get().drafts[itemId] ?? null;
    if (draft) set(state => ({ drafts: Object.fromEntries(Object.entries(state.drafts).filter(([id]) => id !== itemId)) }));
    return draft;
  },
}));
