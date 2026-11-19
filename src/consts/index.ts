import type {
  AvailabilityState,
  FieldOption,
  ItemKind,
  ItemTrack,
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
]

// What a measured food is measured in: what recipes ask for and what the sheet stores.
export const MEASURE_UNIT_OPTIONS: FieldOption[] = [
  { value: 'g', label: 'gramos' },
  { value: 'ml', label: 'mililitros' },
  { value: 'portion', label: 'porciones' },
  { value: 'clove', label: 'dientes' },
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
  { value: 'big glass flask', label: 'Frasco grande' },
  { value: 'medium glass flask', label: 'Frasco mediano' },
  { value: 'plastic flask', label: 'Pote de plástico' },
]

// The jars of the kitchen (docs/MEDIDAS.md), for what goes by state.
export const JAR_OPTIONS: FieldOption[] = [
  { value: '', label: 'Sin frasco' },
  { value: 'big glass flask', label: 'Frasco grande' },
  { value: 'medium glass flask', label: 'Frasco mediano' },
  { value: 'plastic flask', label: 'Pote de plástico' },
  { value: 'spice jar', label: 'Especiero' },
]

export const ITEM_KIND_OPTIONS: FieldOption<ItemKind>[] = [
  { value: 'ingredient', label: 'Ingrediente' },
  { value: 'tool', label: 'Herramienta' },
  { value: 'supply', label: 'Insumo' },
  { value: 'prep', label: 'Preparación' },
]

// Kinds que pueden tener stock, pero no entran en compras por low stock.
export const NON_PURCHASABLE_ITEM_KINDS: ItemKind[] = ['prep']

// Opciones editables para el alta de items. La UI también suma valores ya
// existentes en Sheets para no perder datos cargados manualmente.
export const ITEM_CATEGORY_OPTIONS_BY_KIND: Record<ItemKind, FieldOption[]> = {
  ingredient: [
    { value: 'protein', label: 'Proteínas' },
    { value: 'vegetable', label: 'Verduras' },
    { value: 'carbohydrates', label: 'Cereales' },
    { value: 'dressing', label: 'Aderezos' },
    { value: 'fat', label: 'Grasas' },
    { value: 'seasoning', label: 'Condimentos' },
    { value: 'fruit', label: 'Frutas' },
    { value: 'dairy', label: 'Lácteos' },
    { value: 'pasta', label: 'Pastas' },
    { value: 'legume', label: 'Legumbres' },
    { value: 'bakery', label: 'Panificados' },
    { value: 'dough', label: 'Masas' },
    { value: 'oil', label: 'Aceites' },
    { value: 'sweet', label: 'Dulces' },
    { value: 'drink', label: 'Bebidas' },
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
]

export const ITEM_STORAGE_OPTIONS: FieldOption[] = [
  { value: 'top of the fridge', label: 'Sobre la heladera' },
  { value: 'fridge', label: 'Heladera' },
  { value: 'freezer', label: 'Freezer' },
  { value: 'stove', label: 'Cocina' },
  { value: 'counter', label: 'Mesada' },
  { value: 'top left counter', label: 'Alacena superior izquierda' },
  { value: 'top right counter', label: 'Alacena superior derecha' },
  { value: 'bottom counter', label: 'Bajo mesada' },
  { value: 'drawers', label: 'Cajones' },
  { value: 'bathroom', label: 'Baño' },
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
]

export const ITEM_DIET_OPTIONS: FieldOption[] = [
  { value: 'vegetarian', label: 'Vegetariano' },
  { value: 'vegan', label: 'Vegano' },
  { value: 'omnivorous', label: 'Omnívoro' },
]

export const ITEM_TASTE_OPTIONS: FieldOption[] = [
  { value: 'salty', label: 'Salado' },
  { value: 'sweet', label: 'Dulces' },
  { value: 'sour', label: 'Ácido' },
  { value: 'spicy', label: 'Picante' },
  { value: 'neutral', label: 'Neutro' },
]

export const RECIPE_MEAL_OPTIONS: FieldOption[] = [
  { value: 'breakfast', label: 'Desayuno' },
  { value: 'lunch', label: 'Almuerzo' },
  { value: 'dinner', label: 'Cena' },
  { value: 'aftersnack', label: 'Merienda' },
  { value: 'snack', label: 'Colación' },
  { value: 'dessert', label: 'Postres' },
]

export const RECIPE_DIFFICULTY_OPTIONS: FieldOption[] = [
  { value: 'easy', label: 'Fácil' },
  { value: 'medium', label: 'Media' },
  { value: 'hard', label: 'Difícil' },
  { value: 'new', label: 'Por probar' },
]

export const RECIPE_OCCASION_OPTIONS: FieldOption[] = [
  { value: 'quick', label: 'Rápida' },
  { value: 'regular', label: 'Cotidiana' },
  { value: 'meal_prep', label: 'Preparación semanal' },
  { value: 'comfort', label: 'Reconfortante' },
  { value: 'guests', label: 'Para compartir' },
]

export const RECIPE_REQUIREMENT_OPTIONS: FieldOption<RecipeRequirement>[] = [
  { value: 'required', label: 'Necesario' },
  { value: 'optional', label: 'Opcional' },
]
