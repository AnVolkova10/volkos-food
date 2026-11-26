import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { getRoute, openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { IdInput } from '@/components/IdInput';
import { StatePicker } from '@/components/StatePicker';
import { Stepper } from '@/components/Stepper';
import ui from '@/components/ui.module.css';
import {
  CONTAINER_OPTIONS, COUNT_UNIT_OPTIONS, ITEM_CATEGORY_OPTIONS_BY_KIND, ITEM_DIET_OPTIONS, ITEM_KIND_OPTIONS, ITEM_MARKET_OPTIONS,
  ITEM_STORAGE_OPTIONS, ITEM_TRACK_OPTIONS, ITEM_UNIT_OPTIONS, JAR_OPTIONS, MEASURE_UNIT_OPTIONS,
} from '@/consts';
import { formatStock } from '@/domain/measures';
import { useStore } from '@/store/useStore';
import type { FieldOption, Item, ItemKind, ItemTrack, SaveItemPayload } from '@/types';
import { guessByName } from '@/utils/foodArtwork';
import type { FoodFamily } from '@/utils/foodArtwork';
import { formatQuantity, quantityStep, roundQuantity, unitLabel } from '@/utils/quantity';
import { capitalize, normalizeText } from '@/utils/text';
import { useItemDrafts } from './itemDrafts';
import {
  buildEditFormValues, buildPricesByMarket, buildSaveItemPayload, createInitialPriceFormValue, createOptionsFromValues,
  DEFAULT_UNIT_BY_TRACK, effectiveTrack, getExistingListOptions, getExistingSingleValueOptions, INITIAL_FORM_VALUES,
  isNonPurchasableItemKind, mergeOptions, parseContent, parseDecimal, priceUnitOf, retypedAmount, storedAmount,
  takesPortion, toggleMultiValue, typedInPieces, updateDefaultPriceUnits, validateItemForm,
} from './itemFormModel';
import type { ItemFormValues, ItemPriceFormValue } from './itemFormModel';
import forms from './forms.module.css';

type ItemFormProps = {
  itemId?: string;
  suggestedName?: string;
  // What a recipe's finder was showing: a tool or a supply is created as one.
  suggestedKind?: ItemKind;
  // Whether this form is the panel open now: an edit takes back what a refused save left only then.
  open?: boolean;
  onBusyChange?: (busy: boolean) => void;
  // A new food for a recipe: it goes there once the sheet has it, and the form makes one food, not one after another.
  onCreated?: (item: Item) => void;
  onDone: () => void;
};

// Typing a known name is enough to fill in what kind of thing it is, and how it is usually followed: seasonings and
// sauces by state, the rest counted.
const FAMILY_DEFAULTS: Record<FoodFamily, { kind: ItemKind; cat: string; track: ItemTrack }> = {
  produce: { kind: 'ingredient', cat: 'vegetable', track: 'count' },
  protein: { kind: 'ingredient', cat: 'protein', track: 'count' },
  dairy: { kind: 'ingredient', cat: 'dairy', track: 'count' },
  pantry: { kind: 'ingredient', cat: 'carbohydrates', track: 'count' },
  seasoning: { kind: 'ingredient', cat: 'seasoning', track: 'state' },
  sauces: { kind: 'ingredient', cat: 'dressing', track: 'state' },
  sweet: { kind: 'ingredient', cat: 'sweet', track: 'count' },
  prep: { kind: 'prep', cat: 'cooked', track: 'count' },
  tools: { kind: 'tool', cat: 'cookware', track: 'count' },
  supply: { kind: 'supply', cat: 'other', track: 'count' },
};

const hasOption = (options: FieldOption[], value: string) => options.some(option => option.value === value);

// An edit saves on its own once its panel is closed (Ángela, 25/11). If the sheet refuses it, what was typed waits as a
// draft: the panel opens again with it when no other panel is open, and otherwise the next time that food is edited.
function saveEditInBackground(itemId: string, payload: SaveItemPayload, values: ItemFormValues, baseline: ItemFormValues) {
  const { saveItem, notify } = useStore.getState();
  void saveItem(payload).then(result => {
    if (result.ok) { notify('ok', `${result.data.item.name}: cambios guardados`); return; }
    useItemDrafts.getState().keep(itemId, { values, baseline, message: result.error.message });
    const { params } = getRoute();
    const elsewhere = Boolean(params.panel) && !(params.panel === 'alimento' && params.id === itemId);
    notify('error', `No se guardó ${values.name.trim()}: ${result.error.message}${elsewhere ? ' Lo que escribiste vuelve cuando lo edites.' : ''}`);
    if (!params.panel) openPanel('alimento', itemId);
  });
}

export function ItemForm({ itemId, suggestedName, suggestedKind, open = true, onBusyChange, onCreated, onDone }: ItemFormProps) {
  const formId = useId();
  const items = useStore(state => state.items);
  const inventory = useStore(state => state.inventory);
  const itemPrices = useStore(state => state.itemPrices);
  const recipes = useStore(state => state.recipes);
  const recipeItems = useStore(state => state.recipeItems);
  const itemsLoaded = useStore(state => state.status.items.loaded);
  const inventoryStatus = useStore(state => state.status.inventory);
  const pricesStatus = useStore(state => state.status.itemPrices);
  const load = useStore(state => state.load);
  const saveItem = useStore(state => state.saveItem);
  const notify = useStore(state => state.notify);
  const draft = useItemDrafts(state => (itemId ? state.drafts[itemId] : undefined));

  const isEdit = Boolean(itemId);
  const itemToEdit = itemId ? items.find(item => item.id === itemId) ?? null : null;
  const stockRow = itemId ? inventory.find(row => row.itemId === itemId && row.active) ?? null : null;
  // Editing starts from what the sheet says now, never from an old copy (or from what a save the sheet refused left,
  // which wins). Both are ready in the first render whenever they can be, so the panel slides in with the whole form
  // already in place instead of drawing it on the way.
  const editReady = isEdit && Boolean(itemToEdit) && inventoryStatus.fresh && pricesStatus.fresh;
  const editValues = () => (itemToEdit
    ? buildEditFormValues(itemToEdit, stockRow, itemPrices.filter(price => price.itemId === itemToEdit.id && price.active))
    : INITIAL_FORM_VALUES);
  const [start] = useState(() => {
    const left = itemId && open ? useItemDrafts.getState().drafts[itemId] : undefined;
    if (left) return { values: left.values, baseline: left.baseline };
    const values = editReady ? editValues() : null;
    return values ? { values, baseline: values } : null;
  });
  const [form, setForm] = useState<ItemFormValues>(start?.values ?? INITIAL_FORM_VALUES);
  // What an edit opened with: saving sends only what differs from it.
  const [baseline, setBaseline] = useState<ItemFormValues | null>(start?.baseline ?? null);
  const [initialized, setInitialized] = useState(!isEdit || Boolean(start));
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const categoryWasChosen = useRef(isEdit);
  const submitting = useRef(false);
  const summary = useRef<HTMLDivElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => { onBusyChange?.(isSubmitting); return () => onBusyChange?.(false); }, [isSubmitting, onBusyChange]);

  // When the sheet had not been read yet during this visit, the form fills in once it is.
  useEffect(() => {
    if (!isEdit || initialized || !editReady || !itemToEdit || draft) return;
    const values = buildEditFormValues(itemToEdit, stockRow, itemPrices.filter(price => price.itemId === itemToEdit.id && price.active));
    setForm(values);
    setBaseline(values);
    setInitialized(true);
  }, [draft, editReady, initialized, isEdit, itemPrices, itemToEdit, stockRow]);
  // A refused save's draft, taken back with what went wrong on top: on opening, or as it arrives while open.
  useEffect(() => {
    if (!itemId || !open || !draft) return;
    const taken = useItemDrafts.getState().take(itemId);
    if (!taken) return;
    setForm(taken.values);
    setBaseline(taken.baseline);
    setInitialized(true);
    setProblem(`No se guardó: ${taken.message} Tus datos siguen acá: revisalos y volvé a guardar.`);
    requestAnimationFrame(() => summary.current?.focus());
  }, [draft, itemId, open]);

  const applyName = (name: string) => {
    setForm(current => {
      // A known name suggests the kind, category and way of following; the id is never made up from it (19/11).
      const guess = !isEdit && !categoryWasChosen.current ? guessByName(name) : null;
      const defaults = guess ? FAMILY_DEFAULTS[guess.family] : null;
      return {
        ...current,
        name,
        ...(defaults ? { kind: defaults.kind, cat: defaults.cat, ...trackFields(current, defaults.track) } : {}),
      };
    });
    setJustSaved(null);
  };
  const applyNameRef = useRef(applyName);
  applyNameRef.current = applyName;
  useEffect(() => {
    if (suggestedName) { applyNameRef.current(capitalize(suggestedName)); nameInput.current?.focus(); }
    // What the name suggests gives way to the kind the finder was showing.
    if (suggestedKind) {
      categoryWasChosen.current = true;
      setForm(current => (current.kind === suggestedKind ? current
        : { ...current, kind: suggestedKind, cat: '', low: isNonPurchasableItemKind(suggestedKind) ? '0' : current.low }));
    }
  }, [suggestedName, suggestedKind]);

  const track = effectiveTrack(form);
  const isNonPurchasable = isNonPurchasableItemKind(form.kind);
  const validationErrors = validateItemForm(form, items, itemId ?? null);
  const visibleErrors = hasTriedSubmit ? validationErrors : [];
  const categoryOptions = mergeOptions(ITEM_CATEGORY_OPTIONS_BY_KIND[form.kind], getExistingSingleValueOptions(items, 'cat', item => item.kind === form.kind), createOptionsFromValues([form.cat]));
  const countUnitOptions = mergeOptions(COUNT_UNIT_OPTIONS, hasOption(MEASURE_UNIT_OPTIONS, form.unit) ? [] : createOptionsFromValues([form.unit]));
  const measureUnitOptions = mergeOptions(MEASURE_UNIT_OPTIONS, createOptionsFromValues([form.unit]));
  const containerOptions = mergeOptions(CONTAINER_OPTIONS, createOptionsFromValues([form.container]));
  const jarOptions = mergeOptions(JAR_OPTIONS.filter(option => option.value), createOptionsFromValues([form.container]));
  const priceUnitOptions = mergeOptions(ITEM_UNIT_OPTIONS, getExistingSingleValueOptions(items, 'unit'), createOptionsFromValues([form.unit, form.container]));
  const storageOptions = mergeOptions(ITEM_STORAGE_OPTIONS, getExistingSingleValueOptions(items, 'storage'), createOptionsFromValues([form.storage]));
  const marketOptions = mergeOptions(ITEM_MARKET_OPTIONS, getExistingListOptions(items, 'market'), createOptionsFromValues(form.market));
  const dietOptions = mergeOptions(ITEM_DIET_OPTIONS, getExistingListOptions(items, 'diet'), createOptionsFromValues(form.diet));
  const disabled = isSubmitting || !initialized || !itemsLoaded;
  // Something measured is typed in its containers: «paquetes», a quarter at a time. What is measured one at a time goes
  // in whole pieces, as on its card: «4 unidades», with the packages beside it.
  const pieces = typedInPieces(form);
  const amountUnit = pieces ? form.unit : track === 'measure' ? form.container || 'container' : form.unit;
  const amountStep = pieces ? 1 : track === 'measure' ? 0.25 : quantityStep(form.unit);
  const content = parseContent(form);

  const twin = useMemo(() => {
    const wanted = normalizeText(form.name);
    if (isEdit || wanted.length < 3) return null;
    return items.find(item => item.active && normalizeText(item.name) === wanted) ?? null;
  }, [form.name, isEdit, items]);
  const twinStock = twin ? inventory.find(row => row.itemId === twin.id && row.active) ?? null : null;

  const update = <TField extends keyof ItemFormValues>(field: TField, value: ItemFormValues[TField]) => {
    setForm(current => ({ ...current, [field]: value }));
    setJustSaved(null);
  };
  const updateKind = (kind: ItemKind) => {
    categoryWasChosen.current = true;
    setForm(current => ({ ...current, kind, cat: '', low: isNonPurchasableItemKind(kind) ? '0' : current.low }));
  };
  const updateTrack = (next: ItemTrack) => {
    categoryWasChosen.current = true;
    setForm(current => ({ ...current, ...trackFields(current, next) }));
    setJustSaved(null);
  };
  const updateUnit = (unit: string) =>
    setForm(current => {
      const next = { ...current, unit };
      // From containers to pieces or back, the amounts keep what they mean.
      const toPieces = typedInPieces(next);
      const retype = (text: string) => (toPieces === typedInPieces(current) ? text : retypedAmount(text, parseContent(current), toPieces));
      return {
        ...next, inventoryQuantity: retype(current.inventoryQuantity), low: retype(current.low),
        pricesByMarket: updateDefaultPriceUnits(current.pricesByMarket, priceUnitOf(current), priceUnitOf(next)),
      };
    });
  const updateContainer = (container: string) =>
    setForm(current => ({ ...current, container, pricesByMarket: updateDefaultPriceUnits(current.pricesByMarket, priceUnitOf(current), priceUnitOf({ ...current, container })) }));
  const updateMarkets = (market: string[]) =>
    setForm(current => ({ ...current, market, pricesByMarket: buildPricesByMarket(market, current.pricesByMarket, priceUnitOf(current)) }));
  const updatePrice = <TField extends keyof ItemPriceFormValue>(market: string, field: TField, value: ItemPriceFormValue[TField]) =>
    setForm(current => ({
      ...current,
      pricesByMarket: { ...current.pricesByMarket, [market]: { ...createInitialPriceFormValue(priceUnitOf(current)), ...current.pricesByMarket[market], [field]: value } },
    }));
  const reset = () => {
    setForm(INITIAL_FORM_VALUES);
    setHasTriedSubmit(false);
    setProblem(null);
    setDetailsOpen(false);
    categoryWasChosen.current = false;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || disabled) return;
    setHasTriedSubmit(true);
    setJustSaved(null);
    setProblem(null);
    if (validationErrors.length > 0) {
      setDetailsOpen(true);
      requestAnimationFrame(() => summary.current?.focus());
      return;
    }
    setHasTriedSubmit(false);

    // An edit closes its panel at once and saves on its own (Ángela, 25/11): the kitchen never waits for it.
    if (itemId && baseline) {
      const payload = buildSaveItemPayload(form, { originalId: itemId, baseline });
      onDone();
      if (payload) saveEditInBackground(itemId, payload, form, baseline);
      return;
    }

    // A new food waits for its one request: «Guardar y cargar otro» empties the form only once it is saved.
    const payload = buildSaveItemPayload(form);
    if (!payload) return;
    const addAnother = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'another';
    submitting.current = true;
    setIsSubmitting(true);
    try {
      const saved = await saveItem(payload);
      if (!saved.ok) { setProblem(saved.error.message); requestAnimationFrame(() => summary.current?.focus()); return; }
      const savedItem = saved.data.item;
      reset();
      if (onCreated) {
        notify('ok', `${savedItem.name} ya está en la mesa`);
        onCreated(savedItem);
        onDone();
      } else if (addAnother) {
        setJustSaved(savedItem.name);
        requestAnimationFrame(() => { nameInput.current?.focus(); nameInput.current?.closest('[class*="body"]')?.scrollTo({ top: 0, behavior: 'smooth' }); });
      } else {
        notify('ok', `${savedItem.name} ya está en la mesa`);
        onDone();
      }
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  if (isEdit && !initialized) {
    const waitingFailed = (inventoryStatus.error && !inventoryStatus.loading) || (pricesStatus.error && !pricesStatus.loading);
    return (
      <div className={forms.waiting} role="status">
        {itemsLoaded && !itemToEdit ? <p>No encontramos ese alimento.</p>
          : waitingFailed ? <>
            <p>Para editar hace falta leer la planilla, y ahora no responde.</p>
            <button type="button" className={ui.quiet} onClick={() => { void load('inventory', true); void load('itemPrices', true); }}>Reintentar</button>
          </> : <><span className={ui.spinner} /><p>Trayendo los datos al día…</p></>}
      </div>
    );
  }

  // The recipes ask for this food in its unit: changing the unit leaves their amounts in the old one.
  const usedIn = itemToEdit ? recipes.filter(recipe => recipeItems.some(row => row.recipeId === recipe.id && row.itemId === itemToEdit.id)) : [];
  const unitChanged = Boolean(itemToEdit) && track !== 'state' && form.kind !== 'tool' && form.unit.trim() !== itemToEdit?.unit;
  const quantityInvalid = hasTriedSubmit && form.addInitialStock && parseDecimal(form.inventoryQuantity) === null;
  const storedStock = track === 'measure' && content !== null && form.addInitialStock ? storedAmount(form.inventoryQuantity, form) : null;

  return (
    <form className={forms.form} onSubmit={submit} noValidate>
      <fieldset className={forms.fields} disabled={disabled}>
        {justSaved ? <div className={ui.success} role="status"><Icon name="check" size={17} /> {justSaved} ya está en la mesa. Cargá el siguiente.</div> : null}
        {problem || visibleErrors.length > 0 ? (
          <div className={ui.error} ref={summary} tabIndex={-1} role="alert">
            {problem ?? <><strong>Falta un detalle</strong><ul>{visibleErrors.map(message => <li key={message}>{message}</li>)}</ul></>}
          </div>
        ) : null}

        <div className={forms.hero}>
          {/* Its drawing comes from its id: a new food shows its category's until it is drawn. */}
          <span className={forms.preview}><FoodVisual id={form.id} category={form.cat} kind={form.kind} /></span>
          <label className={forms.nameField}>
            <span className={ui.visuallyHidden}>Nombre</span>
            <input ref={nameInput} name="item-name" value={form.name} onChange={event => applyName(event.target.value)} placeholder={isEdit ? 'Nombre' : '¿Qué es?'} autoComplete="off" data-autofocus={isEdit ? undefined : true} enterKeyHint="done" required />
          </label>
        </div>

        <label className={ui.field}>
          <span className={ui.label}>Identificador, en inglés</span>
          <IdInput className={ui.input} value={form.id} onChange={value => update('id', value)} placeholder="carrot" aria-invalid={hasTriedSubmit && !form.id.trim()} />
          <span className={ui.hint}>{isEdit ? 'Cambiarlo actualiza las referencias en recetas, stock y precios.' : 'Minúsculas, sin tildes, con las palabras unidas por _. De él sale su dibujo.'}</span>
        </label>

        {twin ? (
          <div className={ui.warning} role="status">
            Ya tenés {twin.name}{twinStock ? ` (${formatStock(twin, twinStock)})` : ''}.
            {onCreated
              ? <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => { onCreated(twin); onDone(); }}>Sumarlo a la receta</button>
              : <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => openPanel('alimento', twin.id)}>Abrirlo</button>}
          </div>
        ) : null}

        <div className={forms.group}>
          <span className={ui.label} id={`${formId}-kind`}>Qué es</span>
          <div className={ui.chips} role="radiogroup" aria-labelledby={`${formId}-kind`}>
            {ITEM_KIND_OPTIONS.map(option => <button key={option.value} type="button" role="radio" className={ui.chip} aria-checked={form.kind === option.value} onClick={() => updateKind(option.value)}>{option.label}</button>)}
          </div>
        </div>

        <div className={forms.group}>
          <span className={ui.label} id={`${formId}-cat`}>Categoría</span>
          <div className={ui.chips} role="radiogroup" aria-labelledby={`${formId}-cat`}>
            {categoryOptions.map(option => <button key={option.value} type="button" role="radio" className={ui.chip} aria-checked={form.cat === option.value} onClick={() => { categoryWasChosen.current = true; update('cat', option.value); }}>{option.label}</button>)}
          </div>
        </div>

        {form.kind !== 'tool' ? (
          <div className={forms.group}>
            <span className={ui.label} id={`${formId}-track`}>Cómo lo llevás</span>
            <div className={ui.chips} role="radiogroup" aria-labelledby={`${formId}-track`}>
              {ITEM_TRACK_OPTIONS.map(option => <button key={option.value} type="button" role="radio" className={ui.chip} aria-checked={form.track === option.value} onClick={() => updateTrack(option.value)}>{option.label}</button>)}
            </div>
            <p className={ui.hint}>{ITEM_TRACK_OPTIONS.find(option => option.value === form.track)?.hint}</p>
          </div>
        ) : null}

        {track === 'measure' ? (
          <div className={forms.group}>
            <span className={ui.label} id={`${formId}-container`}>Viene en</span>
            <div className={forms.measureRow} aria-labelledby={`${formId}-container`}>
              <select className={ui.select} value={form.container} onChange={event => updateContainer(event.target.value)} aria-label="Envase">
                <option value="">Elegí…</option>
                {containerOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              <span>de</span>
              <input className={ui.input} inputMode="decimal" value={form.content} onChange={event => update('content', event.target.value)} placeholder="500" aria-label="Cuánto trae" />
              <select className={ui.select} value={form.unit} onChange={event => updateUnit(event.target.value)} aria-label="Medida">
                {measureUnitOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </div>
            <p className={ui.hint}>Las recetas lo piden en {MEASURE_UNIT_OPTIONS.find(option => option.value === form.unit)?.label ?? form.unit}; en la mesa lo ves por {unitLabel(form.container || 'container', 1)}.</p>
            {takesPortion(form) ? (
              <>
                <div className={forms.portionRow}>
                  <span>1 porción =</span>
                  <input className={ui.input} inputMode="decimal" value={form.portion} onChange={event => update('portion', event.target.value)} placeholder="200" aria-label="Cuánto es una porción" />
                  <span>{form.unit.trim().toLowerCase() === 'ml' ? 'ml' : 'g'}</span>
                </div>
                <p className={ui.hint}>Si la cargás, el − y el + de la ficha van de a una porción, y una receta nueva arranca en una porción.</p>
              </>
            ) : null}
          </div>
        ) : null}

        {track === 'state' ? (
          <label className={ui.field}>
            <span className={ui.label}>Va en</span>
            <select className={ui.select} value={form.container} onChange={event => update('container', event.target.value)}>
              <option value="">Sin frasco</option>
              {jarOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        ) : null}

        <div className={forms.group}>
          <label className={ui.check}>
            <input type="checkbox" checked={form.addInitialStock} onChange={event => update('addInitialStock', event.target.checked)} />
            {isEdit ? (track === 'state' ? 'Guardar también cómo está' : 'Guardar también cuánto hay') : 'Ya lo tengo en casa'}
          </label>
          {track === 'state' ? (
            form.addInitialStock ? <StatePicker wide value={form.inventoryState} onChange={state => update('inventoryState', state)} label="Cuánto queda" /> : null
          ) : (
            <div className={forms.amountRow}>
              {form.addInitialStock ? <Stepper value={form.inventoryQuantity} onChange={value => update('inventoryQuantity', value)} step={amountStep} label="Cantidad" unit={track === 'measure' ? unitLabel(amountUnit, parseDecimal(form.inventoryQuantity) ?? 2) : undefined} invalid={quantityInvalid} /> : null}
              {track === 'count' ? (
                <select className={ui.select} value={form.unit} onChange={event => updateUnit(event.target.value)} aria-label="Se cuenta en">
                  {countUnitOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              ) : storedStock !== null && content !== null ? (
                <span className={ui.hint}>{pieces ? formatQuantity(roundQuantity(storedStock / content), form.container || 'container') : formatQuantity(storedStock, form.unit)}</span>
              ) : null}
            </div>
          )}
        </div>

        {unitChanged && usedIn.length > 0 ? (
          <div className={ui.warning} role="status">
            {usedIn.length === 1 ? 'La receta' : 'Las recetas'} {usedIn.map(recipe => `«${recipe.name}»`).join(', ')} {usedIn.length === 1 ? 'lo pide' : 'lo piden'} en {unitLabel(itemToEdit?.unit ?? '', 2)}. Después de guardar, revisá sus cantidades: quedan en la unidad de antes.
          </div>
        ) : null}

        <label className={ui.field}>
          <span className={ui.label}>Dónde se guarda</span>
          <select className={ui.select} value={form.storage} onChange={event => update('storage', event.target.value)}>
            <option value="">Sin lugar fijo</option>
            {storageOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>

        <section className={forms.more}>
          <button type="button" className={forms.moreToggle} aria-expanded={detailsOpen} aria-controls={`${formId}-more`} onClick={() => setDetailsOpen(open => !open)}>
            Más detalles <Icon name="chevron-down" size={18} />
          </button>
          <div className={forms.moreBody} id={`${formId}-more`} hidden={!detailsOpen}>
            {form.addInitialStock ? (
              <label className={ui.field}><span className={ui.label}>Vence el</span><input className={ui.input} type="date" value={form.inventoryDueDate} onChange={event => update('inventoryDueDate', event.target.value)} /></label>
            ) : null}
            {!isNonPurchasable && track !== 'state' ? (
              <label className={ui.field}>
                <span className={ui.label}>Avisarme cuando quede esto o menos{track === 'measure' ? ` (en ${unitLabel(amountUnit, 2)})` : ''}</span>
                <input className={ui.input} inputMode="decimal" value={form.low} onChange={event => update('low', event.target.value)} placeholder="0" />
              </label>
            ) : null}
            <ChipsField label="Dónde lo comprás" values={form.market} options={marketOptions} onChange={updateMarkets} />
            {form.market.map(market => {
              const price = form.pricesByMarket[market] ?? createInitialPriceFormValue(priceUnitOf(form));
              return (
                <fieldset key={market} className={forms.price}>
                  <legend>Precio en {capitalize(market)}</legend>
                  <label className={ui.field}><span className={ui.label}>Precio ($)</span><input className={ui.input} inputMode="decimal" value={price.price} onChange={event => updatePrice(market, 'price', event.target.value)} placeholder="0" /></label>
                  <label className={ui.field}><span className={ui.label}>Por</span><input className={ui.input} inputMode="decimal" value={price.quantity} onChange={event => updatePrice(market, 'quantity', event.target.value)} placeholder="1" /></label>
                  <label className={ui.field}><span className={ui.label}>Unidad</span>
                    <select className={ui.select} value={price.unit} onChange={event => updatePrice(market, 'unit', event.target.value)}>{priceUnitOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                  </label>
                  <label className={`${ui.field} ${forms.span}`}><span className={ui.label}>Nota del precio</span><input className={ui.input} value={price.notes} onChange={event => updatePrice(market, 'notes', event.target.value)} placeholder="Pack de 12" /></label>
                </fieldset>
              );
            })}
            <label className={ui.field}><span className={ui.label}>Notas</span><textarea className={ui.textarea} value={form.notes} onChange={event => update('notes', event.target.value)} /></label>
            <ChipsField label="Alimentación" values={form.diet} options={dietOptions} onChange={values => update('diet', values)} />
            <label className={ui.check}><input type="checkbox" checked={form.active} onChange={event => update('active', event.target.checked)} />Activo en mi cocina</label>
          </div>
        </section>
      </fieldset>

      <div className={forms.footer}>
        <button className={ui.button} type="submit" value="finish" disabled={disabled}>
          {isSubmitting ? <><span className={ui.spinner} /> Guardando…</> : isEdit ? 'Guardar cambios' : 'Guardar'}
        </button>
        {!isEdit && !onCreated ? <button className={ui.quiet} type="submit" value="another" disabled={disabled}>Guardar y cargar otro</button> : null}
      </div>
    </form>
  );
}

// Switching how a food is followed brings a unit and a container that fit it, keeping what still does.
function trackFields(current: ItemFormValues, track: ItemTrack): Partial<ItemFormValues> {
  if (track === current.track) return {};
  if (track === 'measure') {
    return {
      track,
      unit: hasOption(MEASURE_UNIT_OPTIONS, current.unit) ? current.unit : DEFAULT_UNIT_BY_TRACK.measure,
      container: hasOption(CONTAINER_OPTIONS, current.container) ? current.container : 'package',
    };
  }
  if (track === 'state') {
    return { track, container: hasOption(JAR_OPTIONS, current.container) ? current.container : '' };
  }
  return { track, unit: hasOption(COUNT_UNIT_OPTIONS, current.unit) ? current.unit : DEFAULT_UNIT_BY_TRACK.count, container: '' };
}

function ChipsField({ label, values, options, onChange }: { label: string; values: string[]; options: FieldOption[]; onChange: (values: string[]) => void }) {
  return (
    <fieldset className={forms.group}>
      <legend className={ui.label}>{label}</legend>
      <div className={ui.chips}>
        {options.map(option => <button key={option.value} type="button" className={ui.chip} aria-pressed={values.includes(option.value)} onClick={() => onChange(toggleMultiValue(values, option.value))}>{option.label}</button>)}
      </div>
    </fieldset>
  );
}
