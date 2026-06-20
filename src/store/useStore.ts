import { create } from 'zustand';
import { foodApi } from '@/services/foodApi';
import type { DataIssue, InventoryItem, Item, ItemPrice, Store } from '@/types';

export const useStore = create<Store>((set, get) => ({
  items: [],
  inventory: [],
  itemPrices: [],
  recipes: [],
  recipeItems: [],
  availableRecipes: [],
  isLoadingItems: false,
  isLoadingInventory: false,
  isLoadingItemPrices: false,
  isLoadingRecipes: false,
  isLoadingRecipeItems: false,
  isLoadingAvailableRecipes: false,
  isSaving: false,
  error: null,
  dataIssues: [],
  lastUpdatedAt: null,
  hasLoadedItems: false,
  hasLoadedInventory: false,
  hasLoadedItemPrices: false,
  hasLoadedRecipes: false,
  hasLoadedRecipeItems: false,
  hasLoadedAvailableRecipes: false,

  loadItems: async () => {
    if (get().isLoadingItems) {
      return;
    }

    set({
      isLoadingItems: true,
      error: null,
    });

    try {
      const response = await foodApi.getItems();
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;

      set((state) => ({
        items: response.ok ? response.data.items : state.items,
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
      isLoadingInventory: true,
      error: null,
    });

    try {
      const response = await foodApi.getInventory();
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;

      set((state) => ({
        inventory: response.ok ? response.data.inventory : state.inventory,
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
        isLoadingInventory: false,
        error: unexpectedError,
        dataIssues: [unexpectedError],
        lastUpdatedAt: new Date().toISOString(),
        hasLoadedInventory: true,
      });
    }
  },

  loadItemPrices: async () => {
    if (get().isLoadingItemPrices) {
      return;
    }

    set({
      isLoadingItemPrices: true,
      error: null,
    });

    try {
      const response = await foodApi.getItemPrices();
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;

      set((state) => ({
        itemPrices: response.ok ? response.data.itemPrices : state.itemPrices,
        isLoadingItemPrices: false,
        error: response.ok ? null : firstError,
        dataIssues: response.errors,
        lastUpdatedAt: response.meta.timestamp ?? new Date().toISOString(),
        hasLoadedItemPrices: true,
      }));
    } catch {
      const unexpectedError: DataIssue = {
        severity: 'error',
        code: 'unexpected_frontend_error',
        message: 'No se pudo cargar ItemPrices por un error inesperado del frontend.',
      };

      set({
        isLoadingItemPrices: false,
        error: unexpectedError,
        dataIssues: [unexpectedError],
        lastUpdatedAt: new Date().toISOString(),
        hasLoadedItemPrices: true,
      });
    }
  },

  loadRecipes: async () => {
    if (get().isLoadingRecipes) {
      return;
    }

    set({
      isLoadingRecipes: true,
      error: null,
    });

    try {
      const response = await foodApi.getRecipes();
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;

      set((state) => ({
        recipes: response.ok ? response.data.recipes : state.recipes,
        isLoadingRecipes: false,
        error: response.ok ? null : firstError,
        dataIssues: response.errors,
        lastUpdatedAt: response.meta.timestamp ?? new Date().toISOString(),
        hasLoadedRecipes: true,
      }));
    } catch {
      const unexpectedError: DataIssue = {
        severity: 'error',
        code: 'unexpected_frontend_error',
        message: 'No se pudo cargar Recipes por un error inesperado del frontend.',
      };

      set({
        isLoadingRecipes: false,
        error: unexpectedError,
        dataIssues: [unexpectedError],
        lastUpdatedAt: new Date().toISOString(),
        hasLoadedRecipes: true,
      });
    }
  },

  loadRecipeItems: async () => {
    if (get().isLoadingRecipeItems) {
      return;
    }

    set({
      isLoadingRecipeItems: true,
      error: null,
    });

    try {
      const response = await foodApi.getRecipeItems();
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;

      set((state) => ({
        recipeItems: response.ok ? response.data.recipeItems : state.recipeItems,
        isLoadingRecipeItems: false,
        error: response.ok ? null : firstError,
        dataIssues: response.errors,
        lastUpdatedAt: response.meta.timestamp ?? new Date().toISOString(),
        hasLoadedRecipeItems: true,
      }));
    } catch {
      const unexpectedError: DataIssue = {
        severity: 'error',
        code: 'unexpected_frontend_error',
        message: 'No se pudo cargar RecipeItems por un error inesperado del frontend.',
      };

      set({
        isLoadingRecipeItems: false,
        error: unexpectedError,
        dataIssues: [unexpectedError],
        lastUpdatedAt: new Date().toISOString(),
        hasLoadedRecipeItems: true,
      });
    }
  },

  loadAvailableRecipes: async () => {
    if (get().isLoadingAvailableRecipes) {
      return;
    }

    set({
      isLoadingAvailableRecipes: true,
      error: null,
    });

    try {
      const response = await foodApi.getAvailableRecipes();
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;

      set((state) => ({
        availableRecipes: response.ok
          ? response.data.availableRecipes
          : state.availableRecipes,
        isLoadingAvailableRecipes: false,
        error: response.ok ? null : firstError,
        dataIssues: response.errors,
        lastUpdatedAt: response.meta.timestamp ?? new Date().toISOString(),
        hasLoadedAvailableRecipes: true,
      }));
    } catch {
      const unexpectedError: DataIssue = {
        severity: 'error',
        code: 'unexpected_frontend_error',
        message: 'No se pudo calcular recetas disponibles por un error inesperado del frontend.',
      };

      set({
        isLoadingAvailableRecipes: false,
        error: unexpectedError,
        dataIssues: [unexpectedError],
        lastUpdatedAt: new Date().toISOString(),
        hasLoadedAvailableRecipes: true,
      });
    }
  },

  addItem: async (payload) => {
    if (get().isSaving) {
      return null;
    }

    set({
      isSaving: true,
      error: null,
    });

    try {
      const response = await foodApi.addItem(payload);
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;
      const createdItem = response.data.item;

      set((state) => ({
        items: response.ok && createdItem
          ? upsertItem(state.items, createdItem)
          : state.items,
        isSaving: false,
        error: response.ok ? null : firstError,
        dataIssues: response.errors,
        lastUpdatedAt: response.meta.timestamp ?? new Date().toISOString(),
        hasLoadedItems: true,
      }));

      if (response.ok && createdItem && get().hasLoadedAvailableRecipes) {
        void get().loadAvailableRecipes();
      }

      return response.ok ? createdItem : null;
    } catch {
      const unexpectedError: DataIssue = {
        severity: 'error',
        code: 'unexpected_frontend_error',
        message: 'No se pudo agregar el item por un error inesperado del frontend.',
      };

      set({
        isSaving: false,
        error: unexpectedError,
        dataIssues: [unexpectedError],
        lastUpdatedAt: new Date().toISOString(),
      });

      return null;
    }
  },

  upsertItemPrice: async (payload) => {
    if (get().isSaving) {
      return null;
    }

    set({
      isSaving: true,
      error: null,
    });

    try {
      const response = await foodApi.upsertItemPrice(payload);
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;
      const itemPrice = response.data.itemPrice;

      set((state) => ({
        itemPrices: response.ok && itemPrice
          ? upsertItemPriceRow(state.itemPrices, itemPrice)
          : state.itemPrices,
        isSaving: false,
        error: response.ok ? null : firstError,
        dataIssues: response.errors,
        lastUpdatedAt: response.meta.timestamp ?? new Date().toISOString(),
        hasLoadedItemPrices: true,
      }));

      return response.ok ? itemPrice : null;
    } catch {
      const unexpectedError: DataIssue = {
        severity: 'error',
        code: 'unexpected_frontend_error',
        message: 'No se pudo guardar ItemPrices por un error inesperado del frontend.',
      };

      set({
        isSaving: false,
        error: unexpectedError,
        dataIssues: [unexpectedError],
        lastUpdatedAt: new Date().toISOString(),
      });

      return null;
    }
  },

  updateInventoryItem: async (payload) => {
    if (get().isSaving) {
      return;
    }

    set({
      isSaving: true,
      error: null,
    });

    try {
      const response = await foodApi.updateInventoryItem(payload);
      const firstError = response.errors.find((issue) => issue.severity === 'error') ?? null;
      const updatedInventoryItem = response.data.inventoryItem;

      set((state) => ({
        inventory: response.ok && updatedInventoryItem
          ? upsertInventoryItem(state.inventory, updatedInventoryItem)
          : state.inventory,
        isSaving: false,
        error: response.ok ? null : firstError,
        dataIssues: response.errors,
        lastUpdatedAt: response.meta.timestamp ?? new Date().toISOString(),
        hasLoadedInventory: true,
      }));

      if (response.ok && get().hasLoadedAvailableRecipes) {
        void get().loadAvailableRecipes();
      }
    } catch {
      const unexpectedError: DataIssue = {
        severity: 'error',
        code: 'unexpected_frontend_error',
        message: 'No se pudo actualizar Inventory por un error inesperado del frontend.',
      };

      set({
        isSaving: false,
        error: unexpectedError,
        dataIssues: [unexpectedError],
        lastUpdatedAt: new Date().toISOString(),
      });
    }
  },

  clearError: () => {
    set({
      error: null,
    });
  },
}));

function upsertItem(items: Item[], createdItem: Item) {
  const existingIndex = items.findIndex((item) => item.id === createdItem.id);

  if (existingIndex === -1) {
    return [...items, createdItem];
  }

  return items.map((item, index) =>
    index === existingIndex ? createdItem : item,
  );
}

function upsertInventoryItem(
  inventory: InventoryItem[],
  updatedInventoryItem: InventoryItem,
) {
  const existingIndex = inventory.findIndex(
    (inventoryItem) => inventoryItem.itemId === updatedInventoryItem.itemId
      && inventoryItem.active,
  );

  if (existingIndex === -1) {
    return [...inventory, updatedInventoryItem];
  }

  return inventory.map((inventoryItem, index) =>
    index === existingIndex ? updatedInventoryItem : inventoryItem,
  );
}

function upsertItemPriceRow(itemPrices: ItemPrice[], itemPrice: ItemPrice) {
  const existingIndex = itemPrices.findIndex(
    (currentItemPrice) =>
      currentItemPrice.itemId === itemPrice.itemId
      && currentItemPrice.market === itemPrice.market
      && currentItemPrice.active,
  );

  if (existingIndex === -1) {
    return [...itemPrices, itemPrice];
  }

  return itemPrices.map((currentItemPrice, index) =>
    index === existingIndex ? itemPrice : currentItemPrice,
  );
}
