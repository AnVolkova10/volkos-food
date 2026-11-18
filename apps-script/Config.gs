// Names, columns and limits shared by every file. Only literals here: other files read them inside functions.

// The spreadsheet id is not in the code: it lives in Project Settings > Script properties > SPREADSHEET_ID.
const SPREADSHEET_ID_PROPERTY = 'SPREADSHEET_ID';

const DEBUG_MODE = false;

// When this script property holds a key, every save must send it (the app keeps it in Ajustes). Empty: saves are open.
const WRITE_KEY_PROPERTY = 'WRITE_KEY';

const ITEMS_SHEET_NAME = 'Items';

const INVENTORY_SHEET_NAME = 'Inventory';

const ITEM_PRICES_SHEET_NAME = 'ItemPrices';

const RECIPES_SHEET_NAME = 'Recipes';

const RECIPE_ITEMS_SHEET_NAME = 'RecipeItems';

const ITEMS_HEADERS = [
  'id',
  'name',
  'kind',
  'cat',
  'unit',
  'img',
  'market',
  'storage',
  'diet',
  'taste',
  'base',
  'low',
  'notes',
  'active',
];

const INVENTORY_HEADERS = [
  'itemId',
  'quantity',
  'dueDate',
  'notes',
  'updatedAt',
  'active',
];

const ITEM_PRICES_HEADERS = [
  'itemId',
  'market',
  'price',
  'currency',
  'quantity',
  'unit',
  'updatedAt',
  'notes',
  'active',
];

const RECIPES_HEADERS = [
  'id',
  'name',
  'description',
  'servings',
  'time',
  'difficulty',
  'meal',
  'occasion',
  'instructions',
  'img',
  'notes',
  'active',
];

const RECIPE_ITEMS_HEADERS = [
  'recipeId',
  'itemId',
  'quantity',
  'unit',
  'requirement',
  'groupId',
  'groupRule',
  'notes',
];

const SHEET_SCHEMAS = [
  { name: ITEMS_SHEET_NAME, headers: ITEMS_HEADERS },
  { name: INVENTORY_SHEET_NAME, headers: INVENTORY_HEADERS },
  { name: ITEM_PRICES_SHEET_NAME, headers: ITEM_PRICES_HEADERS },
  { name: RECIPES_SHEET_NAME, headers: RECIPES_HEADERS },
  { name: RECIPE_ITEMS_SHEET_NAME, headers: RECIPE_ITEMS_HEADERS },
];

const ITEM_KINDS = ['ingredient', 'tool', 'supply', 'prep'];

const REQUIREMENTS = ['required', 'optional', 'base'];

const GROUP_RULES = ['one_of'];

const NON_PURCHASABLE_ITEM_KINDS = ['prep'];

const LOCK_WAIT_MS = 20000;

const SHEET_LEVEL_ISSUE_CODES = ['missing_sheet', 'missing_required_header', 'duplicate_header'];
