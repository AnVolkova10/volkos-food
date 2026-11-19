// Rules of the recipe form: validation and the payload of saveRecipe, to create a recipe or edit one.
import type {
  DifficultyLevel,
  FieldOption,
  Item,
  Recipe,
  RecipeFields,
  RecipeItem,
  RecipeRequirement,
  RecipeRowPayload,
  SaveRecipePayload,
} from '@/types';
import { isByState } from '../domain/measures.ts';
import { combineRepeatedRows } from '../domain/recipeRows.ts';

export type RecipeItemFormRow = {
  localId: string;
  itemId: string;
  quantity: string;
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
  // '' for none, or '1' to '5'.
  difficulty: string;
  meal: string[];
  occasion: string[];
  flavor: string[];
  instructions: string;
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
    difficulty: '',
    meal: [],
    occasion: [],
    flavor: [],
    instructions: '',
    notes: '',
    active: true,
    recipeItems: [],
  };
}

// Tools and what goes by state are just taken: no amount. Everything else, in its own unit.
export function carriesAmount(item: Pick<Item, 'kind' | 'track' | 'content'>) {
  return item.kind !== 'tool' && !isByState(item);
}

export function createRecipeItemFormRow(item: Item): RecipeItemFormRow {
  return {
    localId: item.id,
    itemId: item.id,
    quantity: '',
    requirement: 'required',
    groupId: '',
    notes: '',
  };
}

// Numbers as the form shows them: a decimal comma, nothing for no value.
const toText = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));

// A recipe to edit, as the form holds it. A food the sheet repeats becomes one row with the total (E8): the form
// keys its rows by food, and saving writes it once.
export function buildEditFormValues(recipe: Recipe, recipeItems: RecipeItem[]): RecipeFormValues {
  return {
    id: recipe.id,
    name: recipe.name,
    description: recipe.description,
    servings: toText(recipe.servings),
    time: toText(recipe.time),
    difficulty: recipe.difficulty === null ? '' : String(recipe.difficulty),
    meal: recipe.meal,
    occasion: recipe.occasion,
    flavor: recipe.flavor,
    instructions: recipe.instructions,
    notes: recipe.notes,
    active: recipe.active,
    recipeItems: combineRepeatedRows(recipeItems.filter(row => row.recipeId === recipe.id)).map(row => ({
      localId: row.itemId,
      itemId: row.itemId,
      quantity: toText(row.quantity),
      requirement: row.requirement === 'optional' ? 'optional' : 'required',
      groupId: row.groupId,
      notes: row.notes,
    })),
  };
}

// `editingId`: the recipe being edited keeps its id, so it does not clash with itself.
export function validateRecipeForm(form: RecipeFormValues, recipes: Recipe[], itemById: Map<string, Item>, editingId?: string) {
  const errors: string[] = [];
  const id = form.id.trim();
  if (!form.name.trim()) errors.push('Dale un nombre a la receta.');
  // The id is typed, in English, and never made up from the name (19/11).
  if (!id) errors.push('Poné un identificador, en inglés: por ejemplo, «egg_toast».');
  else if (!isSnakeCase(id)) errors.push('El identificador va en minúsculas, sin tildes ni espacios, con las palabras unidas por _: por ejemplo, «egg_toast».');
  else if (!editingId && recipes.some((recipe) => recipe.id === id)) errors.push('Ese identificador ya lo tiene otra receta: elegí otro.');
  if (parseOptionalDecimal(form.servings) === null) errors.push('Las porciones deben ser un número mayor o igual a 0.');
  if (parseOptionalDecimal(form.time) === null) errors.push('El tiempo debe ser un número mayor o igual a 0.');
  if (form.recipeItems.length === 0) errors.push('Sumá al menos un ingrediente, utensilio o insumo.');
  form.recipeItems.forEach((row) => {
    const item = itemById.get(row.itemId);
    const name = item?.name ?? row.itemId;
    if (!item) errors.push(`${name} ya no está en tu cocina. Quitalo y elegí otro.`);
    else if (!item.active) errors.push(`${name} está archivado: quitalo, o recuperalo desde Ajustes.`);
    // A food that is counted or measured says how much the recipe takes: an empty amount used to count as one (M11).
    const needsAmount = item && carriesAmount(item) && (item.kind === 'ingredient' || item.kind === 'prep');
    const amount = parseOptionalDecimal(row.quantity);
    if (needsAmount && !amount) errors.push(`${name}: poné cuánto lleva.`);
    else if (item && carriesAmount(item) && amount === null) errors.push(`${name}: la cantidad debe ser un número mayor o igual a 0.`);
    if (row.groupId.trim() && !isSnakeCase(row.groupId.trim())) errors.push(`${name}: el identificador del grupo debe usar letras sin tildes, números y guiones bajos.`);
  });
  return errors;
}

// The whole recipe in one request. Creating sends the id and starts it in the recipe book; editing sends every
// column but the id (an emptied field is sent empty, so it is cleared) and the whole list of ingredients, which
// replaces the one in the sheet.
export function buildSaveRecipePayload(form: RecipeFormValues, itemById: Map<string, Item>, editingId?: string): SaveRecipePayload {
  const fields: Omit<RecipeFields, 'id'> = {
    name: form.name.trim(),
    description: form.description.trim(),
    servings: parseOptionalDecimal(form.servings) ?? null,
    time: parseOptionalDecimal(form.time) ?? null,
    difficulty: form.difficulty ? (Number(form.difficulty) as DifficultyLevel) : null,
    meal: form.meal,
    occasion: form.occasion,
    flavor: form.flavor,
    instructions: form.instructions.trim(),
    notes: form.notes.trim(),
  };
  const recipeItems: RecipeRowPayload[] = form.recipeItems.map((row) => {
    const groupId = row.groupId.trim();
    const item = itemById.get(row.itemId);
    const amount = !item || carriesAmount(item);
    return {
      itemId: row.itemId.trim(),
      quantity: amount ? parseOptionalDecimal(row.quantity) ?? null : null,
      requirement: groupId || row.requirement !== 'optional' ? 'required' : 'optional',
      groupId,
      groupRule: groupId ? 'one_of' : '',
      notes: row.notes.trim(),
    };
  });
  return editingId
    ? { originalId: editingId, recipe: fields, recipeItems }
    : { recipe: { id: form.id.trim(), ...fields, active: true }, recipeItems };
}

export function parseOptionalDecimal(value: string) {
  if (!value.trim()) return undefined;
  const parsed = Number(value.trim().replace(',', '.'));
  return !Number.isFinite(parsed) || parsed < 0 ? null : parsed;
}

export function normalizeText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();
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
