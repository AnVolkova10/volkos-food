// Tipos de catálogo e inventario.
export type ItemKind = 'ingredient' | 'tool' | 'supply' | 'prep';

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
  // No se descuenta al cocinar; RecipeItem.requirement decide si bloquea o no.
  base: boolean;
  low: number;
  notes: string;
  active: boolean;
};

export type InventoryItem = {
  itemId: string;
  quantity: number;
  dueDate: string;
  notes: string;
  updatedAt: string;
  active: boolean;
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
// `base` en RecipeItems se mantiene para básicos requeridos; Items.base evita descuentos.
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
export type AvailabilityState =
  | 'available'
  | 'missing_base_only'
  | 'missing_optional_only'
  | 'missing_few'
  | 'blocked'
  | 'unavailable';

export type AvailabilityItem = {
  itemId: string;
  name: string;
  kind: ItemKind;
  requiredQuantity: number | null;
  availableQuantity: number;
  unit: string;
  requirement: RecipeRequirement;
  base?: boolean;
};

export type AvailabilityAlternativeGroup = {
  groupId: string;
  groupRule: RecipeItemGroupRule;
  requirement: 'required';
  availableOptions: AvailabilityItem[];
  missingOptions: AvailabilityItem[];
};

export type AvailableRecipe = {
  recipe: Recipe;
  availabilityState: AvailabilityState;
  missingRequiredItems: AvailabilityItem[];
  missingOptionalItems: AvailabilityItem[];
  missingBaseItems: AvailabilityItem[];
  missingTools: AvailabilityItem[];
  supplyWarnings: AvailabilityItem[];
  lowStockWarnings: AvailabilityItem[];
  alternativeGroups: AvailabilityAlternativeGroup[];
  missingAlternativeGroups: AvailabilityAlternativeGroup[];
  dataErrors: DataIssue[];
};

// Tipos de navegación interna del MVP, sin React Router al inicio.
export type AppView =
  | 'home'
  | 'available'
  | 'almost'
  | 'inventory'
  | 'recipeDetail'
  | 'cookRecipe'
  | 'shoppingCandidates';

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

// Store MVP: estado compartido mínimo mientras validamos el circuito de datos.
export type StoreState = {
  items: Item[];
  inventory: InventoryItem[];
  itemPrices: ItemPrice[];
  recipes: Recipe[];
  recipeItems: RecipeItem[];
  availableRecipes: AvailableRecipe[];
  isLoadingItems: boolean;
  isLoadingInventory: boolean;
  isLoadingItemPrices: boolean;
  isLoadingRecipes: boolean;
  isLoadingRecipeItems: boolean;
  isLoadingAvailableRecipes: boolean;
  isSaving: boolean;
  error: DataIssue | null;
  dataIssues: DataIssue[];
  lastUpdatedAt: string | null;
  hasLoadedItems: boolean;
  hasLoadedInventory: boolean;
  hasLoadedItemPrices: boolean;
  hasLoadedRecipes: boolean;
  hasLoadedRecipeItems: boolean;
  hasLoadedAvailableRecipes: boolean;
};

export type StoreActions = {
  loadItems: () => Promise<void>;
  loadInventory: () => Promise<void>;
  loadItemPrices: () => Promise<void>;
  loadRecipes: () => Promise<void>;
  loadRecipeItems: () => Promise<void>;
  loadAvailableRecipes: () => Promise<void>;
  addItem: (payload: AddItemPayload) => Promise<Item | null>;
  updateItem: (payload: UpdateItemPayload) => Promise<Item | null>;
  addRecipeWithItems: (
    payload: AddRecipeWithItemsPayload,
  ) => Promise<Recipe | null>;
  upsertItemPrice: (
    payload: UpsertItemPricePayload,
  ) => Promise<ItemPrice | null>;
  updateInventoryItem: (payload: UpdateInventoryItemPayload) => Promise<void>;
  cookRecipe: (
    payload: CookRecipePayload,
  ) => Promise<CookRecipeResponseData | null>;
  clearError: () => void;
};

export type Store = StoreState & StoreActions;

export type AppsScriptAction =
  | 'migrateSchema'
  | 'getItems'
  | 'getInventory'
  | 'getItemPrices'
  | 'getRecipes'
  | 'getRecipeItems'
  | 'getAvailableRecipes'
  | 'updateInventoryItem'
  | 'updateItem'
  | 'upsertItemPrice'
  | 'cookRecipe'
  | 'addItem'
  | 'addRecipe'
  | 'addRecipeItem'
  | 'getShoppingListCandidates';

export type AppsScriptRequestMethod = 'GET' | 'POST';

export type AppsScriptRequestOptions<TData, TPayload = unknown> = {
  action: AppsScriptAction;
  method?: AppsScriptRequestMethod;
  payload?: TPayload;
  fallbackData: TData;
};

export type ItemsResponseData = {
  items: Item[];
};

export type InventoryResponseData = {
  inventory: InventoryItem[];
};

export type ItemPricesResponseData = {
  itemPrices: ItemPrice[];
};

export type RecipesResponseData = {
  recipes: Recipe[];
};

export type RecipeItemsResponseData = {
  recipeItems: RecipeItem[];
};

export type AvailableRecipesResponseData = {
  availableRecipes: AvailableRecipe[];
};

export type UpdateInventoryItemResponseData = {
  inventoryItem: InventoryItem | null;
};

export type AddItemResponseData = {
  item: Item | null;
};

export type AddRecipeResponseData = {
  recipe: Recipe | null;
};

export type AddRecipeItemResponseData = {
  recipeItem: RecipeItem | null;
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
};

export type UpdateItemPayload = AddItemPayload & {
  originalId: string;
};

export type AddRecipePayload = {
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

export type AddRecipeItemPayload = {
  recipeId: string;
  itemId: string;
  quantity?: number | null;
  unit?: string;
  requirement?: RecipeRequirement;
  groupId?: string;
  groupRule?: RecipeItemGroupRule | '';
  notes?: string;
};

export type AddRecipeWithItemsPayload = {
  recipe: AddRecipePayload;
  recipeItems: AddRecipeItemPayload[];
};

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

export type UpdateInventoryItemPayload = {
  itemId: string;
  quantity: number;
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
