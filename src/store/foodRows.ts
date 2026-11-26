// The rows of one food as the app keeps them: its catalogue row, its active stock row and its active prices. A save of
// a food (saveItem, version 24) changes them together: this is how its effect is shown before the sheet answers, how
// the answer replaces it, and how it is undone if the sheet refuses it.
import type { AddItemPayload, InventoryItem, Item, ItemPrice, Recipe, RecipeItem, SaveItemPayload, SaveItemResponseData } from '@/types';

// `recipes`, when there, for what a recipe leaves to keep (backend 25): it names a food by its id too.
export type FoodData = { items: Item[]; inventory: InventoryItem[]; itemPrices: ItemPrice[]; recipeItems: RecipeItem[]; recipes?: Recipe[] };
export type FoodRows = { item: Item | null; stock: InventoryItem | null; prices: ItemPrice[] };

const ITEM_DEFAULTS = { market: [], storage: '', diet: [], low: 0, notes: '', active: true, track: '', container: '', content: null, portion: null } as const;

const sameMarket = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function readFood(data: FoodData, id: string): FoodRows {
  return {
    item: data.items.find(item => item.id === id) ?? null,
    stock: data.inventory.find(row => row.itemId === id && row.active) ?? null,
    prices: data.itemPrices.filter(price => price.itemId === id && price.active),
  };
}

// Puts `rows` in place of the food that has the id `id` now, each row where it was. A food whose id changes takes its
// recipe rows, and any other row still under the old id, along, as the sheet does.
export function writeFood(data: FoodData, id: string, rows: FoodRows): FoodData {
  const next = rows.item?.id ?? id;
  const rename = <TRow extends { itemId: string }>(list: TRow[]) =>
    (next === id ? list : list.map(row => (row.itemId === id ? { ...row, itemId: next } : row)));

  const itemAt = data.items.findIndex(item => item.id === id);
  const items = rows.item
    ? (itemAt === -1 ? [...data.items, rows.item] : data.items.map((item, at) => (at === itemAt ? rows.item as Item : item)))
    : data.items.filter((_, at) => at !== itemAt);

  let inventory = rename(data.inventory);
  const stockAt = inventory.findIndex(row => row.itemId === next && row.active);
  if (rows.stock) {
    const stock = { ...rows.stock, itemId: next };
    inventory = stockAt === -1 ? [...inventory, stock] : inventory.map((row, at) => (at === stockAt ? stock : row));
  } else if (stockAt !== -1) {
    inventory = inventory.filter((_, at) => at !== stockAt);
  }

  // Each price keeps its place when its market was there; a new market goes at the end, a missing one leaves.
  const wanted = rows.prices.map(price => ({ ...price, itemId: next }));
  const placed = new Set<ItemPrice>();
  const kept = rename(data.itemPrices).flatMap(price => {
    if (price.itemId !== next || !price.active) return [price];
    const replacement = wanted.find(candidate => !placed.has(candidate) && sameMarket(candidate.market, price.market));
    if (!replacement) return [];
    placed.add(replacement);
    return [replacement];
  });

  // A recipe that leaves this food to keep follows its new id, as the sheet does.
  const recipes = data.recipes && next !== id
    ? data.recipes.map(recipe => (recipe.yieldItemId === id ? { ...recipe, yieldItemId: next } : recipe))
    : data.recipes;

  return {
    items, inventory, itemPrices: [...kept, ...wanted.filter(price => !placed.has(price))], recipeItems: rename(data.recipeItems),
    ...(recipes ? { recipes } : {}),
  };
}

// The food as a save leaves it: the columns, the stock and the prices it sends over what it had.
export function applySave(rows: FoodRows, payload: SaveItemPayload, now: string): FoodRows {
  const item = withFields(rows.item, payload.item);
  const id = item?.id ?? '';
  const stock = payload.stock
    ? { ...(rows.stock ?? { itemId: id, quantity: 0, dueDate: '', updatedAt: '', active: true, state: '' as const }), ...payload.stock, itemId: id, updatedAt: now }
    : rows.stock && { ...rows.stock, itemId: id };
  const sent = (payload.prices ?? []).map(price => ({ ...price, itemId: id, updatedAt: now, active: true }));
  return { item, stock, prices: mergePrices(rows.prices.map(price => ({ ...price, itemId: id })), sent) };
}

// The food once the sheet answered: what the save wrote, as the sheet says it, over what it had.
export function savedRows(rows: FoodRows, answer: SaveItemResponseData): FoodRows {
  const id = answer.item?.id ?? rows.item?.id ?? '';
  return {
    item: answer.item ?? rows.item,
    stock: answer.inventoryItem ?? (rows.stock && { ...rows.stock, itemId: id }),
    prices: mergePrices(rows.prices.map(price => ({ ...price, itemId: id })), answer.itemPrices),
  };
}

function withFields(item: Item | null, fields: Partial<AddItemPayload> | undefined): Item | null {
  if (!fields) return item;
  const sent = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
  return { ...(item ?? ITEM_DEFAULTS), ...sent } as Item;
}

function mergePrices(prices: ItemPrice[], changes: ItemPrice[]) {
  return changes.reduce((list, change) => {
    const at = list.findIndex(price => sameMarket(price.market, change.market));
    return at === -1 ? [...list, change] : list.map((price, index) => (index === at ? change : price));
  }, prices);
}
