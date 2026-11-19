// Tipos de catálogo e inventario.
export type ItemKind = 'ingredient' | 'tool' | 'supply' | 'prep';

// How a food is followed (docs/MEDIDAS.md). count: how many there are, in `unit`. measure: how much, stored in its
// measure (`unit`: g, ml, portion, clove) and shown in containers of `content` each. state: only whether there is
// some. Empty means count, as before Sprint 4.
export type ItemTrack = 'count' | 'measure' | 'state';

// How much is left of something: there is, little left, none. Foods followed by state store it in Inventory.state.
export type StockState = 'ok' | 'low' | 'out';

export type FieldOption<TValue extends string = string> = {
  value: TValue;
  label: string;
};

export type Item = {
  id: string;
  name: string;
  kind: ItemKind;
  cat: string;
  unit: string;
  img: string;
  market: string[];
  storage: string;
  diet: string[];
  taste: string[];
  // Not used since Sprint 4: what is not deducted is followed by state. The column stays in the sheet.
  base: boolean;
  // The minimum, in the stored unit (grams for something measured in grams).
  low: number;
  notes: string;
  active: boolean;
  track: ItemTrack | '';
  // What a measured food comes in (package, carton, big glass flask), or the jar a food followed by state lives in.
  container: string;
  // How much of `unit` one full container holds.
  content: number | null;
};

export type InventoryItem = {
  itemId: string;
  quantity: number;
  dueDate: string;
  notes: string;
  updatedAt: string;
  active: boolean;
  // Only for foods followed by state; empty otherwise.
  state: StockState | '';
};

export type ItemPrice = {
  itemId: string;
  market: string;
  price: number | null;
  currency: string;
  quantity: number;
  unit: string;
  updatedAt: string;
  notes: string;
  active: boolean;
};

// Tipos de recetas y relación técnica receta-item.
// 'base' is an old value: it reads as 'required' (docs/MEDIDAS.md).
export type RecipeRequirement = 'required' | 'optional' | 'base';
export type RecipeItemGroupRule = 'one_of';

export type Recipe = {
  id: string;
  name: string;
  description: string;
  servings: number | null;
  time: number | null;
  difficulty: string;
  meal: string[];
  occasion: string;
  instructions: string;
  img: string;
  notes: string;
  active: boolean;
};

export type RecipeItem = {
  recipeId: string;
  itemId: string;
  quantity: number | null;
  unit: string;
  requirement: RecipeRequirement;
  groupId: string;
  groupRule: RecipeItemGroupRule | '';
  notes: string;
};

// Tipos de disponibilidad: explican por qué una receta entra o no entra al pool.
// greengrocer: all that is missing is fruit or vegetables, from across the street. missing_few: one other thing is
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
  // Fruit or vegetables: bought at the greengrocer's.
  greengrocer: boolean;
};

export type AvailabilityAlternativeGroup = {
  groupId: string;
  groupRule: RecipeItemGroupRule;
  requirement: 'required';
  availableOptions: AvailabilityItem[];
  missingOptions: AvailabilityItem[];
  // Missing, and one of its options can be bought at the greengrocer's.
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
  | 'updateItem'
  | 'upsertItemPrice'
  | 'consumeInventory'
  | 'addItem'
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
  recipes: Recipe[];
  recipeItems: RecipeItem[];
};

// Cooking as the app decides it: what is deducted and how much.
export type ConsumeInventoryPayload = {
  recipeId: string;
  consumptions: { itemId: string; quantity: number; unit?: string }[];
};

export type ConsumeInventoryResponseData = {
  recipeId: string;
  inventory: InventoryItem[];
};

export type UpdateInventoryItemResponseData = {
  inventoryItem: InventoryItem | null;
};

export type AddItemResponseData = {
  item: Item | null;
};

// The recipe as the reads give it, and its rows when the save sent them (null when it did not touch them).
export type SaveRecipeResponseData = {
  recipe: Recipe | null;
  recipeItems: RecipeItem[] | null;
};

export type UpdateItemResponseData = {
  item: Item | null;
  previousItemId: string;
};

export type UpsertItemPriceResponseData = {
  itemPrice: ItemPrice | null;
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
  img?: string;
  market?: string[];
  storage?: string;
  diet?: string[];
  taste?: string[];
  base?: boolean;
  low?: number;
  notes?: string;
  active?: boolean;
  track?: ItemTrack | '';
  container?: string;
  content?: number | null;
};

export type UpdateItemPayload = AddItemPayload & {
  originalId: string;
};

// A recipe's columns as a save sends them.
export type RecipeFields = {
  id: string;
  name: string;
  description?: string;
  servings?: number | null;
  time?: number | null;
  difficulty?: string;
  meal?: string[];
  occasion?: string;
  instructions?: string;
  img?: string;
  notes?: string;
  active?: boolean;
};

// One ingredient as a save sends it; the recipe it belongs to is the one being saved.
export type RecipeRowPayload = {
  itemId: string;
  quantity?: number | null;
  unit?: string;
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
  currency?: string;
  quantity?: number;
  unit?: string;
  notes?: string;
  active?: boolean;
};

// A quantity, a state, or both: a food followed by state sends only its state.
export type UpdateInventoryItemPayload = {
  itemId: string;
  quantity?: number;
  state?: StockState;
  dueDate?: string;
  notes?: string;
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
};
