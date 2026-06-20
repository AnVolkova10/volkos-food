import type { AvailabilityState, FieldOption, ItemKind } from '@/types';

// Estados que pueden aparecer en la pantalla "qué puedo cocinar".
export const COOKABLE_AVAILABILITY_STATES: AvailabilityState[] = [
  'available',
  'missing_optional_only',
];

// Estados que aparecen debajo, como recetas arreglables con una sola cosa.
export const ALMOST_COOKABLE_AVAILABILITY_STATES: AvailabilityState[] = [
  'missing_few',
  'missing_base_only',
];

export const AVAILABILITY_STATE_LABELS: Record<AvailabilityState, string> = {
  available: 'Lista para cocinar',
  missing_optional_only: 'Lista sin opcionales',
  missing_base_only: 'Falta básico',
  missing_few: 'Falta poco',
  blocked: 'Bloqueada',
  unavailable: 'No disponible',
};

export const ITEM_KIND_OPTIONS: FieldOption<ItemKind>[] = [
  { value: 'ingredient', label: 'Ingrediente' },
  { value: 'tool', label: 'Herramienta' },
  { value: 'supply', label: 'Supply' },
  { value: 'prep', label: 'Preparación' },
];

// Kinds que pueden tener stock, pero no entran en compras por low stock.
export const NON_PURCHASABLE_ITEM_KINDS: ItemKind[] = ['prep'];

// Opciones editables para el alta de items. La UI también suma valores ya
// existentes en Sheets para no perder datos cargados manualmente.
export const ITEM_CATEGORY_OPTIONS_BY_KIND: Record<
  ItemKind,
  FieldOption[]
> = {
  ingredient: [
    { value: 'protein', label: 'Protein' },
    { value: 'vegetable', label: 'Vegetable' },
    { value: 'carbohydrates', label: 'Carbohydrates' },
    { value: 'dressing', label: 'Dressing' },
    { value: 'fat', label: 'Fat' },
    { value: 'seasoning', label: 'Seasoning' },
    { value: 'fruit', label: 'Fruit' },
    { value: 'meat', label: 'Meat' },
    { value: 'fish', label: 'Fish' },
    { value: 'dairy', label: 'Dairy' },
    { value: 'egg', label: 'Egg' },
    { value: 'grain', label: 'Grain' },
    { value: 'pasta', label: 'Pasta' },
    { value: 'legume', label: 'Legume' },
    { value: 'canned', label: 'Canned' },
    { value: 'frozen', label: 'Frozen' },
    { value: 'bakery', label: 'Bakery' },
    { value: 'dough', label: 'Dough' },
    { value: 'oil', label: 'Oil' },
    { value: 'sauce', label: 'Sauce' },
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
};

export const ITEM_UNIT_OPTIONS: FieldOption[] = [
  { value: 'unit', label: 'Unit' },
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
  { value: 'ml', label: 'ml' },
  { value: 'l', label: 'l' },
  { value: 'pack', label: 'Pack' },
  { value: 'bag', label: 'Bag' },
  { value: 'can', label: 'Can' },
  { value: 'slice', label: 'Slice' },
  { value: 'portion', label: 'Portion' },
  { value: 'tbsp', label: 'tbsp' },
  { value: 'tsp', label: 'tsp' },
  { value: 'cup', label: 'Cup' },
  { value: 'flask', label: 'Flask' },
  { value: 'medium glass flask', label: 'Medium glass flask' },
  { value: 'plastic flask', label: 'Plastic flask' },
  { value: 'big glass flask', label: 'Big glass flask' },
  { value: 'small plastic flask', label: 'Small plastic flask' },
];

export const ITEM_STORAGE_OPTIONS: FieldOption[] = [
  { value: 'top of the fridge', label: 'Top of the fridge' },
  { value: 'fridge', label: 'Fridge' },
  { value: 'freezer', label: 'Freezer' },
  { value: 'pantry', label: 'Pantry' },
  { value: 'stove', label: 'Stove' },
  { value: 'counter', label: 'Counter' },
  { value: 'bottom counter', label: 'Bottom counter' },
];

export const ITEM_MARKET_OPTIONS: FieldOption[] = [
  { value: 'mayorista', label: 'Mayorista' },
  { value: 'coto', label: 'Coto' },
  { value: 'verdulería', label: 'Verdulería' },
  { value: 'transfeministas', label: 'Transfeministas' },
  { value: 'bazar', label: 'Bazar' },
  { value: 'hypermer', label: 'Hypermer' },
  { value: 'dietética', label: 'Dietética' },
  { value: 'carnicería', label: 'Carnicería' },
  { value: 'pollajería', label: 'Pollajería' },
  { value: 'mercadolibre', label: 'MercadoLibre' },
];

export const ITEM_DIET_OPTIONS: FieldOption[] = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'omnivorous', label: 'Omnivorous' },
];

export const ITEM_TASTE_OPTIONS: FieldOption[] = [
  { value: 'salty', label: 'Salty' },
  { value: 'sweet', label: 'Sweet' },
  { value: 'sour', label: 'Sour' },
  { value: 'spicy', label: 'Spicy' },
  { value: 'neutral', label: 'Neutral' },
];
