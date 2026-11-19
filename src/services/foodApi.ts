import type {
  AddItemPayload,
  AddItemResponseData,
  BootstrapResponseData,
  ConsumeInventoryPayload,
  ConsumeInventoryResponseData,
  SaveRecipePayload,
  SaveRecipeResponseData,
  UpdateItemPayload,
  UpdateItemResponseData,
  UpsertItemPricePayload,
  UpsertItemPriceResponseData,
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

export function addItem(payload: AddItemPayload) {
  return requestAppsScript<AddItemResponseData, AddItemPayload>({
    action: 'addItem',
    method: 'POST',
    payload,
    fallbackData: { item: null },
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

export function updateItem(payload: UpdateItemPayload) {
  return requestAppsScript<UpdateItemResponseData, UpdateItemPayload>({
    action: 'updateItem',
    method: 'POST',
    payload,
    fallbackData: { item: null, previousItemId: payload.originalId },
  });
}

export function upsertItemPrice(payload: UpsertItemPricePayload) {
  return requestAppsScript<UpsertItemPriceResponseData, UpsertItemPricePayload>({
    action: 'upsertItemPrice',
    method: 'POST',
    payload,
    fallbackData: { itemPrice: null },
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
  addItem,
  saveRecipe,
  updateItem,
  upsertItemPrice,
  updateInventoryItem,
  consumeInventory,
};
