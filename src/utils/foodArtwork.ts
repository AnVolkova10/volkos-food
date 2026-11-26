import { ATLAS_CELLS, ATLAS_COLUMNS } from './atlasCells.ts';

// The drawings: one atlas, src/assets/food-atlas.webp, that `npm run atlas -- pack` builds from
// docs/ilustraciones/dibujos, one drawing per food named by its id. ./atlasCells.ts lists its cells in order
// (docs/DESIGN_DIRECTION.md, «Ilustraciones»).
export { ATLAS_COLUMNS };
export const ATLAS_ROWS = Math.ceil(ATLAS_CELLS.length / ATLAS_COLUMNS);

export type FoodFamily =
  | 'produce' | 'protein' | 'dairy' | 'pantry' | 'seasoning'
  | 'sauces' | 'sweet' | 'prep' | 'tools' | 'supply';

// A drawing: its cell in the atlas, its food's id, and the share of the cell, in %, the object covers from top to
// bottom (the stock gauge follows it).
export type Artwork = { index: number; key: string; height: number };

const cells = new Map(ATLAS_CELLS.map(([key, height], index): [string, Artwork] => [key, { index, key, height }]));

// Every id with a drawing: `npm run sheets -- check` lists the active foods that have none.
export const DRAWN_IDS = ATLAS_CELLS.map(([id]) => id);

// The drawing of a food, by its id: never by its name, so each food has its own and two never share one by accident.
// A food without one shows its category's symbol until the next batch of drawings.
export function artworkFor(itemId: string): Artwork | null {
  return cells.get(itemId) ?? null;
}

// A drawing still to come, and the one that stands in for it: the app's own drawings that Astra makes (Sprint 14, the
// «Agregar» menu and the recipe filters) show up as soon as `npm run atlas -- pack` puts them in the atlas.
export const drawnOr = (id: string, meanwhile: string) => (cells.has(id) ? id : meanwhile);
// Those drawings are no food: `npm run sheets -- check` does not take them for a food that was renamed or deleted.
export const APP_DRAWINGS = ['recipe_book', 'pizza', 'meal_prep_tupper', 'lunchbox'];

// Names of foods, each with the tray it suggests while a new food's name is typed (19/11). Only a suggestion for the
// form: the drawing comes from the id.
type KnownName = { aliases: string[]; family: FoodFamily };

const known = (family: FoodFamily, ...aliases: string[]): KnownName => ({ aliases, family });

const KNOWN_NAMES: KnownName[] = [
  known('produce', 'tomate', 'tomate cherry'),
  known('protein', 'huevo'),
  known('produce', 'cebolla'),
  known('produce', 'zanahoria'),
  known('produce', 'papa'),
  known('produce', 'zucchini', 'calabacin', 'zapallo italiano', 'pepino'),
  known('produce', 'manzana'),
  known('produce', 'naranja', 'mandarina'),
  known('produce', 'banana'),
  known('produce', 'palta', 'aguacate'),
  known('produce', 'limon'),
  known('produce', 'morron', 'pimiento', 'morron verde'),
  known('produce', 'brocoli'),
  known('produce', 'lechuga', 'espinaca', 'acelga', 'rucula'),
  known('produce', 'ajo', 'diente de ajo'),
  known('produce', 'champinon', 'champinones', 'hongo'),
  known('produce', 'choclo', 'maiz'),
  known('produce', 'batata'),
  known('pantry', 'arroz', 'arroz blanco'),
  known('pantry', 'fideos', 'fideo', 'pasta'),
  known('dairy', 'queso', 'queso duro', 'parmesano', 'queso cremoso'),
  known('dairy', 'leche'),
  known('pantry', 'pan', 'pan en rodajas', 'pan lactal'),
  known('pantry', 'atun', 'atun en lata', 'lata'),
  known('sauces', 'aceite', 'aceite de oliva', 'aceite de girasol'),
  known('seasoning', 'sal', 'sal fina', 'sal gruesa'),
  known('seasoning', 'oregano'),
  known('pantry', 'lentejas', 'garbanzos', 'porotos'),
  known('sweet', 'miel'),
  known('protein', 'pollo', 'pechuga', 'pechuga de pollo', 'suprema'),
  known('tools', 'sarten'),
  known('tools', 'olla', 'cacerola'),
  known('tools', 'cuchara de madera', 'cuchara'),
  known('tools', 'batidor'),
  known('tools', 'tupper', 'recipiente', 'taper'),
  known('supply', 'rollo de cocina', 'papel de cocina'),
  known('pantry', 'nuez', 'nueces'),
  known('pantry', 'cereales', 'cereal'),
  known('pantry', 'cereales de chocolate'),
  known('dairy', 'crema de leche', 'crema'),
  known('dairy', 'queso crema'),
  known('dairy', 'queso rayado', 'queso rallado'),
  known('pantry', 'tapa de tarta'),
  known('pantry', 'tapas de empanada', 'tapa de empanada'),
  known('sauces', 'ketchup'),
  known('sauces', 'mayonesa'),
  known('sauces', 'mostaza'),
  known('sauces', 'salsa de soja'),
  known('sauces', 'salsa de tomate', 'pure de tomate', 'tomate triturado'),
  known('sweet', 'cafe'),
  known('sauces', 'aceitunas'),
  known('dairy', 'manteca', 'mantequilla'),
  known('pantry', 'maiz para pochoclo', 'pochoclo'),
  known('protein', 'milanesa de pollo'),
  known('protein', 'milanesa de soja'),
  known('protein', 'milanesa de pescado', 'milanesa'),
  known('seasoning', 'aji molido'),
  known('seasoning', 'esencia de vainilla', 'vainilla'),
  known('produce', 'jengibre'),
  known('seasoning', 'laurel'),
  known('seasoning', 'pimenton ahumado', 'pimenton', 'paprika'),
  known('seasoning', 'pimienta'),
  known('seasoning', 'provenzal'),
  known('sweet', 'yerba', 'yerba mate'),
  known('sweet', 'azucar'),
  known('sweet', 'postre de vainilla', 'postre', 'flan'),
  known('sauces', 'alcaparras'),
  known('produce', 'repollo colorado', 'repollo'),
  known('produce', 'zapallito', 'zapallito verde'),
  known('supply', 'panuelitos', 'panuelos'),
  known('tools', 'sarten grill'),
  known('tools', 'wok'),
  known('produce', 'cebolla morada'),
  known('produce', 'lima'),
];

const tokenize = (value: string) => value
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .split(/[^a-z0-9]+/).filter(Boolean)
  .map(token => (token.length > 3 && token.endsWith('s') ? token.slice(0, -1) : token));

const guess = (index: number) => ({ key: KNOWN_NAMES[index].aliases[0], family: KNOWN_NAMES[index].family });

const byPhrase = new Map<string, number>();
const phrases: { tokens: string[]; index: number }[] = [];
KNOWN_NAMES.forEach((name, index) => name.aliases.forEach(alias => {
  const tokens = tokenize(alias);
  const phrase = tokens.join(' ');
  if (!byPhrase.has(phrase)) { byPhrase.set(phrase, index); phrases.push({ tokens, index }); }
}));

// While a new food's name is typed, a known name in it suggests the food's tray and category. Exact name first, then
// the longest phrase found in the name (the head noun wins ties: «Lata de lentejas» is a can).
export function guessByName(name: string): { key: string; family: FoodFamily } | null {
  const tokens = tokenize(name);
  const exact = byPhrase.get(tokens.join(' '));
  if (exact !== undefined) return guess(exact);
  let best: { length: number; position: number; index: number } | null = null;
  for (const phrase of phrases) {
    const position = findPhrase(tokens, phrase.tokens);
    if (position === -1) continue;
    if (!best || phrase.tokens.length > best.length || (phrase.tokens.length === best.length && position < best.position)) {
      best = { length: phrase.tokens.length, position, index: phrase.index };
    }
  }
  return best ? guess(best.index) : null;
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

// The tray of each category (docs/AUDITORIA_PLANILLA.md). The last three are values from before the audit of 19/11;
// `preserves` is one from before 25/11, when «Conservas» went.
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
