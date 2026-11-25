import type {
  BootstrapResponseData,
  ConsumeInventoryPayload,
  ConsumeInventoryResponseData,
  SaveItemPayload,
  SaveItemResponseData,
  SaveRecipePayload,
  SaveRecipeResponseData,
  UpdateInventoryItemPayload,
  UpdateInventoryItemResponseData,
} from '@/types';
import { requestAppsScript } from './appsScriptClient';

// Everything the app shows, in one request. What can be cooked is computed in the app (src/domain/availability.ts).
export function getBootstrap() {
  return requestAppsScript<BootstrapResponseData>({
    action: 'getBootstrap',
    fallbackData: { items: [], inventory: [], itemPrices: [], recipes: [], recipeItems: [] },
  });
}

export function updateInventoryItem(payload: UpdateInventoryItemPayload) {
  return requestAppsScript<UpdateInventoryItemResponseData, UpdateInventoryItemPayload>({
    action: 'updateInventoryItem',
    method: 'POST',
    payload,
    fallbackData: { inventoryItem: null },
  });
}

// A food with its stock and its prices in one request: create or edit (version 24).
export function saveItem(payload: SaveItemPayload) {
  return requestAppsScript<SaveItemResponseData, SaveItemPayload>({
    action: 'saveItem',
    method: 'POST',
    payload,
    fallbackData: { item: null, previousItemId: payload.originalId ?? '', inventoryItem: null, itemPrices: [] },
  });
}

// A recipe with all its ingredients in one request: create, edit or archive (version 18).
export function saveRecipe(payload: SaveRecipePayload) {
  return requestAppsScript<SaveRecipeResponseData, SaveRecipePayload>({
    action: 'saveRecipe',
    method: 'POST',
    payload,
    fallbackData: { recipe: null, recipeItems: null },
  });
}

// The app decides what cooking deducts; the backend checks the stock and applies it.
export function consumeInventory(payload: ConsumeInventoryPayload) {
  return requestAppsScript<ConsumeInventoryResponseData, ConsumeInventoryPayload>({
    action: 'consumeInventory',
    method: 'POST',
    payload,
    fallbackData: { recipeId: payload.recipeId, inventory: [] },
  });
}

export const foodApi = {
  getBootstrap,
  saveItem,
  saveRecipe,
  updateInventoryItem,
  consumeInventory,
};
