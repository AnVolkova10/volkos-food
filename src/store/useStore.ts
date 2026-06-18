import { create } from 'zustand';
import { foodApi } from '@/services/foodApi';
import type { DataIssue, Store } from '@/types';

export const useStore = create<Store>((set, get) => ({
  items: [],
  inventory: [],
  isLoading: false,
  isLoadingItems: false,
  isLoadingInventory: false,
  isSaving: false,
  error: null,
  dataIssues: [],
  lastUpdatedAt: null,
  hasLoadedItems: false,
  hasLoadedInventory: false,

  loadItems: async () => {
    if (get().isLoadingItems) {
      return;
    }

    set({
      isLoading: true,
      isLoadingItems: true,
      error: null,
    });

    try {
      const response = await foodApi.getItems();
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;

      set((state) => ({
        items: response.ok ? response.data.items : state.items,
        isLoading: state.isLoadingInventory,
        isLoadingItems: false,
        error: response.ok ? null : firstError,
        dataIssues: response.errors,
        lastUpdatedAt: response.meta.timestamp ?? new Date().toISOString(),
        hasLoadedItems: true,
      }));
    } catch {
      const unexpectedError: DataIssue = {
        severity: 'error',
        code: 'unexpected_frontend_error',
        message: 'No se pudo cargar Items por un error inesperado del frontend.',
      };

      set({
        isLoading: get().isLoadingInventory,
        isLoadingItems: false,
        error: unexpectedError,
        dataIssues: [unexpectedError],
        lastUpdatedAt: new Date().toISOString(),
        hasLoadedItems: true,
      });
    }
  },

  loadInventory: async () => {
    if (get().isLoadingInventory) {
      return;
    }

    set({
      isLoading: true,
      isLoadingInventory: true,
      error: null,
    });

    try {
      const response = await foodApi.getInventory();
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;

      set((state) => ({
        inventory: response.ok ? response.data.inventory : state.inventory,
        isLoading: state.isLoadingItems,
        isLoadingInventory: false,
        error: response.ok ? null : firstError,
        dataIssues: response.errors,
        lastUpdatedAt: response.meta.timestamp ?? new Date().toISOString(),
        hasLoadedInventory: true,
      }));
    } catch {
      const unexpectedError: DataIssue = {
        severity: 'error',
        code: 'unexpected_frontend_error',
        message: 'No se pudo cargar Inventory por un error inesperado del frontend.',
      };

      set({
        isLoading: get().isLoadingItems,
        isLoadingInventory: false,
        error: unexpectedError,
        dataIssues: [unexpectedError],
        lastUpdatedAt: new Date().toISOString(),
        hasLoadedInventory: true,
      });
    }
  },

  clearError: () => {
    set({
      error: null,
    });
  },
}));
