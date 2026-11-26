import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { openSubPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { IdInput } from '@/components/IdInput';
import { pickPlateItems, RecipePlate } from '@/components/RecipePlate';
import { Loader } from '@/components/Loader';
import ui from '@/components/ui.module.css';
import {
  DIFFICULTY_LABELS, RECIPE_FLAVOR_OPTIONS, RECIPE_GROUP_RULE_OPTIONS, RECIPE_MEAL_OPTIONS, RECIPE_OCCASION_OPTIONS, RECIPE_REQUIREMENT_OPTIONS,
} from '@/consts';
import { Stepper } from '@/components/Stepper';
import { GROUP_RULE_COUNT, countWord, groupHeading, takesMore } from '@/domain/groups';
import { isByState } from '@/domain/measures';
import { yieldView } from '@/domain/yield';
import { parseQuantity, unitLabel } from '@/utils/quantity';
import { useRecipeStaples } from '@/store/useRecipeStaples';
import { useStore } from '@/store/useStore';
import type { FieldOption, Item, RecipeItem, RecipeItemGroupRule, RecipeRequirement } from '@/types';
import {
  buildCopyFormValues, buildEditFormValues, buildSaveRecipePayload, carriesAmount, createAlternativeGroupId, createInitialFormValues, createOptionsFromValues,
  createRecipeItemFormRow, mergeOptions, moveRowToGroup, suggestedQuantity, updateGroupSettings, validateRecipeForm,
} from './recipeFormModel';
import type { RecipeFormValues, RecipeItemFormRow } from './recipeFormModel';
import { FoodFinder } from './FoodFinder';
import type { FinderKind } from './foodFinderModel';
import { useNewFood } from './newFood';
import forms from './forms.module.css';

type RecipeFormProps = {
  // The recipe to edit; without it, the form creates a new one.
  recipeId?: string;
  // A recipe to copy into the new one: «Duplicar».
  copyOf?: string;
  onBusyChange?: (busy: boolean) => void;
  // After creating, editing, archiving or restoring.
  onSaved: (recipeId: string) => void;
};

export function RecipeForm({ recipeId, copyOf, onBusyChange, onSaved }: RecipeFormProps) {
  const items = useStore(state => state.items);
  const recipes = useStore(state => state.recipes);
  const recipeItems = useStore(state => state.recipeItems);
  const itemsStatus = useStore(state => state.status.items);
  const recipesStatus = useStore(state => state.status.recipes);
  const recipeItemsStatus = useStore(state => state.status.recipeItems);
  const load = useStore(state => state.load);
  const saveRecipe = useStore(state => state.saveRecipe);
  const notify = useStore(state => state.notify);

  const editing = recipeId !== undefined;
  const copying = !editing && copyOf !== undefined;
  const original = editing ? recipes.find(recipe => recipe.id === recipeId) : undefined;
  const source = copying ? recipes.find(recipe => recipe.id === copyOf) : undefined;
  const [form, setForm] = useState<RecipeFormValues>(createInitialFormValues);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  // A new key empties the finder after a recipe is created.
  const [finderKey, setFinderKey] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const keepArchiving = useRef<HTMLButtonElement>(null);

  useEffect(() => { onBusyChange?.(isSaving); return () => onBusyChange?.(false); }, [isSaving, onBusyChange]);
  useEffect(() => { if (confirmingArchive) keepArchiving.current?.focus(); }, [confirmingArchive]);

  // Every food, archived ones too, so a recipe being edited still names what it had.
  const itemById = useMemo(() => new Map(items.map(item => [item.id, item])), [items]);

  // A new recipe needs the real list of ids; an edit, the recipe as the sheet has it now, because saving replaces
  // all its ingredients and a stale copy would undo changes made elsewhere; a copy, both. All wait for this visit's read.
  const ready = itemsStatus.loaded && recipesStatus.fresh && (!(editing || copying) || recipeItemsStatus.fresh);
  if (editing && ready && original && loadedId !== recipeId) {
    setLoadedId(recipeId);
    setForm(buildEditFormValues(original, recipeItems, itemById));
  }
  if (copying && ready && source && loadedId !== copyOf) {
    setLoadedId(copyOf);
    setForm(buildCopyFormValues(source, recipeItems, recipes, itemById));
  }
  const loaded = editing ? loadedId === recipeId : copying ? loadedId === copyOf : true;
  const lost = (editing && ready && !original) || (copying && ready && !source);

  const activeItems = useMemo(() => items.filter(item => item.active).sort((a, b) => a.name.localeCompare(b.name, 'es')), [items]);
  // The recipes a new ingredient's amount comes from.
  const activeRecipeIds = useMemo(() => new Set(recipes.filter(recipe => recipe.active).map(recipe => recipe.id)), [recipes]);
  // Salt, oil and garlic, or what was chosen in Ajustes on this device.
  const stapleIds = useRecipeStaples(state => state.ids);
  const staples = useMemo(() => stapleIds.map(id => itemById.get(id)).filter((item): item is Item => Boolean(item?.active)), [itemById, stapleIds]);
  const selectedIds = useMemo(() => new Set(form.recipeItems.map(row => row.itemId)), [form.recipeItems]);
  // The id is typed, in English; an edit keeps the recipe's.
  const effectiveForm = { ...form, id: recipeId ?? form.id };
  const validationErrors = validateRecipeForm(effectiveForm, recipes, itemById, recipeId);
  const visibleErrors = !isSaving && hasTriedSubmit ? validationErrors : [];
  const locked = isSaving || !loaded || lost;

  const mealOptions = mergeOptions(RECIPE_MEAL_OPTIONS, createOptionsFromValues(recipes.flatMap(recipe => recipe.meal)), createOptionsFromValues(form.meal));
  const difficultyOptions = Object.entries(DIFFICULTY_LABELS).map(([value, label]) => ({ value, label }));
  const groupIds = [...new Set(form.recipeItems.map(row => row.groupId.trim()).filter(Boolean))];
  const groupOptions = groupIds.map((groupId, index) => ({
    value: groupId,
    label: `Grupo ${index + 1} · ${form.recipeItems.filter(row => row.groupId.trim() === groupId).map(row => itemById.get(row.itemId)?.name ?? '').filter(Boolean).join(' / ')}`,
  }));
  const plateItems = pickPlateItems(
    form.recipeItems.map(row => ({ recipeId: '', itemId: row.itemId, quantity: null, requirement: row.requirement, groupId: row.groupId, groupRule: row.groupRule, notes: '' }) satisfies RecipeItem),
    itemById,
  );

  const update = <TField extends keyof RecipeFormValues>(field: TField, value: RecipeFormValues[TField]) => setForm(current => ({ ...current, [field]: value }));
  const updateRow = <TField extends keyof RecipeItemFormRow>(localId: string, field: TField, value: RecipeItemFormRow[TField]) =>
    setForm(current => ({ ...current, recipeItems: current.recipeItems.map(row => (row.localId === localId ? { ...row, [field]: value } : row)) }));
  const updateGroup = (localId: string, value: string) => setForm(current => ({
    ...current,
    recipeItems: value === '__new__'
      ? moveRowToGroup(current.recipeItems, localId, createAlternativeGroupId(groupIds), true)
      : moveRowToGroup(current.recipeItems, localId, value),
  }));
  const updateGroupRule = (groupId: string, settings: Partial<Pick<RecipeItemFormRow, 'groupRule' | 'requirement'>>) =>
    setForm(current => ({ ...current, recipeItems: updateGroupSettings(current.recipeItems, groupId, settings) }));
  // A new row starts with the amount the other recipes use, or 1 (Ángela, 24/11).
  const newRow = (item: Item) => createRecipeItemFormRow(item, suggestedQuantity(item, recipeItems, activeRecipeIds));
  const toggleItem = (item: Item) => setForm(current => ({
    ...current,
    recipeItems: current.recipeItems.some(row => row.itemId === item.id)
      ? current.recipeItems.filter(row => row.itemId !== item.id)
      : [...current.recipeItems, newRow(item)],
  }));
  const addItem = (item: Item) => setForm(current => (current.recipeItems.some(row => row.itemId === item.id)
    ? current
    : { ...current, recipeItems: [...current.recipeItems, newRow(item)] }));
  // A food the kitchen does not have yet: its form opens over the recipe, and once the sheet has it, it is in the recipe.
  const askNewFood = (name: string, kind: FinderKind) => {
    useNewFood.getState().ask({ name, kind: kind === 'food' ? undefined : kind, onCreated: addItem });
    openSubPanel('alimento');
  };
  const reset = () => {
    setForm(createInitialFormValues());
    setHasTriedSubmit(false);
    setFinderKey(key => key + 1);
    setProblem(null);
    setDetailsOpen(false);
    setOpenRow(null);
  };

  const showProblem = (message: string) => {
    setProblem(message);
    requestAnimationFrame(() => summary.current?.focus());
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (locked || !ready) return;
    setHasTriedSubmit(true);
    setProblem(null);
    if (validationErrors.length > 0) { requestAnimationFrame(() => summary.current?.focus()); return; }
    setHasTriedSubmit(false);
    setIsSaving(true);
    // One request: the backend saves the whole recipe or nothing.
    const result = await saveRecipe(buildSaveRecipePayload(effectiveForm, itemById, recipeId));
    setIsSaving(false);
    if (!result.ok) { showProblem(result.error.message); return; }
    const { recipe } = result.data;
    if (editing) {
      notify('ok', `${recipe.name}: cambios guardados`);
    } else {
      reset();
      notify('ok', `${recipe.name} ya está en tu recetario`);
    }
    onSaved(recipe.id);
  };

  // Archiving keeps the recipe and its ingredients: it only leaves the recipe book, and comes back the same.
  const setActive = async (active: boolean) => {
    if (!recipeId || isSaving) return;
    setProblem(null);
    setIsSaving(true);
    const result = await saveRecipe({ originalId: recipeId, recipe: { active } });
    setIsSaving(false);
    setConfirmingArchive(false);
    if (!result.ok) { showProblem(result.error.message); return; }
    notify('ok', active ? `${result.data.recipe.name} volvió al recetario` : `${result.data.recipe.name} quedó archivada`);
    onSaved(recipeId);
  };

  return (
    <form className={forms.form} onSubmit={submit} noValidate>
      <fieldset className={forms.fields} disabled={locked}>
        {lost ? (
          <div className={ui.error} role="alert">
            <strong>No encontramos esta receta.</strong>
            <span>Puede que se haya borrado de la planilla.</span>
          </div>
        ) : !ready ? (
          recipesStatus.error && !recipesStatus.loading ? (
            <div className={ui.notice} role="status">
              No pudimos leer tu recetario. <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => { void load('recipes', true); void load('items'); }}>Reintentar</button>
            </div>
          ) : <Loader inline label={editing || copying ? 'Trayendo la receta al día…' : 'Trayendo tu recetario al día…'} />
        ) : null}
        {problem || visibleErrors.length > 0 ? (
          <div className={ui.error} role="alert" ref={summary} tabIndex={-1}>
            {problem ? <><strong>No se pudo guardar.</strong><span>{problem} Lo que escribiste sigue acá.</span></>
              : <><strong>Falta un detalle</strong><ul>{visibleErrors.map(message => <li key={message}>{message}</li>)}</ul></>}
          </div>
        ) : null}

        <div className={forms.hero}>
          <RecipePlate className={forms.plate} items={plateItems} />
          <label className={forms.nameField}>
            <span className={ui.visuallyHidden}>Nombre de la receta</span>
            <input value={form.name} onChange={event => update('name', event.target.value)} placeholder="¿Cómo se llama?" autoComplete="off" data-autofocus aria-invalid={hasTriedSubmit && !form.name.trim()} />
          </label>
        </div>

        {/* The id is in the address of the recipe: typed in English when it is created, never made up from the name. */}
        {editing ? null : (
          <label className={ui.field}>
            <span className={ui.label}>Identificador, en inglés</span>
            <IdInput className={ui.input} value={form.id} onChange={value => update('id', value)} placeholder="egg_toast" aria-invalid={hasTriedSubmit && !form.id.trim()} />
            <span className={ui.hint}>Minúsculas, sin tildes, con las palabras unidas por _. No cambia después.</span>
          </label>
        )}

        <div className={forms.pair}>
          <label className={ui.field}><span className={ui.label}>Minutos</span><input className={ui.input} inputMode="decimal" value={form.time} onChange={event => update('time', event.target.value)} placeholder="15" /></label>
          <label className={ui.field}><span className={ui.label}>Porciones</span><input className={ui.input} inputMode="decimal" value={form.servings} onChange={event => update('servings', event.target.value)} placeholder="2" /></label>
        </div>

        <div className={forms.group}>
          <span className={ui.label}>Qué lleva</span>
          <FoodFinder key={finderKey} items={activeItems} selectedIds={selectedIds} onPick={toggleItem} label="Buscar qué lleva la receta" kinds onNew={askNewFood}>
            {staples.length > 0 ? <AtHand items={staples} selectedIds={selectedIds} onPick={toggleItem} /> : null}
          </FoodFinder>
          {form.recipeItems.length > 0 ? (
            <div className={forms.rows}>
              {form.recipeItems.map(row => (
                <IngredientRow
                  key={row.localId}
                  row={row}
                  item={itemById.get(row.itemId)}
                  groupOptions={groupOptions}
                  open={openRow === row.localId}
                  onToggle={() => setOpenRow(current => (current === row.localId ? null : row.localId))}
                  onUpdate={updateRow}
                  onUpdateGroup={updateGroup}
                  onUpdateGroupRule={updateGroupRule}
                  groupSize={form.recipeItems.filter(candidate => row.groupId.trim() && candidate.groupId.trim() === row.groupId.trim()).length}
                  onRemove={() => setForm(current => ({ ...current, recipeItems: current.recipeItems.filter(candidate => candidate.localId !== row.localId) }))}
                />
              ))}
            </div>
          ) : null}
        </div>

        <label className={ui.field}>
          <span className={ui.label}>Cómo se hace</span>
          <textarea className={ui.textarea} rows={5} value={form.instructions} onChange={event => update('instructions', event.target.value)} placeholder={'Un paso por línea.\nNo hace falta numerarlos.'} />
        </label>

        <section className={forms.more}>
          <button type="button" className={forms.moreToggle} aria-expanded={detailsOpen} onClick={() => setDetailsOpen(open => !open)}>Más detalles <Icon name="chevron-down" size={18} /></button>
          <div className={forms.moreBody} hidden={!detailsOpen}>
            <label className={ui.field}><span className={ui.label}>Descripción corta</span><textarea className={ui.textarea} rows={2} value={form.description} onChange={event => update('description', event.target.value)} /></label>
            {/* It can stay unchosen: a recipe saved without one shows it, instead of the first option. */}
            <ChoiceField label="Dificultad" value={form.difficulty} options={difficultyOptions} placeholder="Sin elegir" onChange={value => update('difficulty', value)} />
            <ChipsField label="Momento del día" values={form.meal} options={mealOptions} onChange={values => update('meal', values)} />
            <ChipsField label="Ideal para" values={form.occasion} options={RECIPE_OCCASION_OPTIONS} onChange={values => update('occasion', values)} />
            <ChipsField label="Sabor" values={form.flavor} options={RECIPE_FLAVOR_OPTIONS} onChange={values => update('flavor', values)} />
            <YieldField
              foods={activeItems.filter(item => item.kind === 'ingredient' || item.kind === 'prep')} itemById={itemById} itemId={form.yieldItemId} quantity={form.yieldQuantity}
              invalid={visibleErrors.some(message => message.startsWith('Poné cuánto'))}
              onChange={(yieldItemId, yieldQuantity) => setForm(current => ({ ...current, yieldItemId, yieldQuantity }))}
            />
            <label className={ui.field}><span className={ui.label}>Notas</span><textarea className={ui.textarea} rows={2} value={form.notes} onChange={event => update('notes', event.target.value)} /></label>
          </div>
        </section>
      </fieldset>

      <div className={forms.footer}>
        {confirmingArchive && original ? (
          <div className={forms.confirm} role="group" aria-labelledby="archive-question">
            <p id="archive-question"><strong>¿Archivar «{original.name}»?</strong> Deja de aparecer en Recetas. La recuperás desde Ajustes.</p>
            <button type="button" className={`${ui.button} ${forms.danger}`} disabled={isSaving} onClick={() => void setActive(false)}>
              {isSaving ? <><span className={ui.spinner} /> Archivando…</> : 'Archivar'}
            </button>
            <button type="button" ref={keepArchiving} className={ui.quiet} disabled={isSaving} onClick={() => setConfirmingArchive(false)}>Cancelar</button>
          </div>
        ) : <>
          <button className={ui.button} type="submit" disabled={locked || !ready}>
            {isSaving ? <><span className={ui.spinner} /> Guardando…</> : editing ? 'Guardar cambios' : 'Guardar receta'}
          </button>
          {original?.active ? <button type="button" className={`${ui.ghost} ${forms.archive}`} disabled={locked} onClick={() => setConfirmingArchive(true)}>Archivar</button> : null}
          {original && !original.active ? <button type="button" className={ui.quiet} disabled={locked} onClick={() => void setActive(true)}>Recuperar</button> : null}
        </>}
      </div>
    </form>
  );
}

// What goes in almost every recipe, small, to put in or take out with a tap (Ángela, 24/11, for the salt).
function AtHand({ items, selectedIds, onPick }: { items: Item[]; selectedIds: ReadonlySet<string>; onPick: (item: Item) => void }) {
  return (
    <div className={forms.atHand} role="group" aria-label="A mano">
      <span className={forms.atHandLabel} aria-hidden="true">A mano</span>
      {items.map(item => (
        <button key={item.id} type="button" className={`${ui.chip} ${forms.atHandChip}`} aria-pressed={selectedIds.has(item.id)} onClick={() => onPick(item)}>
          <FoodVisual className={forms.atHandArt} id={item.id} category={item.cat} kind={item.kind} />{item.name}
        </button>
      ))}
    </div>
  );
}

type IngredientRowProps = {
  row: RecipeItemFormRow;
  item?: Item;
  groupOptions: FieldOption[];
  // How many rows share this row's group.
  groupSize: number;
  open: boolean;
  onToggle: () => void;
  onUpdate: <TField extends keyof RecipeItemFormRow>(localId: string, field: TField, value: RecipeItemFormRow[TField]) => void;
  onUpdateGroup: (localId: string, value: string) => void;
  onUpdateGroupRule: (groupId: string, settings: Partial<Pick<RecipeItemFormRow, 'groupRule' | 'requirement'>>) => void;
  onRemove: () => void;
};

function IngredientRow({ row, item, groupOptions, groupSize, open, onToggle, onUpdate, onUpdateGroup, onUpdateGroupRule, onRemove }: IngredientRowProps) {
  const alternative = Boolean(row.groupId.trim());
  const name = item?.name ?? row.itemId;
  const amount = !item || carriesAmount(item);
  const rule = row.groupRule || 'one_of';
  const count = GROUP_RULE_COUNT[rule];
  const orMore = takesMore(rule);
  const optional = row.requirement === 'optional';
  // In a group, what is optional is the whole group: «uno de estos, o ninguno».
  const setOptional = (value: boolean) => (alternative
    ? onUpdateGroupRule(row.groupId, { requirement: value ? 'optional' : 'required' })
    : onUpdate(row.localId, 'requirement', value ? 'optional' : 'required'));
  const role = alternative ? groupHeading({ count, optional, orMore }) : optional ? 'Opcional' : item?.kind === 'tool' ? 'Utensilio' : item?.kind === 'supply' ? 'Insumo' : 'Necesario';
  const groupHint = optional
    ? `Usás ${orMore ? 'los que quieras' : count === 1 ? 'uno' : `hasta ${countWord(count)}`} de los elementos del grupo, o ninguno: no frena la receta.`
    : `Con ${countWord(count)} de los elementos del grupo alcanza${orMore ? ', y podés usar más' : ''}${groupSize < count ? `, y tiene ${groupSize}: sumale más` : ''}.`;
  return (
    <article className={forms.row}>
      <div className={forms.rowMain}>
        <FoodVisual id={item?.id} category={item?.cat} kind={item?.kind} />
        <div style={{ minWidth: 0 }}><h4>{name}</h4><p>{role}</p></div>
        <div className={forms.rowTools}>
          <button type="button" className={ui.icon} onClick={onToggle} aria-expanded={open} aria-label={`Opciones de ${name}`}><Icon name="settings" size={18} /></button>
          <button type="button" className={ui.icon} onClick={onRemove} aria-label={`Quitar ${name}`}><Icon name="close" size={18} /></button>
        </div>
      </div>
      <div className={forms.rowAmount}>
        {amount ? <>
          <input className={ui.input} inputMode="decimal" value={row.quantity} onChange={event => onUpdate(row.localId, 'quantity', event.target.value)} placeholder="1" aria-label={`Cantidad de ${name}`} />
          <span className={forms.rowUnit}>{unitLabel(item?.unit ?? '', Number(row.quantity.replace(',', '.')) === 1 ? 1 : 2)}</span>
        </> : <span className={forms.rowUnit}>{item?.kind === 'tool' ? 'Se usa' : 'Lleva, sin cantidad'}</span>}
        <button type="button" className={ui.chip} aria-pressed={optional} onClick={() => setOptional(!optional)}>Opcional</button>
      </div>
      {open ? (
        <div className={forms.rowMore}>
          <div className={forms.pair}>
            <ChoiceField label={alternative ? 'Uso del grupo' : 'Uso en la receta'} value={optional ? 'optional' : 'required'} options={RECIPE_REQUIREMENT_OPTIONS} onChange={value => setOptional((value as RecipeRequirement) === 'optional')} />
            <ChoiceField label="Se puede reemplazar por" value={row.groupId} options={[...groupOptions, { value: '__new__', label: '+ Nuevo grupo de alternativas' }]} placeholder="Nada" onChange={value => onUpdateGroup(row.localId, value)} />
          </div>
          {alternative ? <ChoiceField label="Cuántos usa del grupo" value={rule} options={RECIPE_GROUP_RULE_OPTIONS} onChange={value => onUpdateGroupRule(row.groupId, { groupRule: value as RecipeItemGroupRule })} /> : null}
          <p className={ui.hint}>{alternative ? `${groupHint} Para sumar otra opción, ponele el mismo grupo.` : amount ? 'Lo opcional no frena la receta.' : 'Lo opcional no frena la receta. Va por estado: no se descuenta, y al cocinar decís si quedó poco.'}</p>
          <label className={ui.field}><span className={ui.label}>Nota</span><input className={ui.input} value={row.notes} onChange={event => onUpdate(row.localId, 'notes', event.target.value)} placeholder="Picado fino" /></label>
          {alternative ? <label className={ui.field}><span className={ui.label}>Identificador del grupo</span><IdInput className={ui.input} value={row.groupId} onChange={value => onUpdateGroup(row.localId, value)} /></label> : null}
        </div>
      ) : null}
    </article>
  );
}

type YieldFieldProps = {
  foods: Item[];
  itemById: Map<string, Item>;
  itemId: string;
  quantity: string;
  invalid: boolean;
  onChange: (itemId: string, quantity: string) => void;
};

// What cooking it leaves to keep, as the hummus to its jar, and how much: as the food's card shows it, the hummus in
// jars a quarter at a time (Ángela, 25/11). Choosing a food starts it at one.
function YieldField({ foods, itemById, itemId, quantity, invalid, onChange }: YieldFieldProps) {
  const item = itemId ? itemById.get(itemId) : undefined;
  const preps = foods.filter(food => food.kind === 'prep');
  const ingredients = foods.filter(food => food.kind === 'ingredient');
  const view = item && !isByState(item) ? yieldView(item) : null;
  const choose = (nextId: string) => {
    const next = itemById.get(nextId);
    onChange(nextId, next && !isByState(next) ? (nextId === itemId ? quantity : '1') : '');
  };
  return (
    <div className={forms.group}>
      <span className={ui.label}>Deja para guardar</span>
      <div className={forms.yieldRow}>
        <select className={ui.select} value={itemId} onChange={event => choose(event.target.value)} aria-label="Qué deja para guardar">
          <option value="">Nada</option>
          {item && !foods.includes(item) ? <option value={item.id}>{item.name} (archivado)</option> : null}
          {preps.length > 0 ? <optgroup label="Preparaciones">{preps.map(food => <option key={food.id} value={food.id}>{food.name}</option>)}</optgroup> : null}
          <optgroup label="Ingredientes">{ingredients.map(food => <option key={food.id} value={food.id}>{food.name}</option>)}</optgroup>
        </select>
        {view ? <Stepper value={quantity} onChange={value => onChange(itemId, value)} step={view.step} label="Cuánto rinde" unit={unitLabel(view.unit, parseQuantity(quantity) ?? 2)} invalid={invalid} /> : null}
      </div>
      <p className={ui.hint}>
        {!item ? 'Si deja algo para guardar, como el hummus en su pote, al cocinarla se suma solo a tu cocina.'
          : view ? `Al cocinarla se suma a ${item.name}, y lo que salió se corrige ahí.`
          : `Al cocinarla, ${item.name} queda en «hay».`}
      </p>
    </div>
  );
}

// Several values at once, as chips.
function ChipsField({ label, values, options, onChange }: { label: string; values: string[]; options: FieldOption[]; onChange: (values: string[]) => void }) {
  return (
    <fieldset className={forms.group}>
      <legend className={ui.label}>{label}</legend>
      <div className={ui.chips}>
        {options.map(option => {
          const chosen = values.includes(option.value);
          return <button key={option.value} type="button" className={ui.chip} aria-pressed={chosen} onClick={() => onChange(chosen ? values.filter(value => value !== option.value) : [...values, option.value])}>{option.label}</button>;
        })}
      </div>
    </fieldset>
  );
}

function ChoiceField({ label, value, options, onChange, placeholder, disabled = false }: { label: string; value: string; options: FieldOption[]; onChange: (value: string) => void; placeholder?: string; disabled?: boolean }) {
  return (
    <label className={ui.field}>
      <span className={ui.label}>{label}</span>
      <select className={ui.select} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}
