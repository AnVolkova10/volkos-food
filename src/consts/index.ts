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
  { value: 'supply', label: 'Supply' },
  { value: 'prep', label: 'Preparación' },
]

// Kinds que pueden tener stock, pero no entran en compras por low stock.
export const NON_PURCHASABLE_ITEM_KINDS: ItemKind[] = ['prep']

// Opciones editables para el alta de items. La UI también suma valores ya
// existentes en Sheets para no perder datos cargados manualmente.
export const ITEM_CATEGORY_OPTIONS_BY_KIND: Record<ItemKind, FieldOption[]> = {
  ingredient: [
    { value: 'protein', label: 'Protein' },
    { value: 'vegetable', label: 'Vegetable' },
    { value: 'carbohydrates', label: 'Carbohydrates' },
    { value: 'dressing', label: 'Dressing' },
    { value: 'fat', label: 'Fat' },
    { value: 'seasoning', label: 'Seasoning' },
    { value: 'fruit', label: 'Fruit' },
    { value: 'dairy', label: 'Dairy' },
    { value: 'pasta', label: 'Pasta' },
    { value: 'legume', label: 'Legume' },
    { value: 'bakery', label: 'Bakery' },
    { value: 'dough', label: 'Dough' },
    { value: 'oil', label: 'Oil' },
    { value: 'sweet', label: 'Sweet' },
    { value: 'drink', label: 'Drink' },
    { value: 'other', label: 'Other' },
  ],
  tool: [
    { value: 'cookware', label: 'Cookware' },
    { value: 'appliance', label: 'Appliance' },
    { value: 'utensil', label: 'Utensil' },
    { value: 'bakeware', label: 'Bakeware' },
    { value: 'storage', label: 'Storage' },
    { value: 'other', label: 'Other' },
  ],
  supply: [
    { value: 'storage', label: 'Storage' },
    { value: 'baking', label: 'Baking' },
    { value: 'cleaning', label: 'Cleaning' },
    { value: 'serving', label: 'Serving' },
    { value: 'other', label: 'Other' },
  ],
  prep: [
    { value: 'cooked', label: 'Cooked' },
    { value: 'leftover', label: 'Leftover' },
    { value: 'batch', label: 'Batch' },
    { value: 'sauce', label: 'Sauce' },
    { value: 'dough', label: 'Dough' },
    { value: 'dessert', label: 'Dessert' },
    { value: 'other', label: 'Other' },
  ],
}

export const ITEM_UNIT_OPTIONS: FieldOption[] = [
  { value: 'unit', label: 'Unit' },
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
  { value: 'ml', label: 'ml' },
  { value: 'l', label: 'l' },
  { value: 'bag', label: 'Bag' },
  { value: 'slice', label: 'Slice' },
  { value: 'flask', label: 'Flask' },
  { value: 'medium glass flask', label: 'Medium glass flask' },
  { value: 'plastic flask', label: 'Plastic flask' },
  { value: 'big glass flask', label: 'Big glass flask' },
]

export const ITEM_STORAGE_OPTIONS: FieldOption[] = [
  { value: 'top of the fridge', label: 'Top of the fridge' },
  { value: 'fridge', label: 'Fridge' },
  { value: 'freezer', label: 'Freezer' },
  { value: 'stove', label: 'Stove' },
  { value: 'counter', label: 'Counter' },
  { value: 'top left counter', label: 'Top left counter' },
  { value: 'top right counter', label: 'Top right counter' },
  { value: 'bottom counter', label: 'Bottom counter' },
  { value: 'drawers', label: 'Drawers' },
  { value: 'bathroom', label: 'Bathroom' },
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
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'omnivorous', label: 'Omnivorous' },
]

export const ITEM_TASTE_OPTIONS: FieldOption[] = [
  { value: 'salty', label: 'Salty' },
  { value: 'sweet', label: 'Sweet' },
  { value: 'sour', label: 'Sour' },
  { value: 'spicy', label: 'Spicy' },
  { value: 'neutral', label: 'Neutral' },
]

export const RECIPE_MEAL_OPTIONS: FieldOption[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'aftersnack', label: 'Aftersnack' },
  { value: 'snack', label: 'Snack' },
  { value: 'dessert', label: 'Dessert' },
]

export const RECIPE_DIFFICULTY_OPTIONS: FieldOption[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
  { value: 'new', label: 'New' },
]

export const RECIPE_OCCASION_OPTIONS: FieldOption[] = [
  { value: 'quick', label: 'Quick' },
  { value: 'regular', label: 'Regular' },
  { value: 'meal_prep', label: 'Meal prep' },
  { value: 'comfort', label: 'Comfort' },
  { value: 'guests', label: 'Guests' },
]

export const RECIPE_REQUIREMENT_OPTIONS: FieldOption<RecipeRequirement>[] = [
  { value: 'required', label: 'Required' },
  { value: 'optional', label: 'Optional' },
  { value: 'base', label: 'Base' },
]
