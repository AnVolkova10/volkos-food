import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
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

type AddRecipeScreenProps = {
  onSaved: (recipeId: string) => void;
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

export function AddRecipeScreen({ onSaved }: AddRecipeScreenProps) {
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

  const [form, setForm] = useState<RecipeFormValues>(
    createInitialFormValues,
  );
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    if (!hasLoadedItems) {
      void loadItems();
    }

    if (!hasLoadedRecipes) {
      void loadRecipes();
    }
  }, [hasLoadedItems, hasLoadedRecipes, loadItems, loadRecipes]);

  const activeItems = useMemo(
    () =>
      [...items]
        .filter((item) => item.active)
        .sort((firstItem, secondItem) =>
          firstItem.name.localeCompare(secondItem.name, 'es'),
        ),
    [items],
  );
  const itemById = useMemo(
    () => new Map(activeItems.map((item) => [item.id, item])),
    [activeItems],
  );
  const itemOptions = useMemo(
    () =>
      activeItems.map((item) => ({
        value: item.id,
        label: `${item.img ? `${item.img} ` : ''}${item.name} (${item.id})`,
      })),
    [activeItems],
  );
  const mealOptions = mergeOptions(
    RECIPE_MEAL_OPTIONS,
    createOptionsFromValues(recipes.flatMap((recipe) => recipe.meal)),
    createOptionsFromValues(form.meal),
  );
  const difficultyOptions = mergeOptions(
    RECIPE_DIFFICULTY_OPTIONS,
    createOptionsFromValues(recipes.map((recipe) => recipe.difficulty)),
    createOptionsFromValues([form.difficulty]),
  );
  const occasionOptions = mergeOptions(
    RECIPE_OCCASION_OPTIONS,
    createOptionsFromValues(recipes.map((recipe) => recipe.occasion)),
    createOptionsFromValues([form.occasion]),
  );
  const unitOptions = mergeOptions(
    ITEM_UNIT_OPTIONS,
    createOptionsFromValues(items.map((item) => item.unit)),
    createOptionsFromValues(form.recipeItems.map((recipeItem) => recipeItem.unit)),
  );
  const validationErrors = validateRecipeForm(form, recipes, itemById);
  const visibleValidationErrors =
    !isSaving && hasTriedSubmit ? validationErrors : [];
  const isLoadingInitialData =
    (isLoadingItems && !hasLoadedItems)
    || (isLoadingRecipes && !hasLoadedRecipes);

  const updateField = <TField extends keyof RecipeFormValues>(
    field: TField,
    value: RecipeFormValues[TField],
  ) => {
    setForm((currentForm) => ({
      ...currentForm,
      [field]: value,
    }));
  };

  const updateRecipeItem = (
    localId: string,
    updater: (recipeItem: RecipeItemFormRow) => RecipeItemFormRow,
  ) => {
    setForm((currentForm) => ({
      ...currentForm,
      recipeItems: currentForm.recipeItems.map((recipeItem) =>
        recipeItem.localId === localId ? updater(recipeItem) : recipeItem,
      ),
    }));
  };

  const updateRecipeItemField = <TField extends keyof RecipeItemFormRow>(
    localId: string,
    field: TField,
    value: RecipeItemFormRow[TField],
  ) => {
    updateRecipeItem(localId, (recipeItem) => ({
      ...recipeItem,
      [field]: value,
    }));
  };

  const updateRecipeItemId = (localId: string, itemId: string) => {
    const selectedItem = itemById.get(itemId);

    updateRecipeItem(localId, (recipeItem) => ({
      ...recipeItem,
      itemId,
      unit: selectedItem?.unit ?? recipeItem.unit,
    }));
  };

  const updateRecipeItemGroupId = (localId: string, groupId: string) => {
    updateRecipeItem(localId, (recipeItem) => ({
      ...recipeItem,
      groupId,
      requirement: groupId.trim() ? 'required' : recipeItem.requirement,
    }));
  };

  const addRecipeItemRow = () => {
    setForm((currentForm) => ({
      ...currentForm,
      recipeItems: [...currentForm.recipeItems, createRecipeItemFormRow()],
    }));
  };

  const removeRecipeItemRow = (localId: string) => {
    setForm((currentForm) => ({
      ...currentForm,
      recipeItems:
        currentForm.recipeItems.length === 1
          ? currentForm.recipeItems
          : currentForm.recipeItems.filter(
              (recipeItem) => recipeItem.localId !== localId,
            ),
    }));
  };

  const submitRecipe = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHasTriedSubmit(true);

    if (validationErrors.length > 0) {
      return;
    }

    setHasTriedSubmit(false);

    const savedRecipe = await addRecipeWithItems(
      buildAddRecipeWithItemsPayload(form, itemById),
    );

    if (!savedRecipe) {
      return;
    }

    onSaved(savedRecipe.id);
  };

  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-5 text-slate-950 sm:px-6">
      <section className="mx-auto grid w-full max-w-3xl gap-5">
        <header className="grid gap-1">
          <p className="m-0 text-sm font-bold uppercase text-emerald-700">
            Volko&apos;s Food
          </p>
          <h1 className="m-0 text-3xl leading-none font-bold">
            Agregar receta
          </h1>
          <p className="m-0 text-sm text-slate-600">
            Crea la ficha de la receta y sus items técnicos en un solo flujo.
          </p>
        </header>

        {isLoadingInitialData ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Cargando items y recetas existentes...
          </div>
        ) : null}

        {!isLoadingInitialData && activeItems.length === 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            No hay items activos para usar en recetas. Cargá primero los items.
          </div>
        ) : null}

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="m-0 font-semibold">{error.message}</p>
          </div>
        ) : null}

        {visibleValidationErrors.length > 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="m-0 font-semibold">Revisá estos campos:</p>
            <ul className="m-0 mt-2 grid gap-1 pl-5">
              {visibleValidationErrors.map((validationError) => (
                <li key={validationError}>{validationError}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <form className="grid gap-4" onSubmit={submitRecipe}>
          <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
            <SectionHeader
              title="Datos de receta"
              subtitle="El ID es manual, en inglés y en snake_case."
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="ID"
                value={form.id}
                onChange={(value) => updateField('id', value)}
                placeholder="toast"
                required
              />
              <TextField
                label="Nombre"
                value={form.name}
                onChange={(value) => updateField('name', value)}
                placeholder="Tostadas"
                required
              />
              <TextField
                label="Img"
                value={form.img}
                onChange={(value) => updateField('img', value)}
                placeholder="🍞"
              />
              <CheckboxField
                checked={form.active}
                label="Activa"
                onChange={(checked) => updateField('active', checked)}
              />
            </div>

            <TextareaField
              label="Descripción"
              value={form.description}
              onChange={(value) => updateField('description', value)}
              placeholder="Resumen corto para mostrar en la lista."
            />
          </section>

          <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
            <SectionHeader
              title="Organización"
              subtitle="Metadata para filtrar, ordenar y elegir recetas."
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Porciones"
                value={form.servings}
                onChange={(value) => updateField('servings', value)}
                inputMode="decimal"
                placeholder="1"
              />
              <TextField
                label="Tiempo"
                value={form.time}
                onChange={(value) => updateField('time', value)}
                inputMode="decimal"
                placeholder="5"
              />
              <SelectField
                label="Dificultad"
                value={form.difficulty}
                onChange={(value) => updateField('difficulty', value)}
                options={difficultyOptions}
                placeholder="Elegí dificultad"
              />
              <SelectField
                label="Occasion"
                value={form.occasion}
                onChange={(value) => updateField('occasion', value)}
                options={occasionOptions}
                placeholder="Elegí ocasión"
              />
            </div>

            <MultiSelectField
              label="Meal"
              values={form.meal}
              onChange={(values) => updateField('meal', values)}
              options={mealOptions}
            />
          </section>

          <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
            <SectionHeader
              title="Items de la receta"
              subtitle="Usa items activos existentes. Las alternativas comparten groupId."
            />

            <div className="grid gap-3">
              {form.recipeItems.map((recipeItem, index) => (
                <RecipeItemFormCard
                  itemById={itemById}
                  itemOptions={itemOptions}
                  key={recipeItem.localId}
                  onRemove={() => removeRecipeItemRow(recipeItem.localId)}
                  onUpdateField={updateRecipeItemField}
                  onUpdateGroupId={updateRecipeItemGroupId}
                  onUpdateItemId={updateRecipeItemId}
                  recipeItem={recipeItem}
                  removable={form.recipeItems.length > 1}
                  rowNumber={index + 1}
                  unitOptions={unitOptions}
                />
              ))}
            </div>

            <button
              className="w-fit cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
              type="button"
              onClick={addRecipeItemRow}
            >
              Agregar item
            </button>
          </section>

          <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
            <SectionHeader
              title="Preparación"
              subtitle="Instrucciones y notas visibles en el detalle."
            />
            <TextareaField
              label="Instrucciones"
              value={form.instructions}
              onChange={(value) => updateField('instructions', value)}
              placeholder="Un paso por línea si ayuda."
            />
            <TextareaField
              label="Notas"
              value={form.notes}
              onChange={(value) => updateField('notes', value)}
              placeholder="Notas internas de la receta."
            />
          </section>

          <div className="flex flex-wrap gap-2">
            <button
              className="cursor-pointer rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              type="submit"
              disabled={isSaving || isLoadingInitialData}
            >
              {isSaving ? 'Guardando' : 'Guardar receta'}
            </button>
            <button
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => {
                setForm(createInitialFormValues());
                setHasTriedSubmit(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              disabled={isSaving}
            >
              Limpiar
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}

type RecipeItemFormCardProps = {
  recipeItem: RecipeItemFormRow;
  rowNumber: number;
  removable: boolean;
  itemOptions: FieldOption[];
  unitOptions: FieldOption[];
  itemById: Map<string, Item>;
  onUpdateItemId: (localId: string, itemId: string) => void;
  onUpdateGroupId: (localId: string, groupId: string) => void;
  onUpdateField: <TField extends keyof RecipeItemFormRow>(
    localId: string,
    field: TField,
    value: RecipeItemFormRow[TField],
  ) => void;
  onRemove: () => void;
};

function RecipeItemFormCard({
  recipeItem,
  rowNumber,
  removable,
  itemOptions,
  unitOptions,
  itemById,
  onUpdateItemId,
  onUpdateGroupId,
  onUpdateField,
  onRemove,
}: RecipeItemFormCardProps) {
  const selectedItem = itemById.get(recipeItem.itemId) ?? null;
  const isAlternative = Boolean(recipeItem.groupId.trim());

  return (
    <article className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid gap-1">
          <h3 className="m-0 text-base font-semibold">Item {rowNumber}</h3>
          {selectedItem ? (
            <p className="m-0 text-xs text-slate-500">
              Default: {selectedItem.unit} · {selectedItem.kind}
            </p>
          ) : null}
        </div>
        <button
          className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          type="button"
          onClick={onRemove}
          disabled={!removable}
        >
          Quitar
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label="Item"
          value={recipeItem.itemId}
          onChange={(value) => onUpdateItemId(recipeItem.localId, value)}
          options={itemOptions}
          placeholder="Elegí un item"
          required
        />
        <TextField
          label="Cantidad"
          value={recipeItem.quantity}
          onChange={(value) =>
            onUpdateField(recipeItem.localId, 'quantity', value)
          }
          inputMode="decimal"
          placeholder="Default 1"
        />
        <SelectField
          label="Unidad"
          value={recipeItem.unit}
          onChange={(value) => onUpdateField(recipeItem.localId, 'unit', value)}
          options={unitOptions}
          placeholder="Usar unidad del item"
        />
        <SelectField
          label="Requirement"
          value={isAlternative ? 'required' : recipeItem.requirement}
          onChange={(value) =>
            onUpdateField(
              recipeItem.localId,
              'requirement',
              value as RecipeRequirement,
            )
          }
          options={RECIPE_REQUIREMENT_OPTIONS}
          disabled={isAlternative}
        />
        <TextField
          label="Group ID"
          value={recipeItem.groupId}
          onChange={(value) => onUpdateGroupId(recipeItem.localId, value)}
          placeholder="spread"
        />
        <TextField
          label="Notas"
          value={recipeItem.notes}
          onChange={(value) => onUpdateField(recipeItem.localId, 'notes', value)}
          placeholder="Opcional"
        />
      </div>

      {isAlternative ? (
        <p className="m-0 rounded-md bg-white px-3 py-2 text-xs font-semibold text-slate-600">
          Alternativa one_of. Esta fila se guarda como required.
        </p>
      ) : null}
    </article>
  );
}

type SectionHeaderProps = {
  title: string;
  subtitle: string;
};

function SectionHeader({ title, subtitle }: SectionHeaderProps) {
  return (
    <div className="grid gap-1">
      <h2 className="m-0 text-lg leading-tight font-semibold">{title}</h2>
      <p className="m-0 text-sm text-slate-500">{subtitle}</p>
    </div>
  );
}

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputMode?: 'decimal' | 'text';
  required?: boolean;
};

function TextField({
  label,
  value,
  onChange,
  placeholder,
  inputMode = 'text',
  required = false,
}: TextFieldProps) {
  return (
    <label className="grid gap-1">
      <span className="text-xs font-semibold uppercase text-slate-500">
        {label}
        {required ? ' *' : ''}
      </span>
      <input
        className="min-h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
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
  required?: boolean;
  disabled?: boolean;
};

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  required = false,
  disabled = false,
}: SelectFieldProps) {
  return (
    <label className="grid gap-1">
      <span className="text-xs font-semibold uppercase text-slate-500">
        {label}
        {required ? ' *' : ''}
      </span>
      <select
        className="min-h-10 cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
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

function MultiSelectField({
  label,
  values,
  onChange,
  options,
}: MultiSelectFieldProps) {
  return (
    <fieldset className="grid gap-2">
      <legend className="text-xs font-semibold uppercase text-slate-500">
        {label}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isSelected = values.includes(option.value);

          return (
            <button
              aria-pressed={isSelected}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium ${
                isSelected
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
              key={option.value}
              type="button"
              onClick={() => onChange(toggleMultiValue(values, option.value))}
            >
              {option.label}
            </button>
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
};

function TextareaField({
  label,
  value,
  onChange,
  placeholder,
}: TextareaFieldProps) {
  return (
    <label className="grid gap-1">
      <span className="text-xs font-semibold uppercase text-slate-500">
        {label}
      </span>
      <textarea
        className="min-h-24 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

type CheckboxFieldProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

function CheckboxField({ label, checked, onChange }: CheckboxFieldProps) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
      <input
        className="size-4 cursor-pointer accent-slate-900"
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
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
    recipeItems: [createRecipeItemFormRow()],
  };
}

function createRecipeItemFormRow(): RecipeItemFormRow {
  return {
    localId: `${Date.now()}-${Math.random()}`,
    itemId: '',
    quantity: '',
    unit: '',
    requirement: 'required',
    groupId: '',
    notes: '',
  };
}

function validateRecipeForm(
  form: RecipeFormValues,
  recipes: Recipe[],
  itemById: Map<string, Item>,
) {
  const errors: string[] = [];
  const id = form.id.trim();
  const servings = parseOptionalDecimal(form.servings);
  const time = parseOptionalDecimal(form.time);

  if (!id) {
    errors.push('ID es requerido.');
  } else if (!isSnakeCase(id)) {
    errors.push('ID debe estar en snake_case, sin espacios ni tildes.');
  }

  if (recipes.some((recipe) => recipe.id === id)) {
    errors.push(`Ya existe una receta con id ${id}.`);
  }

  if (!form.name.trim()) {
    errors.push('Nombre es requerido.');
  }

  if (servings === null) {
    errors.push('Porciones debe ser un número mayor o igual a 0.');
  }

  if (time === null) {
    errors.push('Tiempo debe ser un número mayor o igual a 0.');
  }

  const nonEmptyRows = form.recipeItems.filter((recipeItem) =>
    Boolean(recipeItem.itemId.trim()),
  );

  if (nonEmptyRows.length === 0) {
    errors.push('Agregá al menos un item a la receta.');
  }

  form.recipeItems.forEach((recipeItem, index) => {
    const rowLabel = `Item ${index + 1}`;
    const quantity = parseOptionalDecimal(recipeItem.quantity);
    const groupId = recipeItem.groupId.trim();

    if (!recipeItem.itemId.trim()) {
      errors.push(`${rowLabel}: item es requerido.`);
    } else if (!itemById.has(recipeItem.itemId)) {
      errors.push(`${rowLabel}: el item seleccionado no está activo.`);
    }

    if (quantity === null) {
      errors.push(`${rowLabel}: cantidad debe ser un número mayor o igual a 0.`);
    }

    if (groupId && !isSnakeCase(groupId)) {
      errors.push(`${rowLabel}: groupId debe estar en snake_case.`);
    }
  });

  return errors;
}

function buildAddRecipeWithItemsPayload(
  form: RecipeFormValues,
  itemById: Map<string, Item>,
) {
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
  const recipeItems: AddRecipeItemPayload[] = form.recipeItems.map(
    (recipeItem) => {
      const item = itemById.get(recipeItem.itemId);
      const groupId = recipeItem.groupId.trim();

      return {
        recipeId,
        itemId: recipeItem.itemId.trim(),
        quantity: parseOptionalDecimal(recipeItem.quantity),
        unit: recipeItem.unit.trim() || item?.unit || '',
        requirement: groupId ? 'required' : recipeItem.requirement,
        groupId,
        groupRule: groupId ? 'one_of' : '',
        notes: recipeItem.notes.trim(),
      };
    },
  );

  return {
    recipe,
    recipeItems,
  };
}

function parseOptionalDecimal(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return undefined;
  }

  const parsed = Number(trimmedValue.replace(',', '.'));

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
}

function isSnakeCase(value: string) {
  return /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(value);
}

function createOptionsFromValues(values: string[]) {
  return values
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => ({
      value,
      label: capitalizeFirstLetter(value),
    }));
}

function mergeOptions(...optionGroups: FieldOption[][]) {
  const optionByValue = new Map<string, FieldOption>();

  optionGroups.flat().forEach((option) => {
    const value = option.value.trim();
    const key = value.toLocaleLowerCase('es');

    if (!value || optionByValue.has(key)) {
      return;
    }

    optionByValue.set(key, {
      value,
      label: option.label || capitalizeFirstLetter(value),
    });
  });

  return Array.from(optionByValue.values());
}

function toggleMultiValue(values: string[], value: string) {
  if (values.includes(value)) {
    return values.filter((currentValue) => currentValue !== value);
  }

  return [...values, value];
}

function capitalizeFirstLetter(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return value;
  }

  return `${trimmedValue.charAt(0).toLocaleUpperCase('es')}${trimmedValue.slice(1)}`;
}
