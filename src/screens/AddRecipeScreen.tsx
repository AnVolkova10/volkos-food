import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import {
  ITEM_UNIT_OPTIONS,
  RECIPE_DIFFICULTY_OPTIONS,
  RECIPE_MEAL_OPTIONS,
  RECIPE_OCCASION_OPTIONS,
  RECIPE_REQUIREMENT_OPTIONS,
} from '@/consts';
import { useStore } from '@/store/useStore';
import type {
  AddRecipeItemPayload,
  AddRecipePayload,
  FieldOption,
  Item,
  Recipe,
  RecipeRequirement,
} from '@/types';
import styles from './AddRecipeScreen.module.css';

type AddRecipeScreenProps = {
  onSaved: (recipeId: string) => void;
  onBack?: () => void;
};

type RecipeItemFormRow = {
  localId: string;
  itemId: string;
  quantity: string;
  unit: string;
  requirement: RecipeRequirement;
  groupId: string;
  notes: string;
};

type RecipeFormValues = {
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

const pickerKinds = [
  { value: 'food', label: 'Alimentos' },
  { value: 'tool', label: 'Utensilios' },
  { value: 'supply', label: 'Insumos' },
] as const;

export function AddRecipeScreen({ onSaved, onBack }: AddRecipeScreenProps) {
  const items = useStore((state) => state.items);
  const recipes = useStore((state) => state.recipes);
  const isLoadingItems = useStore((state) => state.isLoadingItems);
  const isLoadingRecipes = useStore((state) => state.isLoadingRecipes);
  const hasLoadedItems = useStore((state) => state.hasLoadedItems);
  const hasLoadedRecipes = useStore((state) => state.hasLoadedRecipes);
  const isSaving = useStore((state) => state.isSaving);
  const error = useStore((state) => state.error);
  const loadItems = useStore((state) => state.loadItems);
  const loadRecipes = useStore((state) => state.loadRecipes);
  const addRecipeWithItems = useStore((state) => state.addRecipeWithItems);

  const [form, setForm] = useState<RecipeFormValues>(createInitialFormValues);
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [useManualId, setUseManualId] = useState(false);
  const [search, setSearch] = useState('');
  const [pickerKind, setPickerKind] = useState<(typeof pickerKinds)[number]['value']>('food');
  const [partialSavedRecipeId, setPartialSavedRecipeId] = useState<string | null>(null);
  const [dismissedError, setDismissedError] = useState<typeof error>(null);

  useEffect(() => {
    if (!hasLoadedItems) void loadItems();
    if (!hasLoadedRecipes) void loadRecipes();
  }, [hasLoadedItems, hasLoadedRecipes, loadItems, loadRecipes]);

  const activeItems = useMemo(
    () => [...items]
      .filter((item) => item.active)
      .sort((first, second) => first.name.localeCompare(second.name, 'es')),
    [items],
  );
  const itemById = useMemo(
    () => new Map(activeItems.map((item) => [item.id, item])),
    [activeItems],
  );
  const selectedItemIds = new Set(form.recipeItems.map((row) => row.itemId));
  const matchingItems = activeItems.filter((item) => {
    const matchesKind = pickerKind === 'food'
      ? item.kind === 'ingredient' || item.kind === 'prep'
      : item.kind === pickerKind;
    return matchesKind && normalizeText(`${item.name} ${item.cat}`).includes(normalizeText(search));
  });
  const effectiveForm = {
    ...form,
    id: partialSavedRecipeId ?? (useManualId ? form.id : createUniqueRecipeId(form.name, recipes)),
  };
  const visibleError = error !== dismissedError ? error : null;
  const validationErrors = validateRecipeForm(effectiveForm, recipes, itemById);
  const visibleValidationErrors = !isSaving && hasTriedSubmit ? validationErrors : [];
  const isLoadingInitialData = !hasLoadedItems || !hasLoadedRecipes;
  const isLoading = isLoadingItems || isLoadingRecipes;
  const mealOptions = mergeOptions(
    RECIPE_MEAL_OPTIONS,
    createOptionsFromValues(recipes.flatMap((recipe) => recipe.meal)),
    createOptionsFromValues(form.meal),
  );
  const difficultyOptions = mergeOptions(
    RECIPE_DIFFICULTY_OPTIONS,
    createOptionsFromValues(recipes.map((recipe) => recipe.difficulty)),
  );
  const occasionOptions = mergeOptions(
    RECIPE_OCCASION_OPTIONS,
    createOptionsFromValues(recipes.map((recipe) => recipe.occasion)),
  );
  const unitOptions = mergeOptions(
    ITEM_UNIT_OPTIONS,
    createOptionsFromValues(items.map((item) => item.unit)),
    createOptionsFromValues(form.recipeItems.map((row) => row.unit)),
  );
  const alternativeGroupIds = [...new Set(form.recipeItems.map((row) => row.groupId.trim()).filter(Boolean))];
  const alternativeGroups = alternativeGroupIds.map((groupId, index) => ({
    value: groupId,
    label: `Grupo ${index + 1} · ${form.recipeItems
      .filter((row) => row.groupId.trim() === groupId)
      .map((row) => itemById.get(row.itemId)?.name ?? '')
      .filter(Boolean)
      .join(' / ')}`,
  }));

  const updateField = <TField extends keyof RecipeFormValues>(field: TField, value: RecipeFormValues[TField]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };
  const updateRecipeItemField = <TField extends keyof RecipeItemFormRow>(
    localId: string,
    field: TField,
    value: RecipeItemFormRow[TField],
  ) => {
    setForm((current) => ({
      ...current,
      recipeItems: current.recipeItems.map((row) =>
        row.localId === localId ? { ...row, [field]: value } : row,
      ),
    }));
  };
  const updateRecipeItemGroupId = (localId: string, value: string) => {
    const groupId = value === '__new__' ? createAlternativeGroupId(alternativeGroupIds) : value;
    setForm((current) => ({
      ...current,
      recipeItems: current.recipeItems.map((row) => row.localId === localId
        ? { ...row, groupId, requirement: groupId.trim() ? 'required' : row.requirement }
        : row),
    }));
  };
  const addIngredient = (item: Item) => {
    setForm((current) => current.recipeItems.some((row) => row.itemId === item.id) ? current : {
      ...current, recipeItems: [...current.recipeItems, createRecipeItemFormRow(item)],
    });
  };
  const resetForm = () => {
    setForm(createInitialFormValues());
    setHasTriedSubmit(false);
    setUseManualId(false);
    setSearch('');
    setPickerKind('food');
    setPartialSavedRecipeId(null);
  };

  const submitRecipe = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving || partialSavedRecipeId) return;
    setHasTriedSubmit(true);
    if (validationErrors.length > 0) {
      requestAnimationFrame(() => document.getElementById('recipe-validation')?.focus());
      return;
    }
    setHasTriedSubmit(false);
    const submittedId = effectiveForm.id;
    const savedRecipe = await addRecipeWithItems(
      buildAddRecipeWithItemsPayload(effectiveForm, itemById),
    );
    if (!savedRecipe) {
      // Recipe creation precedes ingredient requests. Never create it twice
      // when the store reports an incomplete ingredient save.
      if (useStore.getState().recipes.some((recipe) => recipe.id === submittedId)) {
        setPartialSavedRecipeId(submittedId);
      }
      return;
    }
    resetForm();
    onSaved(savedRecipe.id);
  };

  return (
    <section className={styles.page} aria-labelledby="add-recipe-title">
      {onBack ? <button type="button" className={styles.back} onClick={onBack} disabled={isSaving}><span aria-hidden="true">←</span> Volver a mi cocina</button> : null}
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>EL RECETARIO · NUEVA RECETA</p>
          <h1 id="add-recipe-title">Tu próxima receta.</h1>
          <p>Guardá eso que te gusta cocinar. El resto, a tu ritmo.</p>
        </div>
        <span className={styles.headingVisual} aria-hidden="true"><FoodVisual value="🥣" /></span>
      </header>

      {isLoadingInitialData ? (
        <div className={styles.notice} role="status">
          {isLoading ? 'Estamos preparando tus alimentos y recetas…' : 'No pudimos cargar todo lo necesario para guardar.'}
          {!isLoading ? <button type="button" className={styles.textButton} onClick={() => { if (!hasLoadedItems) void loadItems(); if (!hasLoadedRecipes) void loadRecipes(); }}>Volver a intentar</button> : null}
        </div>
      ) : null}
      {partialSavedRecipeId ? (
        <div className={`${styles.notice} ${styles.error}`} role="alert">
          <strong>La receta se creó, pero algunos ingredientes no se guardaron.</strong>
          <p>Tu borrador sigue acá. Revisá la ficha antes de continuar para evitar una receta duplicada.</p>
          {visibleError ? <p className={styles.errorDetail}>{visibleError.message}</p> : null}
          <button type="button" className={styles.textButton} onClick={() => onSaved(partialSavedRecipeId)}>Revisar receta creada →</button>
          <button type="button" className={styles.textButton} onClick={() => { resetForm(); setDismissedError(error); }}>Empezar otra receta</button>
        </div>
      ) : visibleError ? (
        <div className={`${styles.notice} ${styles.error}`} role="alert"><strong>No se pudo completar la operación.</strong><p>{visibleError.message}</p><p>Los datos que escribiste siguen acá.</p></div>
      ) : null}
      {visibleValidationErrors.length > 0 ? (
        <div id="recipe-validation" className={`${styles.notice} ${styles.error}`} role="alert" tabIndex={-1}>
          <strong>Falta un pequeño ajuste.</strong><ul>{visibleValidationErrors.map((message) => <li key={message}>{message}</li>)}</ul>
        </div>
      ) : null}

      <form onSubmit={submitRecipe} noValidate>
        <fieldset className={styles.formBody} disabled={isSaving || Boolean(partialSavedRecipeId)}>
          <section className={styles.section}>
            <SectionHeader number="01" title="¿Qué vamos a preparar?" />
            <label className={`${styles.field} ${styles.nameField}`}>
              <span>Nombre de la receta <span className={styles.required}>*</span></span>
              <input autoComplete="off" value={form.name} onChange={(event) => updateField('name', event.target.value)} placeholder="Ej. Tostadas con palta" aria-required="true" aria-invalid={hasTriedSubmit && !form.name.trim()} />
            </label>
            <div className={styles.twoColumns}>
              <TextField label="Tiempo · minutos" value={form.time} onChange={(value) => updateField('time', value)} inputMode="decimal" placeholder="Ej. 15" />
              <TextField label="Porciones" value={form.servings} onChange={(value) => updateField('servings', value)} inputMode="decimal" placeholder="Ej. 2" />
            </div>
          </section>

          <section className={styles.section}>
            <SectionHeader number="02" title="Lo que lleva" subtitle="Buscá y tocá para sumar. Después, ajustá las cantidades." />
            <div className={styles.picker}>
              <label className={styles.search}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 4.5 4.5" /></svg>
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar en tus alimentos…" aria-label="Buscar alimentos, utensilios o insumos para la receta" autoComplete="off" />
              </label>
              <div className={styles.kindTabs} aria-label="Tipo de elemento">
                {pickerKinds.map((kind) => <button type="button" key={kind.value} className={pickerKind === kind.value ? styles.selectedTab : ''} aria-pressed={pickerKind === kind.value} onClick={() => setPickerKind(kind.value)}>{kind.label}</button>)}
              </div>
              <div className={styles.pickerResults}>
                {matchingItems.map((item) => {
                  const isSelected = selectedItemIds.has(item.id);
                  return (
                    <button key={item.id} type="button" className={`${styles.pickerItem} ${isSelected ? styles.picked : ''}`} onClick={() => addIngredient(item)} disabled={isSelected} aria-label={`${isSelected ? 'Ya agregado' : 'Agregar'}: ${item.name}`}>
                      <span className={styles.pickerVisual}><FoodVisual value={item.img} category={item.cat} kind={item.kind} /></span>
                      <span>{item.name}</span><span className={styles.pickerAdd} aria-hidden="true">{isSelected ? '✓' : '+'}</span>
                    </button>
                  );
                })}
                {matchingItems.length === 0 ? <p className={styles.emptySearch}>{isLoadingItems ? 'Cargando tus alimentos…' : activeItems.length === 0 ? 'Primero agregá alimentos a tu cocina para usarlos en una receta.' : search ? 'No encontramos ese nombre. Probá otra búsqueda o categoría.' : 'Todavía no hay elementos en esta categoría.'}</p> : null}
              </div>
            </div>
            {form.recipeItems.length > 0 ? (
              <div className={styles.ingredients}>
                <div className={styles.listHeading}><h3>En esta receta</h3><span aria-live="polite">{form.recipeItems.length} {form.recipeItems.length === 1 ? 'elemento' : 'elementos'}</span></div>
                {form.recipeItems.map((row) => <RecipeItemFormRowView key={row.localId} recipeItem={row} item={itemById.get(row.itemId)} unitOptions={unitOptions} alternativeGroups={alternativeGroups} onUpdateField={updateRecipeItemField} onUpdateGroupId={updateRecipeItemGroupId} onRemove={() => setForm((current) => ({ ...current, recipeItems: current.recipeItems.filter((item) => item.localId !== row.localId) }))} />)}
              </div>
            ) : <p className={styles.ingredientHint}>Tu receta empieza con un ingrediente. Elegilo arriba.</p>}
          </section>

          <section className={styles.section}>
            <SectionHeader number="03" title="Contá cómo se hace" subtitle="Las instrucciones son opcionales. Si las sumás, escribilas a tu manera." />
            <TextareaField label="Preparación (opcional)" value={form.instructions} onChange={(value) => updateField('instructions', value)} placeholder={'1. Prepará los ingredientes.\n2. Contá los pasos a tu manera.\n3. ¡A la mesa!'} rows={6} />
          </section>

          <details className={styles.extras}>
            <summary><span>Más detalles, a tu ritmo</span><span className={styles.extraLabel}>Opcional</span></summary>
            <div className={styles.extrasContent}>
              <TextareaField label="Una descripción corta" value={form.description} onChange={(value) => updateField('description', value)} placeholder="¿Qué hace especial a esta receta?" rows={2} />
              <div className={styles.twoColumns}>
                <SelectField label="Dificultad" value={form.difficulty} onChange={(value) => updateField('difficulty', value)} options={difficultyOptions} placeholder="Elegí la dificultad" />
                <SelectField label="Ideal para" value={form.occasion} onChange={(value) => updateField('occasion', value)} options={occasionOptions} placeholder="Elegí una ocasión" />
              </div>
              <MultiSelectField label="Momento del día" values={form.meal} onChange={(values) => updateField('meal', values)} options={mealOptions} />
              <div className={styles.twoColumns}>
                <TextField label="Emoji o imagen" value={form.img} onChange={(value) => updateField('img', value)} placeholder="🥑" />
                <label className={styles.checkbox}><input type="checkbox" checked={form.active} onChange={(event) => updateField('active', event.target.checked)} />Mostrar en mi recetario</label>
              </div>
              <TextareaField label="Notas" value={form.notes} onChange={(value) => updateField('notes', value)} placeholder="Un consejo, una variación, un recordatorio…" rows={2} />
              <div className={styles.idDetails}>
                <TextField label="Identificador" value={effectiveForm.id} onChange={(value) => { setUseManualId(true); updateField('id', value); }} placeholder="Se genera con el nombre" />
                <p>Se genera automáticamente. Si lo cambiás, usá letras sin tildes, números y guiones bajos.</p>
                {useManualId ? <button type="button" className={styles.textButton} onClick={() => setUseManualId(false)}>Usar identificador automático</button> : null}
              </div>
            </div>
          </details>
        </fieldset>

        <div className={styles.actionBar}>
          <div className={styles.saveHint}><span aria-hidden="true">✦</span><span>{isSaving ? 'Guardando en tu recetario…' : partialSavedRecipeId ? 'Revisá la receta creada para continuar.' : 'Tu próxima comida, un poco más fácil.'}</span></div>
          <button className={styles.saveButton} type="submit" disabled={isSaving || isLoadingInitialData || Boolean(partialSavedRecipeId)}>{isSaving ? 'Guardando…' : 'Guardar receta'}<span aria-hidden="true">→</span></button>
        </div>
      </form>
    </section>
  );
}

type RecipeItemFormRowViewProps = {
  recipeItem: RecipeItemFormRow;
  item?: Item;
  unitOptions: FieldOption[];
  alternativeGroups: FieldOption[];
  onUpdateField: <TField extends keyof RecipeItemFormRow>(localId: string, field: TField, value: RecipeItemFormRow[TField]) => void;
  onUpdateGroupId: (localId: string, value: string) => void;
  onRemove: () => void;
};

function RecipeItemFormRowView({ recipeItem, item, unitOptions, alternativeGroups, onUpdateField, onUpdateGroupId, onRemove }: RecipeItemFormRowViewProps) {
  const isAlternative = Boolean(recipeItem.groupId.trim());
  return (
    <article className={styles.ingredientRow}>
      <div className={styles.ingredientMain}>
        <span className={styles.rowVisual}><FoodVisual value={item?.img} category={item?.cat} kind={item?.kind} /></span>
        <div className={styles.ingredientName}>
          <h4>{item?.name ?? recipeItem.itemId}</h4>
          <p>{isAlternative ? 'Alternativa' : recipeItem.requirement === 'optional' ? 'Opcional' : recipeItem.requirement === 'base' ? 'Básico requerido' : item?.kind === 'tool' ? 'Utensilio' : item?.kind === 'supply' ? 'Insumo' : 'Ingrediente'}</p>
        </div>
        <button className={styles.removeButton} type="button" onClick={onRemove} aria-label={`Quitar ${item?.name ?? 'elemento'}`}><span aria-hidden="true">×</span></button>
      </div>
      <div className={styles.quantityFields}>
        <TextField label="Cantidad" value={recipeItem.quantity} onChange={(value) => onUpdateField(recipeItem.localId, 'quantity', value)} inputMode="decimal" placeholder="1" />
        <SelectField label="Unidad" value={recipeItem.unit} onChange={(value) => onUpdateField(recipeItem.localId, 'unit', value)} options={unitOptions} placeholder="Sin unidad" />
      </div>
      <details className={styles.rowDetails}>
        <summary>Opciones de este {item?.kind === 'tool' ? 'utensilio' : item?.kind === 'supply' ? 'insumo' : 'ingrediente'}</summary>
        <div className={styles.rowDetailsContent}>
          <div className={styles.twoColumns}>
            <SelectField label="Uso en la receta" value={isAlternative ? 'required' : recipeItem.requirement} onChange={(value) => onUpdateField(recipeItem.localId, 'requirement', value as RecipeRequirement)} options={RECIPE_REQUIREMENT_OPTIONS} disabled={isAlternative} />
            <SelectField label="Grupo de alternativas" value={recipeItem.groupId} onChange={(value) => onUpdateGroupId(recipeItem.localId, value)} options={[{ value: '', label: 'Sin alternativas' }, ...alternativeGroups, { value: '__new__', label: '+ Crear grupo de alternativas' }]} />
          </div>
          <p className={styles.fieldHint}>{isAlternative ? 'Con uno de los elementos de este grupo alcanza. Para sumar otra opción, asignale el mismo grupo.' : 'Los opcionales no bloquean la receta. Los básicos también son necesarios para prepararla.'}</p>
          <TextField label="Nota para este ingrediente" value={recipeItem.notes} onChange={(value) => onUpdateField(recipeItem.localId, 'notes', value)} placeholder="Ej. picado fino, a temperatura ambiente…" />
          {isAlternative ? <TextField label="Identificador del grupo" value={recipeItem.groupId} onChange={(value) => onUpdateGroupId(recipeItem.localId, value)} placeholder="alternativa_1" /> : null}
        </div>
      </details>
    </article>
  );
}

function SectionHeader({ number, title, subtitle }: { number: string; title: string; subtitle?: string }) {
  return (
    <div className={styles.sectionHeading}>
      <span className={styles.sectionNumber}>{number}</span>
      <div>
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
    </div>
  );
}

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputMode?: 'decimal' | 'text';
};

function TextField({ label, value, onChange, placeholder, inputMode = 'text' }: TextFieldProps) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <input
        inputMode={inputMode}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

type SelectFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: FieldOption[];
  placeholder?: string;
  disabled?: boolean;
};

function SelectField({ label, value, onChange, options, placeholder, disabled = false }: SelectFieldProps) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled}>
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

type MultiSelectFieldProps = {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  options: FieldOption[];
};

function MultiSelectField({ label, values, onChange, options }: MultiSelectFieldProps) {
  return (
    <fieldset className={styles.multiSelect}>
      <legend>{label}</legend>
      <div>
        {options.map((option) => {
          const selected = values.includes(option.value);
          return (
            <button
              type="button"
              key={option.value}
              aria-pressed={selected}
              className={selected ? styles.selectedChip : ''}
              onClick={() => onChange(selected
                ? values.filter((value) => value !== option.value)
                : [...values, option.value])}
            >{option.label}</button>
          );
        })}
      </div>
    </fieldset>
  );
}

type TextareaFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
};

function TextareaField({ label, value, onChange, placeholder, rows = 3 }: TextareaFieldProps) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <textarea
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function createInitialFormValues(): RecipeFormValues {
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

function createRecipeItemFormRow(item: Item): RecipeItemFormRow {
  return {
    localId: item.id,
    itemId: item.id,
    quantity: '',
    unit: item.unit,
    requirement: 'required',
    groupId: '',
    notes: '',
  };
}

function validateRecipeForm(form: RecipeFormValues, recipes: Recipe[], itemById: Map<string, Item>) {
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
    const name = itemById.get(row.itemId)?.name ?? 'El elemento seleccionado';
    if (!itemById.has(row.itemId)) errors.push(`${name} ya no está activo. Quitalo y elegí otro.`);
    if (parseOptionalDecimal(row.quantity) === null) errors.push(`${name}: la cantidad debe ser un número mayor o igual a 0.`);
    if (row.groupId.trim() && !isSnakeCase(row.groupId.trim())) errors.push(`${name}: el identificador del grupo debe usar letras sin tildes, números y guiones bajos.`);
  });
  return errors;
}

function buildAddRecipeWithItemsPayload(form: RecipeFormValues, itemById: Map<string, Item>) {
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
    return {
      recipeId,
      itemId: row.itemId.trim(),
      quantity: parseOptionalDecimal(row.quantity),
      unit: row.unit.trim() || itemById.get(row.itemId)?.unit || '',
      requirement: groupId ? 'required' : row.requirement,
      groupId,
      groupRule: groupId ? 'one_of' : '',
      notes: row.notes.trim(),
    };
  });
  return { recipe, recipeItems };
}

function parseOptionalDecimal(value: string) {
  if (!value.trim()) return undefined;
  const parsed = Number(value.trim().replace(',', '.'));
  return !Number.isFinite(parsed) || parsed < 0 ? null : parsed;
}

function normalizeText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();
}

function createUniqueRecipeId(name: string, recipes: Recipe[]) {
  const base = normalizeText(name).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!base) return '';
  const existingIds = new Set(recipes.map((recipe) => recipe.id));
  let candidate = base;
  let suffix = 2;
  while (existingIds.has(candidate)) candidate = `${base}_${suffix++}`;
  return candidate;
}

function createAlternativeGroupId(existing: string[]) {
  let suffix = 1;
  while (existing.includes(`alternativa_${suffix}`)) suffix += 1;
  return `alternativa_${suffix}`;
}

function isSnakeCase(value: string) {
  return /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(value);
}

function createOptionsFromValues(values: string[]): FieldOption[] {
  return values
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => ({ value, label: value.charAt(0).toLocaleUpperCase('es') + value.slice(1) }));
}

function mergeOptions(...groups: FieldOption[][]) {
  const byValue = new Map<string, FieldOption>();
  groups.flat().forEach((option) => {
    const value = option.value.trim();
    const key = value.toLocaleLowerCase('es');
    if (value && !byValue.has(key)) byValue.set(key, { value, label: option.label });
  });
  return [...byValue.values()];
}
