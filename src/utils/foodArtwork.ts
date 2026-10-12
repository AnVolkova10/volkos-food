const fresh = [
  ['tomate', 'tomates', 'tomate cherry'], ['huevo', 'huevos'], ['cebolla', 'cebollas'], ['zanahoria', 'zanahorias'], ['papa', 'papas'], ['zucchini'],
  ['manzana', 'manzanas'], ['naranja', 'naranjas'], ['banana', 'bananas'], ['palta', 'paltas', 'aguacate'], ['limon', 'limones'], ['morron', 'pimiento', 'morron verde'],
  ['brocoli'], ['lechuga', 'espinaca'], ['ajo', 'diente de ajo'], ['champinon', 'champinones', 'hongos'], ['choclo', 'maiz'], ['batata', 'batatas'],
  ['arroz', 'arroz blanco'], ['fideos', 'pasta', 'pastas'], ['queso', 'queso duro', 'parmesano', 'queso cremoso'], ['leche'], ['pan'], ['atun', 'atun en lata'],
  ['aceite', 'aceite de oliva'], ['sal', 'sal fina'], ['oregano'], ['lentejas'], ['miel'], ['pollo', 'pechuga', 'pechuga de pollo'],
  ['sarten'], ['olla', 'cacerola'], ['cuchara de madera'], ['batidor'], ['tupper', 'recipiente'], ['rollo de cocina', 'papel de cocina'],
];
const pantry = [
  ['nuez', 'nueces'], ['cereales'], ['cereales de chocolate'], ['crema de leche'], ['queso crema'], ['queso rayado', 'queso rallado'],
  ['tapa de tarta', 'tapas de tarta'], ['tapas de empanada', 'tapa de empanada'], ['ketchup'], ['mayonesa'], ['mostaza'], ['salsa de soja'],
  ['salsa de tomate'], ['cafe'], ['aceitunas'], ['manteca', 'mantequilla'], ['maiz para pochoclo'], ['milanesa de pollo', 'milanesas de pollo'],
  ['milanesa de soja', 'milanesas de soja'], ['milanesa de pescado', 'milanesas de pescado'], ['aji molido'], ['esencia de vainilla'], ['jengibre'], ['laurel'],
  ['pimenton ahumado', 'pimenton', 'paprika'], ['pimienta'], ['provenzal'], ['yerba', 'yerba mate'], ['azucar'], ['postre de vainilla'],
  ['alcaparras'], ['repollo colorado'], ['zapallito', 'zapallito verde'], ['panuelitos', 'panuelos'], ['sarten grill'], ['wok'],
];
type Artwork = { sheet: string; index: number };
const artworks = new Map<string, Artwork>();
for (const [names, sheet] of [[fresh, '/images/food-atlas.png'], [pantry, '/images/food-atlas-pantry.png']] as const) {
  names.forEach((aliases, index) => aliases.forEach(alias => artworks.set(alias, { sheet, index })));
}
const emojiNames: Record<string, string> = { '🍅': 'tomate', '🥚': 'huevo', '🧅': 'cebolla', '🥕': 'zanahoria', '🥔': 'papa', '🍎': 'manzana', '🍊': 'naranja', '🍌': 'banana', '🥑': 'palta', '🍋': 'limon', '🥦': 'brocoli', '🥬': 'lechuga', '🧄': 'ajo', '🍄': 'hongos', '🌽': 'maiz', '🧀': 'queso', '🥛': 'leche', '🍞': 'pan', '🧂': 'sal', '🍯': 'miel', '🍳': 'sarten' };

export function foodArtwork(name: string, value: string) {
  const key = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return artworks.get(key) ?? artworks.get(emojiNames[value]);
}

export function fallbackArtwork(category: string, kind: string) {
  if (category === 'recipe' || kind === 'prep') return 'dish';
  if (kind === 'tool') return 'tool';
  if (kind === 'supply') return 'paper';
  if (category === 'vegetable' || category === 'fruit') return 'produce';
  if (category === 'drink' || category === 'oil') return 'bottle';
  return 'jar';
}
