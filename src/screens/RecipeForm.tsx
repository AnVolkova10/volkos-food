import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { pickPlateItems, RecipePlate } from '@/components/RecipePlate';
import ui from '@/components/ui.module.css';
import { RECIPE_DIFFICULTY_OPTIONS, RECIPE_MEAL_OPTIONS, RECIPE_OCCASION_OPTIONS, RECIPE_REQUIREMENT_OPTIONS } from '@/consts';
import { unitLabel } from '@/utils/quantity';
import { useStore } from '@/store/useStore';
import type { FieldOption, Item, RecipeItem, RecipeRequirement } from '@/types';
import {
  buildEditFormValues, buildSaveRecipePayload, carriesAmount, createAlternativeGroupId, createInitialFormValues, createOptionsFromValues,
  createRecipeItemFormRow, createUniqueRecipeId, mergeOptions, normalizeText, validateRecipeForm,
} from './recipeFormModel';
import type { RecipeFormValues, RecipeItemFormRow } from './recipeFormModel';
import forms from './forms.module.css';

type RecipeFormProps = {
  // The recipe to edit; without it, the form creates a new one.
  recipeId?: string;
  onBusyChange?: (busy: boolean) => void;
  // After creating, editing, archiving or restoring.
  onSaved: (recipeId: string) => void;
};

const KINDS = [
  { value: 'food', label: 'Alimentos' },
  { value: 'tool', label: 'Utensilios' },
  { value: 'supply', label: 'Insumos' },
] as const;

export function RecipeForm({ recipeId, onBusyChange, onSaved }: RecipeFormProps) {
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
  const original = editing ? recipes.find(recipe => recipe.id === recipeId) : undefined;
  const [form, setForm] = useState<RecipeFormValues>(createInitialFormValues);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [useManualId, setUseManualId] = useState(false);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('food');
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const keepArchiving = useRef<HTMLButtonElement>(null);

  useEffect(() => { onBusyChange?.(isSaving); return () => onBusyChange?.(false); }, [isSaving, onBusyChange]);
  useEffect(() => { if (confirmingArchive) keepArchiving.current?.focus(); }, [confirmingArchive]);

  // A new recipe needs the real list of ids; an edit, the recipe as the sheet has it now, because saving replaces
  // all its ingredients and a stale copy would undo changes made elsewhere. Both wait for this visit's read.
  const ready = itemsStatus.loaded && recipesStatus.fresh && (!editing || recipeItemsStatus.fresh);
  if (editing && ready && original && loadedId !== recipeId) {
    setLoadedId(recipeId);
    setForm(buildEditFormValues(original, recipeItems));
  }
  const loaded = !editing || loadedId === recipeId;
  const lost = editing && ready && !original;

  const activeItems = useMemo(() => items.filter(item => item.active).sort((a, b) => a.name.localeCompare(b.name, 'es')), [items]);
  // Every food, archived ones too, so a recipe being edited still names what it had.
  const itemById = useMemo(() => new Map(items.map(item => [item.id, item])), [items]);
  const selectedIds = new Set(form.recipeItems.map(row => row.itemId));
  const needle = normalizeText(search);
  const matching = activeItems.filter(item =>
    (kind === 'food' ? item.kind === 'ingredient' || item.kind === 'prep' : item.kind === kind)
    && normalizeText(`${item.name} ${item.cat}`).includes(needle));
  const effectiveForm = { ...form, id: recipeId ?? (useManualId ? form.id : createUniqueRecipeId(form.name, recipes)) };
  const validationErrors = validateRecipeForm(effectiveForm, recipes, itemById, recipeId);
  const visibleErrors = !isSaving && hasTriedSubmit ? validationErrors : [];
  const locked = isSaving || !loaded || lost;

  const mealOptions = mergeOptions(RECIPE_MEAL_OPTIONS, createOptionsFromValues(recipes.flatMap(recipe => recipe.meal)), createOptionsFromValues(form.meal));
  const difficultyOptions = mergeOptions(RECIPE_DIFFICULTY_OPTIONS, createOptionsFromValues(recipes.map(recipe => recipe.difficulty)));
  const occasionOptions = mergeOptions(RECIPE_OCCASION_OPTIONS, createOptionsFromValues(recipes.map(recipe => recipe.occasion)));
  const groupIds = [...new Set(form.recipeItems.map(row => row.groupId.trim()).filter(Boolean))];
  const groupOptions = groupIds.map((groupId, index) => ({
    value: groupId,
    label: `Grupo ${index + 1} · ${form.recipeItems.filter(row => row.groupId.trim() === groupId).map(row => itemById.get(row.itemId)?.name ?? '').filter(Boolean).join(' / ')}`,
  }));
  const plateItems = pickPlateItems(
    form.recipeItems.map(row => ({ recipeId: '', itemId: row.itemId, quantity: null, unit: row.unit, requirement: row.requirement, groupId: row.groupId, groupRule: '', notes: '' }) satisfies RecipeItem),
    itemById,
  );

  const update = <TField extends keyof RecipeFormValues>(field: TField, value: RecipeFormValues[TField]) => setForm(current => ({ ...current, [field]: value }));
  const updateRow = <TField extends keyof RecipeItemFormRow>(localId: string, field: TField, value: RecipeItemFormRow[TField]) =>
    setForm(current => ({ ...current, recipeItems: current.recipeItems.map(row => (row.localId === localId ? { ...row, [field]: value } : row)) }));
  const updateGroup = (localId: string, value: string) => {
    const groupId = value === '__new__' ? createAlternativeGroupId(groupIds) : value;
    setForm(current => ({
      ...current,
      recipeItems: current.recipeItems.map(row => (row.localId === localId ? { ...row, groupId, requirement: groupId.trim() ? 'required' : row.requirement } : row)),
    }));
  };
  const toggleItem = (item: Item) => setForm(current => ({
    ...current,
    recipeItems: current.recipeItems.some(row => row.itemId === item.id)
      ? current.recipeItems.filter(row => row.itemId !== item.id)
      : [...current.recipeItems, createRecipeItemFormRow(item)],
  }));
  const reset = () => {
    setForm(createInitialFormValues());
    setHasTriedSubmit(false);
    setUseManualId(false);
    setSearch('');
    setKind('food');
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
          <div className={ui.notice} role="status">
            {recipesStatus.error && !recipesStatus.loading
              ? <>No pudimos leer tu recetario. <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => { void load('recipes', true); void load('items'); }}>Reintentar</button></>
              : <><span className={ui.spinner} /> {editing ? 'Trayendo la receta al día…' : 'Trayendo tu recetario al día…'}</>}
          </div>
        ) : null}
        {problem || visibleErrors.length > 0 ? (
          <div className={ui.error} role="alert" ref={summary} tabIndex={-1}>
            {problem ? <><strong>No se pudo guardar.</strong><span>{problem} Lo que escribiste sigue acá.</span></>
              : <><strong>Falta un detalle</strong><ul>{visibleErrors.map(message => <li key={message}>{message}</li>)}</ul></>}
          </div>
        ) : null}

        <div className={forms.hero}>
          <RecipePlate className={forms.plate} items={plateItems} img={form.img} />
          <label className={forms.nameField}>
            <span className={ui.visuallyHidden}>Nombre de la receta</span>
            <input value={form.name} onChange={event => update('name', event.target.value)} placeholder="¿Cómo se llama?" autoComplete="off" data-autofocus aria-invalid={hasTriedSubmit && !form.name.trim()} />
          </label>
        </div>

        <div className={forms.pair}>
          <label className={ui.field}><span className={ui.label}>Minutos</span><input className={ui.input} inputMode="decimal" value={form.time} onChange={event => update('time', event.target.value)} placeholder="15" /></label>
          <label className={ui.field}><span className={ui.label}>Porciones</span><input className={ui.input} inputMode="decimal" value={form.servings} onChange={event => update('servings', event.target.value)} placeholder="2" /></label>
        </div>

        <div className={forms.group}>
          <span className={ui.label}>Qué lleva</span>
          <div className={forms.finder}>
            <div className={forms.finderBar}>
              <input className={ui.input} type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar en tu cocina" aria-label="Buscar qué lleva la receta" autoComplete="off" />
              <div className={ui.segmented} role="radiogroup" aria-label="Tipo de elemento">
                {KINDS.map(option => <button key={option.value} type="button" role="radio" className={ui.segment} aria-checked={kind === option.value} onClick={() => setKind(option.value)}>{option.label}</button>)}
              </div>
            </div>
            <div className={forms.tiles}>
              {matching.map(item => (
                <button key={item.id} type="button" className={forms.tile} aria-pressed={selectedIds.has(item.id)} onClick={() => toggleItem(item)}>
                  <FoodVisual name={item.name} img={item.img} category={item.cat} kind={item.kind} />
                  {item.name}
                </button>
              ))}
              {matching.length === 0 ? <p className={forms.emptyTiles}>{activeItems.length === 0 ? 'Primero cargá alimentos en tu cocina.' : search ? `No hay «${search.trim()}» acá.` : 'Nada de este tipo todavía.'}</p> : null}
            </div>
          </div>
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
            {/* Both can stay unchosen: a recipe saved without them shows it, instead of the first option. */}
            <ChoiceField label="Dificultad" value={form.difficulty} options={difficultyOptions} placeholder="Sin elegir" onChange={value => update('difficulty', value)} />
            <ChoiceField label="Ideal para" value={form.occasion} options={occasionOptions} placeholder="Sin elegir" onChange={value => update('occasion', value)} />
            <fieldset className={forms.group}>
              <legend className={ui.label}>Momento del día</legend>
              <div className={ui.chips}>
                {mealOptions.map(option => {
                  const chosen = form.meal.includes(option.value);
                  return <button key={option.value} type="button" className={ui.chip} aria-pressed={chosen} onClick={() => update('meal', chosen ? form.meal.filter(value => value !== option.value) : [...form.meal, option.value])}>{option.label}</button>;
                })}
              </div>
            </fieldset>
            <label className={ui.field}><span className={ui.label}>Enlace a una foto</span><input className={ui.input} value={form.img} onChange={event => update('img', event.target.value)} placeholder="https://…" inputMode="url" /></label>
            <label className={ui.field}><span className={ui.label}>Notas</span><textarea className={ui.textarea} rows={2} value={form.notes} onChange={event => update('notes', event.target.value)} /></label>
            {/* The id is in the address of the recipe: it is chosen once, when it is created. */}
            {editing ? null : (
              <label className={ui.field}>
                <span className={ui.label}>Identificador</span>
                <input className={ui.input} value={effectiveForm.id} onChange={event => { setUseManualId(true); update('id', event.target.value); }} placeholder="Sale del nombre" />
                {useManualId ? <button type="button" className={`${ui.ghost} ${ui.small}`} style={{ justifySelf: 'start' }} onClick={() => setUseManualId(false)}>Volver al automático</button> : <span className={ui.hint}>Se arma solo con el nombre.</span>}
              </label>
            )}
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

type IngredientRowProps = {
  row: RecipeItemFormRow;
  item?: Item;
  groupOptions: FieldOption[];
  open: boolean;
  onToggle: () => void;
  onUpdate: <TField extends keyof RecipeItemFormRow>(localId: string, field: TField, value: RecipeItemFormRow[TField]) => void;
  onUpdateGroup: (localId: string, value: string) => void;
  onRemove: () => void;
};

function IngredientRow({ row, item, groupOptions, open, onToggle, onUpdate, onUpdateGroup, onRemove }: IngredientRowProps) {
  const alternative = Boolean(row.groupId.trim());
  const name = item?.name ?? row.itemId;
  const amount = !item || carriesAmount(item);
  const role = alternative ? 'Alternativa' : row.requirement === 'optional' ? 'Opcional' : item?.kind === 'tool' ? 'Utensilio' : item?.kind === 'supply' ? 'Insumo' : 'Necesario';
  return (
    <article className={forms.row}>
      <div className={forms.rowMain}>
        <FoodVisual name={item?.name} img={item?.img} category={item?.cat} kind={item?.kind} />
        <div style={{ minWidth: 0 }}><h4>{name}</h4><p>{role}</p></div>
        <div className={forms.rowTools}>
          <button type="button" className={ui.icon} onClick={onToggle} aria-expanded={open} aria-label={`Opciones de ${name}`}><Icon name="settings" size={18} /></button>
          <button type="button" className={ui.icon} onClick={onRemove} aria-label={`Quitar ${name}`}><Icon name="close" size={18} /></button>
        </div>
      </div>
      <div className={forms.rowAmount}>
        {amount ? <>
          <input className={ui.input} inputMode="decimal" value={row.quantity} onChange={event => onUpdate(row.localId, 'quantity', event.target.value)} placeholder="1" aria-label={`Cantidad de ${name}`} />
          <span className={forms.rowUnit}>{unitLabel(item?.unit ?? row.unit, Number(row.quantity.replace(',', '.')) === 1 ? 1 : 2)}</span>
        </> : <span className={forms.rowUnit}>{item?.kind === 'tool' ? 'Se usa' : 'Lleva, sin cantidad'}</span>}
        <button type="button" className={ui.chip} aria-pressed={!alternative && row.requirement === 'optional'} disabled={alternative} onClick={() => onUpdate(row.localId, 'requirement', row.requirement === 'optional' ? 'required' : 'optional')}>Opcional</button>
      </div>
      {open ? (
        <div className={forms.rowMore}>
          <div className={forms.pair}>
            <ChoiceField label="Uso en la receta" value={alternative ? 'required' : row.requirement} options={RECIPE_REQUIREMENT_OPTIONS} disabled={alternative} onChange={value => onUpdate(row.localId, 'requirement', value as RecipeRequirement)} />
            <ChoiceField label="Se puede reemplazar por" value={row.groupId} options={[...groupOptions, { value: '__new__', label: '+ Nuevo grupo de alternativas' }]} placeholder="Nada" onChange={value => onUpdateGroup(row.localId, value)} />
          </div>
          <p className={ui.hint}>{alternative ? 'Con uno de los elementos del grupo alcanza. Para sumar otra opción, ponele el mismo grupo.' : amount ? 'Lo opcional no frena la receta.' : 'Lo opcional no frena la receta. Va por estado: no se descuenta, y al cocinar decís si quedó poco.'}</p>
          <label className={ui.field}><span className={ui.label}>Nota</span><input className={ui.input} value={row.notes} onChange={event => onUpdate(row.localId, 'notes', event.target.value)} placeholder="Picado fino" /></label>
          {alternative ? <label className={ui.field}><span className={ui.label}>Identificador del grupo</span><input className={ui.input} value={row.groupId} onChange={event => onUpdateGroup(row.localId, event.target.value)} /></label> : null}
        </div>
      ) : null}
    </article>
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
