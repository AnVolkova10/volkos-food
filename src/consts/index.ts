import type {
  AvailabilityState,
  DifficultyLevel,
  FieldOption,
  ItemKind,
  ItemTrack,
  RecipeItemGroupRule,
  RecipeRequirement,
  StockState,
} from '@/types'

// Recipes that can be cooked now.
export const COOKABLE_AVAILABILITY_STATES: AvailabilityState[] = [
  'available',
  'missing_optional_only',
]

// The four groups of the recipe book, in order (docs/MEDIDAS.md, E16).
export type RecipeGroup = 'ready' | 'greengrocer' | 'almost' | 'later'

export const RECIPE_GROUP_BY_STATE: Record<AvailabilityState, RecipeGroup> = {
  available: 'ready',
  missing_optional_only: 'ready',
  greengrocer: 'greengrocer',
  missing_few: 'almost',
  blocked: 'later',
  unavailable: 'later',
}

export const RECIPE_GROUP_LABELS: Record<RecipeGroup, string> = {
  ready: 'Para hoy',
  greengrocer: 'A la verdulería',
  almost: 'Falta poco',
  later: 'No disponible',
}

export const AVAILABILITY_STATE_LABELS: Record<AvailabilityState, string> = {
  available: 'Lista para cocinar',
  missing_optional_only: 'Lista sin opcionales',
  greengrocer: 'A la verdulería',
  missing_few: 'Falta poco',
  blocked: 'No disponible',
  unavailable: 'Revisar datos',
}

// How a food is followed, as the food form offers it.
export const ITEM_TRACK_OPTIONS: (FieldOption<ItemTrack> & { hint: string })[] = [
  { value: 'count', label: 'Se cuenta', hint: 'Huevos, latas, rodajas: cuántos hay.' },
  { value: 'measure', label: 'Se mide', hint: 'Fideos, leche, arroz: cuánto queda en su envase.' },
  { value: 'state', label: 'Por estado', hint: 'Sal, aceite, condimentos: hay, queda poco o no hay.' },
]

export const STOCK_STATE_OPTIONS: FieldOption<StockState>[] = [
  { value: 'ok', label: 'Hay' },
  { value: 'low', label: 'Queda poco' },
  { value: 'out', label: 'No hay' },
]

// What a counted food is counted in.
export const COUNT_UNIT_OPTIONS: FieldOption[] = [
  { value: 'unit', label: 'Unidades' },
  { value: 'slice', label: 'Rodajas' },
  { value: 'wrapper', label: 'Tapas' },
  { value: 'can', label: 'Latas' },
  { value: 'package', label: 'Paquetes' },
  { value: 'roll', label: 'Rollos' },
  { value: 'portion', label: 'Porciones' },
  { value: 'bag', label: 'Bolsas' },
  { value: 'bunch', label: 'Atados' },
  { value: 'bottle', label: 'Botellas' },
]

// What a measured food is measured in: what recipes ask for and what the sheet stores. Units are what comes one at a
// time in its package: the buns and the sausages in their packages of 6, the stock cubes in their box (Ángela, 26/11).
export const MEASURE_UNIT_OPTIONS: FieldOption[] = [
  { value: 'g', label: 'gramos' },
  { value: 'ml', label: 'mililitros' },
  { value: 'unit', label: 'unidades' },
  { value: 'portion', label: 'porciones' },
  { value: 'clove', label: 'dientes' },
]

// The jars and tuppers of the kitchen (docs/MEDIDAS.md). The long jar, the small jar and the two tuppers came with
// Sprint 13 (Ángela, 26/11): the long one is the lemon and pepper seasoning's, the small one the raisins'.
const KITCHEN_JARS: FieldOption[] = [
  { value: 'big glass flask', label: 'Frasco grande' },
  { value: 'medium glass flask', label: 'Frasco mediano' },
  { value: 'long flask', label: 'Frasco largo' },
  { value: 'small flask', label: 'Frasco chico' },
  { value: 'plastic flask', label: 'Pote de plástico' },
]
const TUPPERS: FieldOption[] = [
  { value: 'big tupper', label: 'Tupper grande' },
  { value: 'small tupper', label: 'Tupper chico' },
]

// What a measured food comes in.
export const CONTAINER_OPTIONS: FieldOption[] = [
  { value: 'package', label: 'Paquete' },
  { value: 'small box', label: 'Cajita' },
  { value: 'carton', label: 'Cartón' },
  { value: 'box', label: 'Caja' },
  { value: 'bag', label: 'Bolsa' },
  { value: 'head', label: 'Cabeza' },
  { value: 'can', label: 'Lata' },
  ...KITCHEN_JARS,
  ...TUPPERS,
]

// Where what goes by state lives: a jar, a tupper or its can, as the lentil and pea flours (Ángela, 26/11).
export const JAR_OPTIONS: FieldOption[] = [
  { value: '', label: 'Sin frasco' },
  ...KITCHEN_JARS,
  { value: 'spice jar', label: 'Especiero' },
  ...TUPPERS,
  { value: 'can', label: 'Lata' },
]

export const ITEM_KIND_OPTIONS: FieldOption<ItemKind>[] = [
  { value: 'ingredient', label: 'Ingrediente' },
  { value: 'tool', label: 'Herramienta' },
  { value: 'supply', label: 'Insumo' },
  { value: 'prep', label: 'Preparación' },
]

// Kinds que pueden tener stock, pero no entran en compras por low stock.
export const NON_PURCHASABLE_ITEM_KINDS: ItemKind[] = ['prep']

// The categories, by aisle (docs/AUDITORIA_PLANILLA.md): a food's category also says its tray on the table
// (src/utils/foodArtwork.ts), in this order. A category says what a food is or how it is used, never how it keeps:
// «Conservas» went on 25/11, with its olives to «Aceites y grasas» and its capers to «Aderezos y salsas».
export const ITEM_CATEGORY_OPTIONS_BY_KIND: Record<ItemKind, FieldOption[]> = {
  ingredient: [
    { value: 'vegetable', label: 'Verduras' },
    { value: 'fruit', label: 'Frutas' },
    { value: 'protein', label: 'Proteínas' },
    { value: 'dairy', label: 'Lácteos' },
    { value: 'carbohydrates', label: 'Cereales y pastas' },
    { value: 'legume', label: 'Legumbres' },
    { value: 'bakery', label: 'Panes y masas' },
    { value: 'nuts', label: 'Frutos secos' },
    { value: 'seasoning', label: 'Condimentos' },
    { value: 'dressing', label: 'Aderezos y salsas' },
    { value: 'oil', label: 'Aceites y grasas' },
    { value: 'sweet', label: 'Dulces' },
    { value: 'drink', label: 'Infusiones y bebidas' },
    { value: 'other', label: 'Otros' },
  ],
  tool: [
    { value: 'cookware', label: 'Ollas y sartenes' },
    { value: 'appliance', label: 'Electrodomésticos' },
    { value: 'utensil', label: 'Utensilios' },
    { value: 'bakeware', label: 'Moldes y fuentes' },
    { value: 'storage', label: 'Guardado' },
    { value: 'other', label: 'Otros' },
  ],
  supply: [
    { value: 'storage', label: 'Guardado' },
    { value: 'baking', label: 'Repostería' },
    { value: 'cleaning', label: 'Limpieza' },
    { value: 'serving', label: 'Mesa' },
    { value: 'other', label: 'Otros' },
  ],
  prep: [
    { value: 'cooked', label: 'Comida preparada' },
    { value: 'leftover', label: 'Sobras' },
    { value: 'batch', label: 'Preparación semanal' },
    { value: 'sauce', label: 'Salsas' },
    { value: 'dough', label: 'Masas' },
    { value: 'dessert', label: 'Postres' },
    { value: 'other', label: 'Otros' },
  ],
}

// Every unit a price or an old food may use.
export const ITEM_UNIT_OPTIONS: FieldOption[] = [
  { value: 'unit', label: 'Unidad' },
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
  { value: 'ml', label: 'ml' },
  { value: 'l', label: 'l' },
  { value: 'bag', label: 'Bolsa' },
  { value: 'slice', label: 'Rodaja' },
  { value: 'flask', label: 'Frasco' },
  { value: 'medium glass flask', label: 'Frasco mediano' },
  { value: 'plastic flask', label: 'Pote de plástico' },
  { value: 'big glass flask', label: 'Frasco grande' },
  { value: 'spice jar', label: 'Especiero' },
  { value: 'long flask', label: 'Frasco largo' },
  { value: 'small flask', label: 'Frasco chico' },
  { value: 'big tupper', label: 'Tupper grande' },
  { value: 'small tupper', label: 'Tupper chico' },
  { value: 'package', label: 'Paquete' },
  { value: 'small box', label: 'Cajita' },
  { value: 'carton', label: 'Cartón' },
  { value: 'box', label: 'Caja' },
  { value: 'head', label: 'Cabeza' },
  { value: 'can', label: 'Lata' },
  { value: 'wrapper', label: 'Tapa' },
  { value: 'roll', label: 'Rollo' },
  { value: 'portion', label: 'Porción' },
  { value: 'clove', label: 'Diente' },
  { value: 'bunch', label: 'Atado' },
  { value: 'bottle', label: 'Botella' },
]

// The places of the kitchen, in Ángela's order (19/11): the form and the table's «Lugar» follow it.
export const ITEM_STORAGE_OPTIONS: FieldOption[] = [
  { value: 'top of the fridge', label: 'Sobre la heladera' },
  { value: 'freezer', label: 'Freezer' },
  { value: 'fridge', label: 'Heladera' },
  { value: 'top right counter', label: 'Alacena superior derecha' },
  { value: 'top left counter', label: 'Alacena superior izquierda' },
  { value: 'above the stove', label: 'Arriba de la cocina' },
  { value: 'stove', label: 'Cocina' },
  { value: 'counter', label: 'Mesada' },
  { value: 'drawers', label: 'Cajones' },
  { value: 'bottom counter', label: 'Bajo mesada' },
  { value: 'bathroom', label: 'Baño' },
  // Outside the kitchen, so last: the charcoal lives there (Ángela, 26/11).
  { value: 'patio', label: 'Patio' },
]

export const ITEM_MARKET_OPTIONS: FieldOption[] = [
  { value: 'mayorista', label: 'Mayorista' },
  { value: 'coto', label: 'Coto' },
  { value: 'verdulería', label: 'Verdulería' },
  { value: 'transfeministas', label: 'Transfeministas' },
  { value: 'bazar', label: 'Bazar' },
  { value: 'dietética', label: 'Dietética' },
  { value: 'carnicería', label: 'Carnicería' },
  { value: 'pollajería', label: 'Pollajería' },
  { value: 'mercadolibre', label: 'Mercado Libre' },
  { value: 'tren', label: 'Tren' },
  // Not a shop: made at home (Ángela, 01/12). Last, as its bag in Compras.
  { value: 'casero', label: 'Casero' },
]

export const HOMEMADE_MARKET = 'casero';

export const ITEM_DIET_OPTIONS: FieldOption[] = [
  { value: 'vegetarian', label: 'Vegetariano' },
  { value: 'vegan', label: 'Vegano' },
  { value: 'omnivorous', label: 'Omnívoro' },
]


export const RECIPE_MEAL_OPTIONS: FieldOption[] = [
  { value: 'breakfast', label: 'Desayuno' },
  { value: 'lunch', label: 'Almuerzo' },
  { value: 'dinner', label: 'Cena' },
  { value: 'aftersnack', label: 'Merienda' },
  { value: 'snack', label: 'Colación' },
  { value: 'dessert', label: 'Postres' },
]

// From 1 to 5 (19/11). Stored as the number, so recipes can be sorted by it.
export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  1: 'Muy fácil',
  2: 'Fácil',
  3: 'Media',
  4: 'Difícil',
  5: 'Desafiante',
}

// Several at once. «Rápida» is not one: the minutes say it.
export const RECIPE_OCCASION_OPTIONS: FieldOption[] = [
  { value: 'everyday', label: 'Cotidiana' },
  { value: 'sharing', label: 'Para compartir' },
  { value: 'meal_prep', label: 'Para la semana' },
  { value: 'craving', label: 'Antojo' },
  { value: 'to_go', label: 'Para llevar' },
  { value: 'special', label: 'Ocasión especial' },
]

// What a recipe tastes like, to choose what to eat. Several at once. Bitter, for the mate, since version 23 (25/11).
export const RECIPE_FLAVOR_OPTIONS: FieldOption[] = [
  { value: 'salty', label: 'Salado' },
  { value: 'sweet', label: 'Dulce' },
  { value: 'sour', label: 'Ácido' },
  { value: 'spicy', label: 'Picante' },
  { value: 'umami', label: 'Umami' },
  { value: 'bitter', label: 'Amargo' },
]

// How many options of a group the recipe takes (versions 21 and 22).
export const RECIPE_GROUP_RULE_OPTIONS: FieldOption<RecipeItemGroupRule>[] = [
  { value: 'one_of', label: 'Uno de estos' },
  { value: 'one_or_more', label: 'Uno o más de estos' },
  { value: 'two_of', label: 'Dos de estos' },
  { value: 'three_of', label: 'Tres de estos' },
];

export const RECIPE_REQUIREMENT_OPTIONS: FieldOption<RecipeRequirement>[] = [
  { value: 'required', label: 'Necesario' },
  { value: 'optional', label: 'Opcional' },
]
