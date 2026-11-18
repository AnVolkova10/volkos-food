import type {
  AddItemPayload,
  AddItemResponseData,
  AddRecipeItemPayload,
  AddRecipeItemResponseData,
  AddRecipePayload,
  AddRecipeResponseData,
  BootstrapResponseData,
  ConsumeInventoryPayload,
  ConsumeInventoryResponseData,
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

export function addRecipe(payload: AddRecipePayload) {
  return requestAppsScript<AddRecipeResponseData, AddRecipePayload>({
    action: 'addRecipe',
    method: 'POST',
    payload,
    fallbackData: { recipe: null },
  });
}

export function addRecipeItem(payload: AddRecipeItemPayload) {
  return requestAppsScript<AddRecipeItemResponseData, AddRecipeItemPayload>({
    action: 'addRecipeItem',
    method: 'POST',
    payload,
    fallbackData: { recipeItem: null },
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
  addRecipe,
  addRecipeItem,
  updateItem,
  upsertItemPrice,
  updateInventoryItem,
  consumeInventory,
};
