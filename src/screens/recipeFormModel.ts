// Rules of the recipe form: validation and the payload of saveRecipe, to create a recipe or edit one.
import type {
  DifficultyLevel,
  FieldOption,
  Item,
  Recipe,
  RecipeFields,
  RecipeItem,
  RecipeItemGroupRule,
  RecipeRequirement,
  RecipeRowPayload,
  SaveRecipePayload,
} from '@/types';
import { GROUP_RULE_COUNT, countWord, groupSettings, rowsByGroup } from '../domain/groups.ts';
import { isByState, isDeductible, portionOf } from '../domain/measures.ts';
import { combineRepeatedRows } from '../domain/recipeRows.ts';
import { yieldShown, yieldStored } from '../domain/yield.ts';

// Each row of a group carries the group's rule and requirement, as in the sheet: the form changes them for the whole
// group at once (updateGroupSettings), so they always agree.
export type RecipeItemFormRow = {
  localId: string;
  itemId: string;
  quantity: string;
  requirement: RecipeRequirement;
  groupId: string;
  groupRule: RecipeItemGroupRule | '';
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
  // What it leaves to keep (backend 25): the food, and how much as its card shows it (jars of hummus).
  yieldItemId: string;
  yieldQuantity: string;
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
    yieldItemId: '',
    yieldQuantity: '',
  };
}

// Tools and what goes by state are just taken: no amount. Everything else, in its own unit.
export function carriesAmount(item: Pick<Item, 'kind' | 'track' | 'content'>) {
  return item.kind !== 'tool' && !isByState(item);
}

// `quantity`: where it starts, from suggestedQuantity; nothing leaves it empty.
export function createRecipeItemFormRow(item: Item, quantity: number | null = null): RecipeItemFormRow {
  return {
    localId: item.id,
    itemId: item.id,
    quantity: toText(quantity),
    requirement: 'required',
    groupId: '',
    groupRule: '',
    notes: '',
  };
}

// A row joins a group, leaves it or starts one. Joining takes the group's rule and requirement; a new group starts as
// «uno de estos»; a group renamed by hand keeps the row's.
export function moveRowToGroup(rows: RecipeItemFormRow[], localId: string, groupId: string, startsNew = false): RecipeItemFormRow[] {
  const id = groupId.trim();
  const member = rows.find(row => row.localId !== localId && id && row.groupId.trim() === id);
  return rows.map(row => {
    if (row.localId !== localId) return row;
    if (!id) return { ...row, groupId: '', groupRule: '' };
    if (member) return { ...row, groupId, groupRule: member.groupRule || 'one_of', requirement: member.requirement };
    return { ...row, groupId, groupRule: startsNew || !row.groupRule ? 'one_of' : row.groupRule };
  });
}

// The rule or the requirement of a whole group.
export function updateGroupSettings(rows: RecipeItemFormRow[], groupId: string, settings: Partial<Pick<RecipeItemFormRow, 'groupRule' | 'requirement'>>): RecipeItemFormRow[] {
  return rows.map(row => (groupId && row.groupId.trim() === groupId.trim() ? { ...row, ...settings } : row));
}

// Numbers as the form shows them: a decimal comma, nothing for no value.
const toText = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));

// Measures where 1 is next to nothing: until each food has its portion (Sprint 13), 1 would be 1 gram.
const BY_WEIGHT_OR_VOLUME = new Set(['g', 'ml', 'kg', 'l']);

// Where a new ingredient starts (Ángela, 24/11 and 25/11): one portion, when what is measured in grams or millilitres
// says how much one is (Sprint 13); else the amount the other recipes use most, as half an avocado, the smaller one
// when two are used as often; with no recipe to go by, 1. What goes by state, utensils and supplies take no amount, and
// grams and millilitres with nothing to go by stay empty. A recipe with the food in two rows counts their total, as
// everything that reads it does.
export function suggestedQuantity(item: Item, recipeItems: RecipeItem[], activeRecipeIds: ReadonlySet<string>): number | null {
  if (!isDeductible(item)) return null;
  const portion = portionOf(item);
  if (portion) return portion;
  const uses = new Map<number, number>();
  for (const row of combineRepeatedRows(recipeItems.filter(candidate => candidate.itemId === item.id && activeRecipeIds.has(candidate.recipeId)))) {
    if (row.quantity === null || !(row.quantity > 0)) continue;
    uses.set(row.quantity, (uses.get(row.quantity) ?? 0) + 1);
  }
  const [best] = [...uses].sort(([a, timesA], [b, timesB]) => timesB - timesA || a - b);
  if (best) return best[0];
  return BY_WEIGHT_OR_VOLUME.has(item.unit.trim().toLowerCase()) ? null : 1;
}

// A recipe to edit, as the form holds it. A food the sheet repeats becomes one row with the total (E8): the form
// keys its rows by food, and saving writes it once. A group whose rows disagree takes its first row's rule and
// requirement, as everything that reads it does, and saving writes them so. `itemById` turns what it leaves to keep into the containers the form shows.
export function buildEditFormValues(recipe: Recipe, recipeItems: RecipeItem[], itemById?: Map<string, Item>): RecipeFormValues {
  const rows = combineRepeatedRows(recipeItems.filter(row => row.recipeId === recipe.id));
  const settingsOf = new Map([...rowsByGroup(rows)].map(([groupId, members]) => [groupId, groupSettings(members)]));
  const yieldItem = recipe.yieldItemId ? itemById?.get(recipe.yieldItemId) : undefined;
  const yieldAmount = recipe.yieldQuantity ?? null;
  return {
    yieldItemId: recipe.yieldItemId ?? '',
    yieldQuantity: yieldItem && yieldAmount !== null ? toText(yieldShown(yieldItem, yieldAmount)) : '',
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
    recipeItems: rows.map(row => {
      const group = settingsOf.get(row.groupId);
      const optional = group ? group.optional : row.requirement === 'optional';
      return {
        localId: row.itemId,
        itemId: row.itemId,
        quantity: toText(row.quantity),
        requirement: optional ? 'optional' : 'required',
        groupId: row.groupId,
        groupRule: group ? group.rule : '',
        notes: row.notes,
      };
    }),
  };
}

// The id of a copy: the recipe's own with the next free number, `_2` first (Ángela, 25/11). Archived recipes count,
// and a copy of a copy goes on counting: rice_with_chicken_2 gives rice_with_chicken_3.
export function copyRecipeId(id: string, recipes: Pick<Recipe, 'id'>[]): string {
  const taken = new Set(recipes.map(recipe => recipe.id));
  const base = id.replace(/_\d+$/, '');
  let number = 2;
  while (taken.has(`${base}_${number}`)) number += 1;
  return `${base}_${number}`;
}

// A copy to start a new recipe from: everything as the recipe has it, with «(copia)» in the name and the id of
// copyRecipeId, written already in case only the name has to change. Saving it creates a new recipe.
export function buildCopyFormValues(recipe: Recipe, recipeItems: RecipeItem[], recipes: Pick<Recipe, 'id'>[], itemById?: Map<string, Item>): RecipeFormValues {
  return { ...buildEditFormValues(recipe, recipeItems, itemById), id: copyRecipeId(recipe.id, recipes), name: `${recipe.name} (copia)`, active: true };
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
  // What it leaves to keep: a food of the kitchen, and how much unless it goes by state.
  if (form.yieldItemId) {
    const yieldItem = itemById.get(form.yieldItemId);
    const amount = parseOptionalDecimal(form.yieldQuantity);
    if (!yieldItem || !yieldItem.active) errors.push('Lo que deja para guardar ya no está en tu cocina: elegí otro, o nada.');
    else if (!isByState(yieldItem) && !(typeof amount === 'number' && amount > 0)) errors.push(`Poné cuánto ${yieldItem.name} rinde la receta.`);
  }
  // A group cannot take more options than it has.
  rowsByGroup(form.recipeItems.map(row => ({ ...row, groupId: row.groupId.trim() }))).forEach(members => {
    const count = GROUP_RULE_COUNT[members[0].groupRule || 'one_of'];
    if (members.length >= count) return;
    const names = members.map(row => itemById.get(row.itemId)?.name ?? row.itemId).join(', ');
    errors.push(`El grupo de ${names} pide ${countWord(count)} y tiene ${members.length === 1 ? 'una opción' : `${countWord(members.length)} opciones`}: sumale opciones o pedí menos.`);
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
    ...yieldFields(form, itemById),
  };
  const recipeItems: RecipeRowPayload[] = form.recipeItems.map((row) => {
    const groupId = row.groupId.trim();
    const item = itemById.get(row.itemId);
    const amount = !item || carriesAmount(item);
    return {
      itemId: row.itemId.trim(),
      quantity: amount ? parseOptionalDecimal(row.quantity) ?? null : null,
      requirement: row.requirement === 'optional' ? 'optional' : 'required',
      groupId,
      groupRule: groupId ? row.groupRule || 'one_of' : '',
      notes: row.notes.trim(),
    };
  });
  return editingId
    ? { originalId: editingId, recipe: fields, recipeItems }
    : { recipe: { id: form.id.trim(), ...fields, active: true }, recipeItems };
}

// What it leaves to keep, as the sheet keeps it: the amount in the food's own unit (1 jar of hummus is 250 g).
function yieldFields(form: RecipeFormValues, itemById: Map<string, Item>): Pick<RecipeFields, 'yieldItemId' | 'yieldQuantity'> {
  const item = form.yieldItemId ? itemById.get(form.yieldItemId) : undefined;
  const amount = parseOptionalDecimal(form.yieldQuantity);
  return {
    yieldItemId: form.yieldItemId,
    yieldQuantity: item && !isByState(item) && typeof amount === 'number' && amount > 0 ? yieldStored(item, amount) : null,
  };
}

export function parseOptionalDecimal(value: string) {
  if (!value.trim()) return undefined;
  const parsed = Number(value.trim().replace(',', '.'));
  return !Number.isFinite(parsed) || parsed < 0 ? null : parsed;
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
