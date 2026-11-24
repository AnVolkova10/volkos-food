// Own illustrations live in one atlas (src/assets/food-atlas.webp). The position
// of each entry in ARTWORK is its cell in that atlas, so the order is fixed.

export const ATLAS_COLUMNS = 9;
export const ATLAS_ROWS = 9;

export type FoodFamily =
  | 'produce' | 'protein' | 'dairy' | 'pantry' | 'seasoning'
  | 'sauces' | 'sweet' | 'prep' | 'tools' | 'supply';

type ArtworkEntry = { aliases: string[]; family: FoodFamily; height: number };

const entry = (family: FoodFamily, height: number, ...aliases: string[]): ArtworkEntry => ({ aliases, family, height });

// `height` is the share of the cell the object covers; it drives the fill gauge.
const ARTWORK: ArtworkEntry[] = [
  entry('produce', 86, 'tomate', 'tomate cherry'),
  entry('protein', 88, 'huevo'),
  entry('produce', 88, 'cebolla'),
  entry('produce', 89, 'zanahoria'),
  entry('produce', 88, 'papa'),
  entry('produce', 88, 'zucchini', 'calabacin', 'zapallo italiano', 'pepino'),
  entry('produce', 88, 'manzana'),
  entry('produce', 88, 'naranja', 'mandarina'),
  entry('produce', 88, 'banana'),
  entry('produce', 88, 'palta', 'aguacate'),
  entry('produce', 88, 'limon'),
  entry('produce', 88, 'morron', 'pimiento', 'morron verde'),
  entry('produce', 84, 'brocoli'),
  entry('produce', 86, 'lechuga', 'espinaca', 'acelga', 'rucula'),
  entry('produce', 78, 'ajo', 'diente de ajo'),
  entry('produce', 81, 'champinon', 'champinones', 'hongo'),
  entry('produce', 88, 'choclo', 'maiz'),
  entry('produce', 88, 'batata'),
  entry('pantry', 88, 'arroz', 'arroz blanco'),
  entry('pantry', 88, 'fideos', 'fideo', 'pasta'),
  entry('dairy', 88, 'queso', 'queso duro', 'parmesano', 'queso cremoso'),
  entry('dairy', 89, 'leche'),
  entry('pantry', 88, 'pan', 'pan en rodajas', 'pan lactal'),
  entry('pantry', 77, 'atun', 'atun en lata', 'lata'),
  entry('sauces', 88, 'aceite', 'aceite de oliva', 'aceite de girasol'),
  entry('seasoning', 88, 'sal', 'sal fina', 'sal gruesa'),
  entry('seasoning', 88, 'oregano'),
  entry('pantry', 88, 'lentejas', 'garbanzos', 'porotos'),
  entry('sweet', 88, 'miel'),
  entry('protein', 85, 'pollo', 'pechuga', 'pechuga de pollo', 'suprema'),
  entry('tools', 64, 'sarten'),
  entry('tools', 64, 'olla', 'cacerola'),
  entry('tools', 82, 'cuchara de madera', 'cuchara'),
  entry('tools', 82, 'batidor'),
  entry('tools', 52, 'tupper', 'recipiente', 'taper'),
  entry('supply', 88, 'rollo de cocina', 'papel de cocina'),
  entry('pantry', 87, 'nuez', 'nueces'),
  entry('pantry', 88, 'cereales', 'cereal'),
  entry('pantry', 88, 'cereales de chocolate'),
  entry('dairy', 88, 'crema de leche', 'crema'),
  entry('dairy', 87, 'queso crema'),
  entry('dairy', 88, 'queso rayado', 'queso rallado'),
  entry('pantry', 86, 'tapa de tarta'),
  entry('pantry', 86, 'tapas de empanada', 'tapa de empanada'),
  entry('sauces', 88, 'ketchup'),
  entry('sauces', 88, 'mayonesa'),
  entry('sauces', 88, 'mostaza'),
  entry('sauces', 88, 'salsa de soja'),
  entry('sauces', 88, 'salsa de tomate', 'pure de tomate', 'tomate triturado'),
  entry('sweet', 88, 'cafe'),
  entry('sauces', 88, 'aceitunas'),
  entry('dairy', 70, 'manteca', 'mantequilla'),
  entry('pantry', 88, 'maiz para pochoclo', 'pochoclo'),
  entry('protein', 88, 'milanesa de pollo'),
  entry('protein', 88, 'milanesa de soja'),
  entry('protein', 84, 'milanesa de pescado', 'milanesa'),
  entry('seasoning', 88, 'aji molido'),
  entry('seasoning', 88, 'esencia de vainilla', 'vainilla'),
  entry('produce', 87, 'jengibre'),
  entry('seasoning', 88, 'laurel'),
  entry('seasoning', 88, 'pimenton ahumado', 'pimenton', 'paprika'),
  entry('seasoning', 88, 'pimienta'),
  entry('seasoning', 88, 'provenzal'),
  entry('sweet', 88, 'yerba', 'yerba mate'),
  entry('sweet', 87, 'azucar'),
  entry('sweet', 81, 'postre de vainilla', 'postre', 'flan'),
  entry('sauces', 88, 'alcaparras'),
  entry('produce', 88, 'repollo colorado', 'repollo'),
  entry('produce', 88, 'zapallito', 'zapallito verde'),
  entry('supply', 87, 'panuelitos', 'panuelos'),
  entry('tools', 88, 'sarten grill'),
  entry('tools', 81, 'wok'),
  entry('produce', 88, 'cebolla morada'),
  entry('produce', 88, 'lima'),
];

// The drawing of each food, by its id: never by its name, so each food gets its own and two never share one by
// accident. A food that is not here shows its category's symbol until it is drawn. Some still share one (both oils,
// paprika and tajín, the fish and beef milanesas, both lentils) until the illustrations of Sprint 8.
export const ITEM_ARTWORK: Record<string, string> = {
  egg: 'huevo', onion: 'cebolla', sliced_bread: 'pan', mayonnaise: 'mayonesa', cream_cheese: 'queso crema',
  avocado: 'palta', oregano: 'oregano', frying_pan: 'sarten', grill_pan: 'sarten grill', wok: 'wok',
  butter: 'manteca', salt: 'sal', black_pepper: 'pimienta', milk: 'leche', potato: 'papa',
  grated_cheese: 'queso rayado', red_onion: 'cebolla morada', garlic: 'ajo', ginger: 'jengibre',
  vanilla_pudding: 'postre de vainilla', heavy_cream: 'crema de leche', round_zucchini: 'zapallito',
  purple_cabbage: 'repollo colorado', lemon: 'limon', bell_pepper: 'morron', olives: 'aceitunas', mustard: 'mostaza',
  ketchup: 'ketchup', vanilla_extract: 'esencia de vainilla', capers: 'alcaparras', soy_sauce: 'salsa de soja',
  cereals: 'cereales', chocolate_cereal: 'cereales de chocolate', yerba_mate: 'yerba', rice: 'arroz', oil: 'aceite',
  olive_oil: 'aceite', pasta: 'fideos', crushed_red_pepper: 'aji molido', provencal: 'provenzal',
  chicken_breast: 'pollo', honey: 'miel', sugar: 'azucar', popcorn_kernels: 'maiz para pochoclo',
  bay_leaves: 'laurel', smoked_paprika: 'pimenton ahumado', pocket_tissues: 'panuelitos', coffee: 'cafe',
  walnuts: 'nuez', breaded_chicken: 'milanesa de pollo', breaded_fish: 'milanesa de pescado',
  breaded_soy: 'milanesa de soja', empanada_wrappers: 'tapas de empanada', pie_crust: 'tapa de tarta', pot: 'olla',
  paper_towels: 'rollo de cocina', lentils: 'lentejas', cooked_lentils: 'lentejas', canned_lentils: 'atun',
  tomato_sauce: 'salsa de tomate', breaded_beef: 'milanesa de pescado', tomato: 'tomate', tajin: 'pimenton ahumado',
  lettuce: 'lechuga', orange: 'naranja', carrot: 'zanahoria', broccoli: 'brocoli', mushrooms: 'champinon',
  red_apple: 'manzana', lime: 'lima', corn: 'choclo', soft_cheese: 'queso', stuffed_breaded_soy: 'milanesa de soja',
  tangerine: 'naranja',
};

export type Artwork = { index: number; key: string; family: FoodFamily; height: number };

// The second sheet follows the household packaging. Each row records the item id
// and the measured silhouette height (%) used by the remaining-stock overlay.
export const HOUSEHOLD_COLUMNS = 8;
const householdCells: [string, number][] = [
  ['rice', 88], ['cereals', 88], ['chocolate_cereal', 88],
  ['popcorn_kernels', 88], ['crushed_red_pepper', 88], ['bay_leaves', 88],
  ['coffee', 88], ['yerba_mate', 88], ['oregano', 88],
  ['provencal', 88], ['lemon_and_pepper_seasoning', 88], ['coarse_salt', 88],
  ['yerba_mate_with_mint', 88], ['raisins', 88], ['cocoa_powder', 88],
  ['baking_soda', 88], ['cornstarch', 88], ['cappuccino', 88],
  ['pea_flour', 88], ['cinnamon', 88], ['lentil_flour', 88],
  ['nut_cream', 88], ['walnuts', 73], ['smoked_paprika', 73],
  ['black_pepper', 75], ['seeds', 75], ['dissected_tomato', 75],
  ['white_pepper', 75], ['salad_seasoning', 77], ['saffron', 76],
  ['chamomile', 76], ['garlic_parsley', 76], ['curry', 88],
  ['nutmeg', 88], ['tajin', 88], ['rosemary', 88],
  ['meat_seasoning', 88], ['vegetables_seasoning', 88], ['cumin', 88],
  ['canned_lentils', 88], ['tuna_in_water', 88], ['tuna_in_oil', 88],
  ['peas', 88], ['crushed_tomatoes', 88], ['creamy_corn', 88],
  ['canned_corn', 88], ['black_beans', 77], ['white_beans', 88],
  ['chickpeas', 88], ['textured_soy_chunks', 88], ['textured_soy_mince', 88],
  ['lentils', 88], ['white_corn', 88], ['shredded_coconut', 88],
  ['selfrising_flour', 88], ['0000_flour', 88], ['pizza_flour', 88],
  ['bread_flour', 88], ['vegetable_broth', 72], ['meat_flavored_broth', 73],
  ['quick_soup', 88], ['powdered_juice', 88], ['powdered_bouillon', 88],
  ['powdered_dressing', 88], ['arugula', 88], ['tortillas', 83],
  ['green_apple', 88], ['scallion', 88], ['fennel', 88],
  ['celery', 88], ['dulce_de_leche', 83], ['watermelon', 88],
  ['strawberries', 70], ['plums', 67], ['eggplant', 88],
  ['pumpkin', 88], ['cauliflower', 77], ['zucchini', 77],
  ['tangerine', 72], ['mushrooms', 69], ['pumpkin_bites', 67],
  ['veggie_bites', 67], ['hot_dog_buns', 88], ['sausages', 88],
  ['basil', 88], ['hamburgers', 75], ['pork_flank', 50],
  ['grilling_beef', 59], ['sorrentinos', 85], ['stuffed_breaded_soy', 58],
  ['breaded_beef', 60], ['soft_cheese', 71], ['olive_oil', 88],
  ['tomato_sauce', 88], ['pasta', 88], ['ketchup', 88],
];
export const HOUSEHOLD_ROWS = Math.ceil(householdCells.length / HOUSEHOLD_COLUMNS);
// Display packaging can differ from the unit used to track an item in inventory.
const packagingCells: [string, number][] = [
  ['grated_cheese', 83], ['capers', 88], ['saffron', 75], ['oregano', 88],
  ['smoked_paprika', 88], ['black_pepper', 88], ['provencal', 88], ['lentil_flour', 88],
  ['chickpea_flour', 88], ['pea_flour', 88], ['0000_flour', 88], ['nuts', 78],
  ['shredded_coconut', 88], ['nut_cream', 88], ['sugar', 95], ['tomato_sauce', 88],
  ['canned_lentils', 79], ['peas', 79], ['crushed_tomatoes', 79], ['creamy_corn', 79],
  ['canned_corn', 79], ['black_beans', 79], ['white_beans', 79], ['chickpeas', 79],
  ['pasta', 88], ['paper_towels', 88], ['oil', 88], ['pocket_tissues', 59],
  ['cooked_lentils', 60], ['bell_pepper', 59], ['arugula', 81], ['butternut_squash', 54],
];
export const PACKAGING_ROWS = Math.ceil(packagingCells.length / HOUSEHOLD_COLUMNS);
type HouseholdSprite = Omit<Artwork, 'family'> & { household: 'original' | 'packaging' };
const household = new Map<string, HouseholdSprite>();
function registerCells(cells: [string, number][], sheet: HouseholdSprite['household']) {
  cells.forEach(([key, height], index) => household.set(key, { key, height, index, household: sheet }));
}
registerCells(householdCells, 'original');
registerCells(packagingCells, 'packaging');

// Every id with a drawing: `npm run sheets -- check` lists the active foods that have none.
export const DRAWN_IDS = [...new Set([...Object.keys(ITEM_ARTWORK), ...household.keys()])];

const tokenize = (value: string) => value
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .split(/[^a-z0-9]+/).filter(Boolean)
  .map(token => (token.length > 3 && token.endsWith('s') ? token.slice(0, -1) : token));

const toArtwork = (index: number): Artwork => ({
  index, key: ARTWORK[index].aliases[0], family: ARTWORK[index].family, height: ARTWORK[index].height,
});

const byPhrase = new Map<string, number>();
const phrases: { tokens: string[]; index: number }[] = [];
ARTWORK.forEach((artwork, index) => artwork.aliases.forEach(alias => {
  const tokens = tokenize(alias);
  const phrase = tokens.join(' ');
  if (!byPhrase.has(phrase)) { byPhrase.set(phrase, index); phrases.push({ tokens, index }); }
}));

// A drawing of the atlas by its name, for what is not a food: the icons of the menu.
export function artworkByKey(key: string): Artwork | null {
  const index = byPhrase.get(tokenize(key).join(' '));
  return index === undefined ? null : toArtwork(index);
}

// The drawing of a food.
export function artworkFor(itemId: string): Artwork | HouseholdSprite | null {
  const custom = household.get(itemId);
  if (custom) return custom;
  const key = ITEM_ARTWORK[itemId];
  return key ? artworkByKey(key) : null;
}

// While a new food's name is typed, a drawing whose name is in it suggests the food's tray and category. Only a
// suggestion: the drawing itself comes from the id. Exact name first, then the longest phrase found in the name (the
// head noun wins ties: «Lata de lentejas» is a can).
export function guessArtwork(name: string): Artwork | null {
  const tokens = tokenize(name);
  const exact = byPhrase.get(tokens.join(' '));
  if (exact !== undefined) return toArtwork(exact);
  let best: { length: number; position: number; index: number } | null = null;
  for (const phrase of phrases) {
    const position = findPhrase(tokens, phrase.tokens);
    if (position === -1) continue;
    if (!best || phrase.tokens.length > best.length || (phrase.tokens.length === best.length && position < best.position)) {
      best = { length: phrase.tokens.length, position, index: phrase.index };
    }
  }
  return best ? toArtwork(best.index) : null;
}

function findPhrase(tokens: string[], phrase: string[]) {
  for (let start = 0; start + phrase.length <= tokens.length; start++) {
    if (phrase.every((token, offset) => tokens[start + offset] === token)) return start;
  }
  return -1;
}

export type FallbackSymbol = 'jar' | 'bottle' | 'produce' | 'tool' | 'paper' | 'dish';

export function fallbackSymbol(category: string, kind: string): FallbackSymbol {
  if (category === 'recipe' || kind === 'prep') return 'dish';
  if (kind === 'tool') return 'tool';
  if (kind === 'supply') return 'paper';
  if (category === 'vegetable' || category === 'fruit') return 'produce';
  if (category === 'drink' || category === 'oil' || category === 'dressing') return 'bottle';
  return 'jar';
}

// The tray of each category (docs/AUDITORIA_PLANILLA.md). The last three are values from before the audit of 19/11.
export const CATEGORY_FAMILY: Record<string, FoodFamily> = {
  vegetable: 'produce', fruit: 'produce', protein: 'protein', dairy: 'dairy',
  carbohydrates: 'pantry', legume: 'pantry', bakery: 'pantry', nuts: 'pantry', other: 'pantry',
  seasoning: 'seasoning', dressing: 'sauces', preserves: 'sauces', oil: 'sauces', sweet: 'sweet', drink: 'sweet',
  fat: 'sauces', dough: 'pantry', pasta: 'pantry',
};

// Where a food sits on the table: its category says it, so it is the same tray chosen in the form.
export function familyOf(item: { kind: string; cat: string }): FoodFamily {
  if (item.kind === 'tool') return 'tools';
  if (item.kind === 'supply') return 'supply';
  if (item.kind === 'prep') return 'prep';
  return CATEGORY_FAMILY[item.cat] ?? 'pantry';
}
