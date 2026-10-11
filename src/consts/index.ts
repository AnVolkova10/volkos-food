import type {
  AvailabilityState,
  FieldOption,
  ItemKind,
  RecipeRequirement,
} from '@/types'

// Estados que pueden aparecer en la pantalla "qué puedo cocinar".
export const COOKABLE_AVAILABILITY_STATES: AvailabilityState[] = [
  'available',
  'missing_optional_only',
]

// Estados que aparecen debajo, como recetas arreglables con una sola cosa.
export const ALMOST_COOKABLE_AVAILABILITY_STATES: AvailabilityState[] = [
  'missing_few',
  'missing_base_only',
]

export const AVAILABILITY_STATE_LABELS: Record<AvailabilityState, string> = {
  available: 'Lista para cocinar',
  missing_optional_only: 'Lista sin opcionales',
  missing_base_only: 'Falta básico',
  missing_few: 'Falta poco',
  blocked: 'Bloqueada',
  unavailable: 'No disponible',
}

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

export const ITEM_UNIT_OPTIONS: FieldOption[] = [
  { value: 'unit', label: 'Unidad' },
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
  { value: 'ml', label: 'ml' },
  { value: 'l', label: 'l' },
  { value: 'bag', label: 'Bolsa' },
  { value: 'slice', label: 'Rodaja' },
  { value: 'flask', label: 'Frasco' },
  { value: 'medium glass flask', label: 'Frasco mediano de vidrio' },
  { value: 'plastic flask', label: 'Frasco de plástico' },
  { value: 'big glass flask', label: 'Frasco grande de vidrio' },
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
  { value: 'base', label: 'Básico' },
]
