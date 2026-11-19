// Rules of the recipe form: validation and the payloads the backend expects.
import { isByState } from '@/domain/measures';
import type {
  AddRecipeItemPayload,
  AddRecipePayload,
  FieldOption,
  Item,
  Recipe,
  RecipeRequirement,
} from '@/types';

export type RecipeItemFormRow = {
  localId: string;
  itemId: string;
  quantity: string;
  unit: string;
  requirement: RecipeRequirement;
  groupId: string;
  notes: string;
};

export type RecipeFormValues = {
  id: string;
  name: string;
  description: string;
  servings: string;
  time: string;
  difficulty: string;
  meal: string[];
  occasion: string;
  instructions: string;
  img: string;
  notes: string;
  active: boolean;
  recipeItems: RecipeItemFormRow[];
};

export function createInitialFormValues(): RecipeFormValues {
  return {
    id: '',
    name: '',
    description: '',
    servings: '',
    time: '',
    difficulty: 'easy',
    meal: [],
    occasion: 'quick',
    instructions: '',
    img: '',
    notes: '',
    active: true,
    recipeItems: [],
  };
}

// Tools and what goes by state are just taken: no amount, no unit. Everything else, in its own unit.
export function carriesAmount(item: Pick<Item, 'kind' | 'track' | 'content'>) {
  return item.kind !== 'tool' && !isByState(item);
}

export function createRecipeItemFormRow(item: Item): RecipeItemFormRow {
  return {
    localId: item.id,
    itemId: item.id,
    quantity: '',
    unit: carriesAmount(item) ? item.unit : '',
    requirement: 'required',
    groupId: '',
    notes: '',
  };
}

export function validateRecipeForm(form: RecipeFormValues, recipes: Recipe[], itemById: Map<string, Item>) {
  const errors: string[] = [];
  const id = form.id.trim();
  if (!form.name.trim()) errors.push('Dale un nombre a la receta.');
  if (!id) errors.push('El identificador no puede quedar vacío.');
  else if (!isSnakeCase(id)) errors.push('El identificador debe usar letras sin tildes, números y guiones bajos.');
  if (recipes.some((recipe) => recipe.id === id)) errors.push('Ese identificador ya existe. Usá el automático o elegí otro en «Más detalles».');
  if (parseOptionalDecimal(form.servings) === null) errors.push('Las porciones deben ser un número mayor o igual a 0.');
  if (parseOptionalDecimal(form.time) === null) errors.push('El tiempo debe ser un número mayor o igual a 0.');
  if (form.recipeItems.length === 0) errors.push('Sumá al menos un ingrediente, utensilio o insumo.');
  form.recipeItems.forEach((row) => {
    const item = itemById.get(row.itemId);
    const name = item?.name ?? 'El elemento seleccionado';
    if (!item) errors.push(`${name} ya no está activo. Quitalo y elegí otro.`);
    // A food that is counted or measured says how much the recipe takes: an empty amount used to count as one (M11).
    const needsAmount = item && carriesAmount(item) && (item.kind === 'ingredient' || item.kind === 'prep');
    const amount = parseOptionalDecimal(row.quantity);
    if (needsAmount && !amount) errors.push(`${name}: poné cuánto lleva.`);
    else if (item && carriesAmount(item) && amount === null) errors.push(`${name}: la cantidad debe ser un número mayor o igual a 0.`);
    if (row.groupId.trim() && !isSnakeCase(row.groupId.trim())) errors.push(`${name}: el identificador del grupo debe usar letras sin tildes, números y guiones bajos.`);
  });
  return errors;
}

export function buildAddRecipeWithItemsPayload(form: RecipeFormValues, itemById: Map<string, Item>) {
  const recipeId = form.id.trim();
  const recipe: AddRecipePayload = {
    id: recipeId,
    name: form.name.trim(),
    description: form.description.trim(),
    servings: parseOptionalDecimal(form.servings),
    time: parseOptionalDecimal(form.time),
    difficulty: form.difficulty.trim(),
    meal: form.meal,
    occasion: form.occasion.trim(),
    instructions: form.instructions.trim(),
    img: form.img.trim(),
    notes: form.notes.trim(),
    active: form.active,
  };
  const recipeItems: AddRecipeItemPayload[] = form.recipeItems.map((row) => {
    const groupId = row.groupId.trim();
    const item = itemById.get(row.itemId);
    const amount = !item || carriesAmount(item);
    return {
      recipeId,
      itemId: row.itemId.trim(),
      quantity: amount ? parseOptionalDecimal(row.quantity) : null,
      unit: amount ? item?.unit ?? row.unit.trim() : '',
      requirement: groupId || row.requirement !== 'optional' ? 'required' : 'optional',
      groupId,
      groupRule: groupId ? 'one_of' : '',
      notes: row.notes.trim(),
    };
  });
  return { recipe, recipeItems };
}

export function parseOptionalDecimal(value: string) {
  if (!value.trim()) return undefined;
  const parsed = Number(value.trim().replace(',', '.'));
  return !Number.isFinite(parsed) || parsed < 0 ? null : parsed;
}

export function normalizeText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();
}

export function createUniqueRecipeId(name: string, recipes: Recipe[]) {
  const base = normalizeText(name).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!base) return '';
  const existingIds = new Set(recipes.map((recipe) => recipe.id));
  let candidate = base;
  let suffix = 2;
  while (existingIds.has(candidate)) candidate = `${base}_${suffix++}`;
  return candidate;
}

export function createAlternativeGroupId(existing: string[]) {
  let suffix = 1;
  while (existing.includes(`alternativa_${suffix}`)) suffix += 1;
  return `alternativa_${suffix}`;
}

export function isSnakeCase(value: string) {
  return /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(value);
}

export function createOptionsFromValues(values: string[]): FieldOption[] {
  return values
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => ({ value, label: value.charAt(0).toLocaleUpperCase('es') + value.slice(1) }));
}

export function mergeOptions(...groups: FieldOption[][]) {
  const byValue = new Map<string, FieldOption>();
  groups.flat().forEach((option) => {
    const value = option.value.trim();
    const key = value.toLocaleLowerCase('es');
    if (value && !byValue.has(key)) byValue.set(key, { value, label: option.label });
  });
  return [...byValue.values()];
}
