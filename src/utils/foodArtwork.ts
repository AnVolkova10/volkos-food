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

// Emoji already stored in the sheet keep pointing to an illustration.
const EMOJI_ALIASES: Record<string, string> = {
  '🍅': 'tomate', '🥚': 'huevo', '🧅': 'cebolla', '🥕': 'zanahoria', '🥔': 'papa', '🍎': 'manzana',
  '🍊': 'naranja', '🍌': 'banana', '🥑': 'palta', '🍋': 'limon', '🥦': 'brocoli', '🥬': 'lechuga',
  '🧄': 'ajo', '🍄': 'hongo', '🌽': 'maiz', '🧀': 'queso', '🥛': 'leche', '🍞': 'pan', '🧂': 'sal',
  '🍯': 'miel', '🍳': 'sarten', '🍗': 'pollo', '🍚': 'arroz', '🍝': 'fideos', '🧈': 'manteca', '☕': 'cafe',
};

export type Artwork = { index: number; key: string; family: FoodFamily; height: number };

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

const cache = new Map<string, Artwork | null>();

export const ARTWORK_PREFIX = 'art:';

// Order: explicit choice, exact name, longest phrase found in the name (the head
// noun wins ties: "Lata de lentejas" is a can), then the legacy emoji.
export function resolveArtwork(name: string, img = ''): Artwork | null {
  const cacheKey = `${name}\u0000${img}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) return cached;
  const result = findArtwork(name, img.trim());
  cache.set(cacheKey, result);
  return result;
}

function findArtwork(name: string, img: string): Artwork | null {
  if (img.startsWith(ARTWORK_PREFIX)) {
    const chosen = byPhrase.get(tokenize(img.slice(ARTWORK_PREFIX.length)).join(' '));
    if (chosen !== undefined) return toArtwork(chosen);
  }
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
  if (best) return toArtwork(best.index);
  const emoji = EMOJI_ALIASES[img];
  const fromEmoji = emoji ? byPhrase.get(tokenize(emoji).join(' ')) : undefined;
  return fromEmoji !== undefined ? toArtwork(fromEmoji) : null;
}

function findPhrase(tokens: string[], phrase: string[]) {
  for (let start = 0; start + phrase.length <= tokens.length; start++) {
    if (phrase.every((token, offset) => tokens[start + offset] === token)) return start;
  }
  return -1;
}

export function allArtwork(): Artwork[] {
  return ARTWORK.map((_, index) => toArtwork(index));
}

export function isImageSource(value: string) {
  return /^(https?:\/\/|\/|\.\/|\.\.\/|data:image\/)/i.test(value) || /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(value);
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

const CATEGORY_FAMILY: Record<string, FoodFamily> = {
  vegetable: 'produce', fruit: 'produce', protein: 'protein', dairy: 'dairy',
  carbohydrates: 'pantry', pasta: 'pantry', legume: 'pantry', bakery: 'pantry', dough: 'pantry',
  seasoning: 'seasoning', dressing: 'sauces', oil: 'sauces', fat: 'sauces', sweet: 'sweet', drink: 'sweet',
};

// Where an item sits on the table. The illustration knows what the object is, so
// it wins over the nutritional category (an avocado goes with the produce).
export function familyOf(item: { name: string; img: string; kind: string; cat: string }): FoodFamily {
  if (item.kind === 'tool') return 'tools';
  if (item.kind === 'supply') return 'supply';
  if (item.kind === 'prep') return 'prep';
  return resolveArtwork(item.name, item.img)?.family ?? CATEGORY_FAMILY[item.cat] ?? 'pantry';
}
