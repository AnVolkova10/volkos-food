// Names, columns and limits shared by every file. Only literals here: other files read them inside functions.

// The spreadsheet id is not in the code: it lives in Project Settings > Script properties > SPREADSHEET_ID.
const SPREADSHEET_ID_PROPERTY = 'SPREADSHEET_ID';

const DEBUG_MODE = false;

// When this script property holds a key, every request must send it, reads included (the app asks for it once per
// device). Empty: everything is open. The name is from when it only guarded saves; devices and docs already use it.
const WRITE_KEY_PROPERTY = 'WRITE_KEY';

const ITEMS_SHEET_NAME = 'Items';

const INVENTORY_SHEET_NAME = 'Inventory';

const ITEM_PRICES_SHEET_NAME = 'ItemPrices';

const RECIPES_SHEET_NAME = 'Recipes';

const RECIPE_ITEMS_SHEET_NAME = 'RecipeItems';

// Since version 20 (the audit of 19/11, docs/AUDITORIA_PLANILLA.md) without img, taste and base, in this order. Since
// version 26 with portion: how much of its measure one portion of a food measured in grams or millilitres is (200 for
// a kilo of cheese in five), so its card moves one portion at a time. Empty: it has none.
const ITEMS_HEADERS = [
  'id',
  'name',
  'kind',
  'cat',
  'track',
  'unit',
  'container',
  'content',
  'low',
  'market',
  'storage',
  'diet',
  'notes',
  'active',
  'portion',
];

// Since version 20 without notes: a food's notes live in Items.
const INVENTORY_HEADERS = [
  'itemId',
  'quantity',
  'state',
  'dueDate',
  'updatedAt',
  'active',
];

// Since version 20 without currency: every price is in pesos.
const ITEM_PRICES_HEADERS = [
  'itemId',
  'market',
  'price',
  'quantity',
  'unit',
  'updatedAt',
  'notes',
  'active',
];

// Since version 20 without img (the plate is drawn with the ingredients) and with flavor. Since version 25 with what
// the recipe leaves to keep: a food (yieldItemId) and how much of it, in its own unit (yieldQuantity).
const RECIPES_HEADERS = [
  'id',
  'name',
  'description',
  'servings',
  'time',
  'difficulty',
  'meal',
  'occasion',
  'flavor',
  'instructions',
  'notes',
  'active',
  'yieldItemId',
  'yieldQuantity',
];

// Since version 20 without unit: an amount is always in its food's unit.
const RECIPE_ITEMS_HEADERS = [
  'recipeId',
  'itemId',
  'quantity',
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

// How a food is followed. count: how many there are. measure: how much, stored in its unit (g, ml, portions) and
// shown in containers of `content` each. state: only whether there is some (Inventory.state). Empty is count.
const ITEM_TRACKS = ['count', 'measure', 'state'];

// What Inventory.state holds for a food followed by state: there is some, little is left, there is none.
const STOCK_STATES = ['ok', 'low', 'out'];

const REQUIREMENTS = ['required', 'optional', 'base'];

// A group of a recipe's rows takes this many of its options: «uno de estos», «dos de estos», «tres de estos». The
// requirement of its rows says if it can be left out: a required group takes exactly that many, an optional one up to
// that many or none (version 21). one_or_more takes one or more, up to all of them: «uno o más de estos»; optional,
// any of them or none (version 22).
const GROUP_RULES = ['one_of', 'one_or_more', 'two_of', 'three_of'];
// The fewest options each rule takes.
const GROUP_RULE_COUNTS = { one_of: 1, one_or_more: 1, two_of: 2, three_of: 3 };

// A recipe's difficulty, from 1 (very easy) to 5 (a challenge). The words of before version 20 still arrive from tabs
// opened before it: they are read as their level (new, «to try», is no level).
const DIFFICULTY_LEVELS = [1, 2, 3, 4, 5];
const OLD_DIFFICULTIES = { easy: 2, medium: 3, hard: 4, new: '' };

// What a recipe can be filtered by (19/11). Occasions of before version 20 are dropped on save.
const RECIPE_OCCASIONS = ['everyday', 'sharing', 'meal_prep', 'craving', 'to_go', 'special'];
// Version 23 adds bitter, for the mate (Ángela, 25/11).
const RECIPE_FLAVORS = ['salty', 'sweet', 'sour', 'spicy', 'umami', 'bitter'];

const LOCK_WAIT_MS = 20000;

const SHEET_LEVEL_ISSUE_CODES = ['missing_sheet', 'missing_required_header', 'duplicate_header'];
