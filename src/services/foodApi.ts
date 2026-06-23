import type {
  AddItemPayload,
  AddItemResponseData,
  AddRecipeItemPayload,
  AddRecipeItemResponseData,
  AddRecipePayload,
  AddRecipeResponseData,
  AvailableRecipesResponseData,
  CookRecipePayload,
  CookRecipeResponseData,
  InventoryResponseData,
  ItemPricesResponseData,
  ItemsResponseData,
  RecipeItemsResponseData,
  RecipesResponseData,
  UpdateItemPayload,
  UpdateItemResponseData,
  UpsertItemPricePayload,
  UpsertItemPriceResponseData,
  UpdateInventoryItemPayload,
  UpdateInventoryItemResponseData,
} from '@/types';
import { requestAppsScript } from './appsScriptClient';

export function getItems() {
  return requestAppsScript<ItemsResponseData>({
    action: 'getItems',
    fallbackData: { items: [] },
  });
}

export function getInventory() {
  return requestAppsScript<InventoryResponseData>({
    action: 'getInventory',
    fallbackData: { inventory: [] },
  });
}

export function getItemPrices() {
  return requestAppsScript<ItemPricesResponseData>({
    action: 'getItemPrices',
    fallbackData: { itemPrices: [] },
  });
}

export function getRecipes() {
  return requestAppsScript<RecipesResponseData>({
    action: 'getRecipes',
    fallbackData: { recipes: [] },
  });
}

export function getRecipeItems() {
  return requestAppsScript<RecipeItemsResponseData>({
    action: 'getRecipeItems',
    fallbackData: { recipeItems: [] },
  });
}

export function getAvailableRecipes() {
  return requestAppsScript<AvailableRecipesResponseData>({
    action: 'getAvailableRecipes',
    fallbackData: { availableRecipes: [] },
  });
}

export function updateInventoryItem(payload: UpdateInventoryItemPayload) {
  return requestAppsScript<
    UpdateInventoryItemResponseData,
    UpdateInventoryItemPayload
  >({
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
  return requestAppsScript<
    AddRecipeItemResponseData,
    AddRecipeItemPayload
  >({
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
  return requestAppsScript<
    UpsertItemPriceResponseData,
    UpsertItemPricePayload
  >({
    action: 'upsertItemPrice',
    method: 'POST',
    payload,
    fallbackData: { itemPrice: null },
  });
}

export function cookRecipe(payload: CookRecipePayload) {
  return requestAppsScript<CookRecipeResponseData, CookRecipePayload>({
    action: 'cookRecipe',
    method: 'POST',
    payload,
    fallbackData: {
      recipeId: payload.recipeId,
      inventory: [],
      lowStockWarnings: [],
    },
  });
}

export const foodApi = {
  getItems,
  getInventory,
  getItemPrices,
  getRecipes,
  getRecipeItems,
  getAvailableRecipes,
  addItem,
  addRecipe,
  addRecipeItem,
  updateItem,
  upsertItemPrice,
  updateInventoryItem,
  cookRecipe,
};
