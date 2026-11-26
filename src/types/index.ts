// Tipos de catálogo e inventario.
export type ItemKind = 'ingredient' | 'tool' | 'supply' | 'prep';

// How a food is followed (docs/MEDIDAS.md). count: how many there are, in `unit`. measure: how much, stored in its
// measure (`unit`: g, ml, unit, portion, clove) and shown in containers of `content` each. state: only whether there is
// some. Empty means count, as before Sprint 4.
export type ItemTrack = 'count' | 'measure' | 'state';

// How much is left of something: there is, little left, none. Foods followed by state store it in Inventory.state.
export type StockState = 'ok' | 'low' | 'out';

export type FieldOption<TValue extends string = string> = {
  value: TValue;
  label: string;
};

// The strictest diet that can eat a food: lettuce is vegan, an egg vegetarian, beef omnivorous.
export type Diet = 'vegan' | 'vegetarian' | 'omnivorous';

// Its drawing comes from its id (src/utils/foodArtwork.ts) and its tray from its category (docs/AUDITORIA_PLANILLA.md).
export type Item = {
  id: string;
  name: string;
  kind: ItemKind;
  cat: string;
  track: ItemTrack | '';
  unit: string;
  // What a measured food comes in (package, carton, big glass flask), or the jar a food followed by state lives in.
  container: string;
  // How much of `unit` one full container holds.
  content: number | null;
  // How much of `unit` one portion is, for what is measured in grams or millilitres (backend 26): 200 for a kilo of
  // cheese in five. Its card moves one portion at a time.
  portion: number | null;
  // The minimum, in the stored unit (grams for something measured in grams).
  low: number;
  market: string[];
  storage: string;
  diet: string[];
  notes: string;
  active: boolean;
};

export type InventoryItem = {
  itemId: string;
  quantity: number;
  dueDate: string;
  updatedAt: string;
  active: boolean;
  // Only for foods followed by state; empty otherwise.
  state: StockState | '';
};

export type ItemPrice = {
  itemId: string;
  market: string;
  // In pesos.
  price: number | null;
  quantity: number;
  unit: string;
  updatedAt: string;
  notes: string;
  active: boolean;
};

// Tipos de recetas y relación técnica receta-item.
// 'base' is an old value: it reads as 'required' (docs/MEDIDAS.md).
export type RecipeRequirement = 'required' | 'optional' | 'base';
// How many options a group of rows takes: «uno de estos», «dos de estos», «tres de estos» (version 21), «uno o más de
// estos» (version 22).
export type RecipeItemGroupRule = 'one_of' | 'one_or_more' | 'two_of' | 'three_of';

// From 1 (very easy) to 5 (a challenge).
export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export type Recipe = {
  id: string;
  name: string;
  description: string;
  // How many portions the amounts make; empty counts as one.
  servings: number | null;
  // Minutes.
  time: number | null;
  difficulty: DifficultyLevel | null;
  meal: string[];
  occasion: string[];
  flavor: string[];
  instructions: string;
  notes: string;
  active: boolean;
  // What cooking it leaves to keep, as the hummus to its jar (backend 25): a food, and how much in its own unit
  // (250 for a 250 g jar). Empty and null when it leaves nothing.
  yieldItemId: string;
  yieldQuantity: number | null;
};

// A recipe as the backend answers it: the level and the occasions come as the sheet's text («2», «everyday, sharing»),
// so a tab of the app of before version 20 still reads them. The store turns it into a Recipe.
export type RecipeRow = Omit<Recipe, 'difficulty' | 'occasion' | 'flavor' | 'yieldItemId' | 'yieldQuantity'> & {
  difficulty: string | number | null;
  occasion: string | string[];
  flavor?: string[];
  // Not in a backend before version 25, nor in a copy saved by an app of before.
  yieldItemId?: string;
  yieldQuantity?: number | null;
};

// The amount is in the food's own unit: since version 20 the row carries none.
export type RecipeItem = {
  recipeId: string;
  itemId: string;
  quantity: number | null;
  requirement: RecipeRequirement;
  groupId: string;
  groupRule: RecipeItemGroupRule | '';
  notes: string;
};

// Tipos de disponibilidad: explican por qué una receta entra o no entra al pool.
// greengrocer: all that is missing is sold at the greengrocer's, across the street. missing_few: one other thing is
// missing. blocked: two or more. unavailable: the recipe's data has a problem.
export type AvailabilityState =
  | 'available'
  | 'missing_optional_only'
  | 'greengrocer'
  | 'missing_few'
  | 'blocked'
  | 'unavailable';

export type AvailabilityItem = {
  itemId: string;
  name: string;
  kind: ItemKind;
  // Null for what carries no amount: tools and foods followed by state.
  requiredQuantity: number | null;
  availableQuantity: number;
  unit: string;
  requirement: RecipeRequirement;
  status: StockState;
  // Sold at the greengrocer's, as its markets say: a trip across the street.
  greengrocer: boolean;
};

export type AvailabilityAlternativeGroup = {
  groupId: string;
  groupRule: RecipeItemGroupRule;
  // How many options the recipe takes from it. A required group takes exactly that many; an optional one, up to that
  // many or none.
  count: number;
  requirement: 'required' | 'optional';
  availableOptions: AvailabilityItem[];
  missingOptions: AvailabilityItem[];
  // How many options are missing to reach the count.
  shortfall: number;
  // Missing, and what the greengrocer's sells among its options covers what it lacks: a trip across the street.
  greengrocer: boolean;
};

export type AvailableRecipe = {
  recipe: Recipe;
  availabilityState: AvailabilityState;
  missingRequiredItems: AvailabilityItem[];
  missingOptionalItems: AvailabilityItem[];
  missingTools: AvailabilityItem[];
  supplyWarnings: AvailabilityItem[];
  lowStockWarnings: AvailabilityItem[];
  alternativeGroups: AvailabilityAlternativeGroup[];
  missingAlternativeGroups: AvailabilityAlternativeGroup[];
  // Optional groups with none of their options: like a missing optional food, they never hold the recipe back.
  missingOptionalGroups: AvailabilityAlternativeGroup[];
  dataErrors: DataIssue[];
};

// Tipos de API y errores normalizados desde Apps Script.
export type DataIssueSeverity = 'error' | 'warning';

export type DataIssue = {
  tab?: string;
  row?: number;
  id?: string;
  field?: string;
  severity: DataIssueSeverity;
  code: string;
  message: string;
};

export type ApiResponseMeta = {
  action?: string;
  timestamp?: string;
  hasWarnings?: boolean;
  [key: string]: unknown;
};

export type ApiResponse<TData> = {
  ok: boolean;
  data: TData;
  errors: DataIssue[];
  meta: ApiResponseMeta;
};

export type AppsScriptAction =
  | 'migrateSchema'
  | 'getBootstrap'
  | 'updateInventoryItem'
  | 'consumeInventory'
  | 'saveItem'
  | 'saveRecipe';

export type AppsScriptRequestMethod = 'GET' | 'POST';

export type AppsScriptRequestOptions<TData, TPayload = unknown> = {
  action: AppsScriptAction;
  method?: AppsScriptRequestMethod;
  payload?: TPayload;
  fallbackData: TData;
};

// Everything the app reads, in one answer.
export type BootstrapResponseData = {
  items: Item[];
  inventory: InventoryItem[];
  itemPrices: ItemPrice[];
  recipes: RecipeRow[];
  recipeItems: RecipeItem[];
};

// Cooking as the app decides it: what is deducted and how much.
export type ConsumeInventoryPayload = {
  recipeId: string;
  consumptions: { itemId: string; quantity: number; unit?: string }[];
  // Backend 25: what the recipe leaves to keep, added in the same request. What goes by state takes no amount.
  produced?: ProducedPayload[];
};

export type ProducedPayload = { itemId: string; quantity?: number; unit?: string };

export type ConsumeInventoryResponseData = {
  recipeId: string;
  inventory: InventoryItem[];
};

export type UpdateInventoryItemResponseData = {
  inventoryItem: InventoryItem | null;
};

// The recipe as the reads give it, and its rows when the save sent them (null when it did not touch them).
export type SaveRecipeResponseData = {
  recipe: RecipeRow | null;
  recipeItems: RecipeItem[] | null;
};

// The food as the reads give it, with the id it has now, and the stock row and the prices the save wrote.
export type SaveItemResponseData = {
  item: Item | null;
  previousItemId: string;
  inventoryItem: InventoryItem | null;
  itemPrices: ItemPrice[];
};

export type CookRecipeResponseData = {
  recipeId: string;
  inventory: InventoryItem[];
  lowStockWarnings: AvailabilityItem[];
};

// Payloads de escritura: no modifican la receta original salvo que una acción futura lo diga.
export type AddItemPayload = {
  id: string;
  name: string;
  kind: ItemKind;
  cat: string;
  unit: string;
  market?: string[];
  storage?: string;
  diet?: string[];
  low?: number;
  notes?: string;
  active?: boolean;
  track?: ItemTrack | '';
  container?: string;
  content?: number | null;
  portion?: number | null;
};

// A recipe's columns as a save sends them.
export type RecipeFields = {
  id: string;
  name: string;
  description?: string;
  servings?: number | null;
  time?: number | null;
  difficulty?: DifficultyLevel | null;
  meal?: string[];
  occasion?: string[];
  flavor?: string[];
  instructions?: string;
  notes?: string;
  active?: boolean;
  yieldItemId?: string;
  yieldQuantity?: number | null;
};

// One ingredient as a save sends it; the recipe it belongs to is the one being saved.
export type RecipeRowPayload = {
  itemId: string;
  quantity?: number | null;
  requirement?: 'required' | 'optional';
  groupId?: string;
  groupRule?: RecipeItemGroupRule | '';
  notes?: string;
};

// saveRecipe: without originalId it creates the recipe with all its ingredients; with it, it edits that one. Of
// `recipe` only what is sent changes, and `recipeItems`, when sent, replaces the recipe's rows. Archiving sends only
// `{ active: false }`.
export type SaveRecipePayload =
  | { originalId?: undefined; recipe: RecipeFields; recipeItems: RecipeRowPayload[] }
  | { originalId: string; recipe?: Partial<Omit<RecipeFields, 'id'>>; recipeItems?: RecipeRowPayload[] };

export type UpsertItemPricePayload = {
  itemId: string;
  market: string;
  price: number;
  quantity?: number;
  unit?: string;
  notes?: string;
  active?: boolean;
};

// What a food's save changes of its stock: an amount, a state, a due date, or several.
export type StockChange = { quantity?: number; state?: StockState; dueDate?: string };

// One market's price as a food's save sends it.
export type PriceChange = { market: string; price: number; quantity: number; unit: string; notes: string };

// saveItem (version 24): without originalId it creates the food with its stock and its prices; with it, it edits that
// one, and of `item` only what is sent changes. `stock` and `prices` are optional: what is not sent stays.
export type SaveItemPayload =
  | { originalId?: undefined; item: AddItemPayload; stock?: StockChange; prices?: PriceChange[] }
  | { originalId: string; item?: Partial<AddItemPayload>; stock?: StockChange; prices?: PriceChange[] };

// A quantity, a state, or both: a food followed by state sends only its state.
export type UpdateInventoryItemPayload = {
  itemId: string;
  quantity?: number;
  state?: StockState;
  dueDate?: string;
  active?: boolean;
};

export type CookRecipeConsumptionOverride = {
  itemId: string;
  quantity: number;
  unit?: string;
};

export type CookRecipePayload = {
  recipeId: string;
  consumptionOverrides?: CookRecipeConsumptionOverride[];
  produced?: ProducedPayload[];
};
