import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { StatePicker } from '@/components/StatePicker';
import { Stepper } from '@/components/Stepper';
import ui from '@/components/ui.module.css';
import {
  CONTAINER_OPTIONS, COUNT_UNIT_OPTIONS, ITEM_CATEGORY_OPTIONS_BY_KIND, ITEM_DIET_OPTIONS, ITEM_KIND_OPTIONS, ITEM_MARKET_OPTIONS,
  ITEM_STORAGE_OPTIONS, ITEM_TASTE_OPTIONS, ITEM_TRACK_OPTIONS, ITEM_UNIT_OPTIONS, JAR_OPTIONS, MEASURE_UNIT_OPTIONS,
} from '@/consts';
import { formatStock } from '@/domain/measures';
import { useStore } from '@/store/useStore';
import type { FieldOption, ItemKind, ItemTrack } from '@/types';
import { toDateInput } from '@/utils/dates';
import { allArtwork, ARTWORK_PREFIX, resolveArtwork } from '@/utils/foodArtwork';
import type { FoodFamily } from '@/utils/foodArtwork';
import { formatQuantity, quantityStep, unitLabel } from '@/utils/quantity';
import { capitalize, normalizeText } from '@/utils/text';
import {
  buildAddItemPayload, buildEditFormValues, buildInventoryPayload, buildItemPricePayloads, buildPricesByMarket, buildUpdateItemPayload,
  createInitialPriceFormValue, createOptionsFromValues, DEFAULT_UNIT_BY_TRACK, effectiveTrack, getExistingListOptions,
  getExistingSingleValueOptions, INITIAL_FORM_VALUES, isNonPurchasableItemKind, mergeOptions, parseContent, parseDecimal, priceUnitOf,
  storedAmount, suggestItemId, toggleMultiValue, updateDefaultPriceUnits, validateItemForm,
} from './itemFormModel';
import type { ItemFormValues, ItemPriceFormValue } from './itemFormModel';
import forms from './forms.module.css';

type ItemFormProps = {
  itemId?: string;
  suggestedName?: string;
  onBusyChange?: (busy: boolean) => void;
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

export function ItemForm({ itemId, suggestedName, onBusyChange, onDone }: ItemFormProps) {
  const formId = useId();
  const items = useStore(state => state.items);
  const inventory = useStore(state => state.inventory);
  const itemPrices = useStore(state => state.itemPrices);
  const itemsLoaded = useStore(state => state.status.items.loaded);
  const inventoryStatus = useStore(state => state.status.inventory);
  const pricesStatus = useStore(state => state.status.itemPrices);
  const load = useStore(state => state.load);
  const addItem = useStore(state => state.addItem);
  const updateItem = useStore(state => state.updateItem);
  const saveInventory = useStore(state => state.saveInventory);
  const upsertItemPrice = useStore(state => state.upsertItemPrice);
  const notify = useStore(state => state.notify);

  const isEdit = Boolean(itemId);
  const [form, setForm] = useState<ItemFormValues>(INITIAL_FORM_VALUES);
  const [initialized, setInitialized] = useState(!isEdit);
  const [savedCatalogItemId, setSavedCatalogItemId] = useState<string | null>(null);
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const idWasEdited = useRef(isEdit);
  const categoryWasChosen = useRef(isEdit);
  const submitting = useRef(false);
  const summary = useRef<HTMLDivElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => { onBusyChange?.(isSubmitting); return () => onBusyChange?.(false); }, [isSubmitting, onBusyChange]);

  const targetItemId = savedCatalogItemId ?? itemId;
  const itemToEdit = targetItemId ? items.find(item => item.id === targetItemId) ?? null : null;
  const stockRow = targetItemId ? inventory.find(row => row.itemId === targetItemId && row.active) ?? null : null;

  // Editing starts from what the sheet says now, never from an old copy.
  const editReady = isEdit && Boolean(itemToEdit) && inventoryStatus.fresh && pricesStatus.fresh;
  useEffect(() => {
    if (!isEdit || initialized || !editReady || !itemToEdit) return;
    setForm(buildEditFormValues(itemToEdit, stockRow, itemPrices.filter(price => price.itemId === itemToEdit.id && price.active)));
    setInitialized(true);
  }, [editReady, initialized, isEdit, itemPrices, itemToEdit, stockRow]);

  const applyName = (name: string) => {
    setForm(current => {
      const guess = !isEdit && !categoryWasChosen.current ? resolveArtwork(name, current.img) : null;
      const defaults = guess ? FAMILY_DEFAULTS[guess.family] : null;
      return {
        ...current,
        name,
        id: !idWasEdited.current && !savedCatalogItemId ? suggestItemId(name, items) : current.id,
        ...(defaults ? { kind: defaults.kind, cat: defaults.cat, ...trackFields(current, defaults.track) } : {}),
      };
    });
    setJustSaved(null);
  };
  const applyNameRef = useRef(applyName);
  applyNameRef.current = applyName;
  useEffect(() => {
    if (suggestedName) { applyNameRef.current(capitalize(suggestedName)); nameInput.current?.focus(); }
  }, [suggestedName]);

  const track = effectiveTrack(form);
  const isNonPurchasable = isNonPurchasableItemKind(form.kind);
  const validationErrors = validateItemForm(form, items, savedCatalogItemId ?? itemId ?? null);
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
  const tasteOptions = mergeOptions(ITEM_TASTE_OPTIONS, getExistingListOptions(items, 'taste'), createOptionsFromValues(form.taste));
  const disabled = isSubmitting || !initialized || !itemsLoaded;
  // Something measured is typed in its containers: «paquetes», a quarter at a time.
  const amountUnit = track === 'measure' ? form.container || 'container' : form.unit;
  const amountStep = track === 'measure' ? 0.25 : quantityStep(form.unit);
  const content = parseContent(form);

  const twin = useMemo(() => {
    const wanted = normalizeText(form.name);
    if (isEdit || savedCatalogItemId || wanted.length < 3) return null;
    return items.find(item => item.active && normalizeText(item.name) === wanted) ?? null;
  }, [form.name, isEdit, items, savedCatalogItemId]);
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
    setForm(current => ({ ...current, unit, pricesByMarket: updateDefaultPriceUnits(current.pricesByMarket, priceUnitOf(current), priceUnitOf({ ...current, unit })) }));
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
    setSavedCatalogItemId(null);
    setHasTriedSubmit(false);
    setProblem(null);
    setDetailsOpen(false);
    setPickerOpen(false);
    idWasEdited.current = false;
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
    const addAnother = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'another';
    submitting.current = true;
    setIsSubmitting(true);
    setHasTriedSubmit(false);
    try {
      // The catalogue entry may already exist after a partial save: retry its
      // update instead of creating a second item or losing the rest of the form.
      const originalId = savedCatalogItemId ?? itemId;
      const saved = originalId ? await updateItem(buildUpdateItemPayload(form, originalId)) : await addItem(buildAddItemPayload(form));
      if (!saved.ok) { setProblem(saved.error.message); requestAnimationFrame(() => summary.current?.focus()); return; }
      const savedItem = saved.data;
      setSavedCatalogItemId(savedItem.id);

      const failedParts: string[] = [];
      if (form.addInitialStock) {
        // An untouched date goes back exactly as the sheet sent it.
        const original = stockRow?.dueDate ?? '';
        const dueDate = form.inventoryDueDate === toDateInput(original) ? original : form.inventoryDueDate.trim();
        const stock = await saveInventory(buildInventoryPayload(form, savedItem.id, dueDate));
        if (!stock.ok) failedParts.push(track === 'state' ? 'cómo está' : 'la cantidad');
      }
      for (const pricePayload of buildItemPricePayloads(form, savedItem.id)) {
        const price = await upsertItemPrice(pricePayload);
        if (!price.ok) failedParts.push(`el precio de ${pricePayload.market}`);
      }
      if (failedParts.length > 0) {
        setProblem(`${savedItem.name} se guardó, pero falta guardar ${failedParts.join(' y ')}. Tus datos siguen acá: volvé a guardar para reintentar.`);
        requestAnimationFrame(() => summary.current?.focus());
        return;
      }

      if (isEdit) { notify('ok', `${savedItem.name}: cambios guardados`); onDone(); return; }
      reset();
      if (addAnother) {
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

  const usesArtwork = form.img.startsWith(ARTWORK_PREFIX);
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
          <button type="button" className={forms.preview} onClick={() => setPickerOpen(open => !open)} aria-expanded={pickerOpen} aria-label="Elegir ilustración">
            <FoodVisual name={form.name} img={form.img} category={form.cat} kind={form.kind} />
            <span><Icon name="image" size={14} /></span>
          </button>
          <label className={forms.nameField}>
            <span className={ui.visuallyHidden}>Nombre</span>
            <input ref={nameInput} name="item-name" value={form.name} onChange={event => applyName(event.target.value)} placeholder={isEdit ? 'Nombre' : '¿Qué es?'} autoComplete="off" data-autofocus={isEdit ? undefined : true} enterKeyHint="done" required />
          </label>
        </div>

        {twin ? (
          <div className={ui.warning} role="status">
            Ya tenés {twin.name}{twinStock ? ` (${formatStock(twin, twinStock)})` : ''}.
            <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => openPanel('alimento', twin.id)}>Abrirlo</button>
          </div>
        ) : null}

        {pickerOpen ? (
          <div className={forms.picker}>
            <div className={forms.pickerGrid} role="listbox" aria-label="Ilustraciones">
              <button type="button" role="option" aria-selected={!usesArtwork} className={forms.pickerAuto} onClick={() => update('img', '')}>Auto</button>
              {allArtwork().map(artwork => (
                <button key={artwork.key} type="button" role="option" aria-selected={form.img === ARTWORK_PREFIX + artwork.key} title={capitalize(artwork.key)} aria-label={capitalize(artwork.key)} onClick={() => update('img', ARTWORK_PREFIX + artwork.key)}>
                  <FoodVisual img={ARTWORK_PREFIX + artwork.key} />
                </button>
              ))}
            </div>
            <label className={ui.field}>
              <span className={ui.label}>O el enlace de una imagen</span>
              <input className={ui.input} value={usesArtwork ? '' : form.img} onChange={event => update('img', event.target.value)} placeholder="https://…" inputMode="url" />
            </label>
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
            <p className={ui.hint}>Las recetas lo piden en {MEASURE_UNIT_OPTIONS.find(option => option.value === form.unit)?.label ?? form.unit}; en la mesa lo ves por {unitLabel(amountUnit, 1)}.</p>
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
              ) : storedStock !== null ? <span className={ui.hint}>{formatQuantity(storedStock, form.unit)}</span> : null}
            </div>
          )}
        </div>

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
              <div className={forms.pair}>
                <label className={ui.field}><span className={ui.label}>Vence el</span><input className={ui.input} type="date" value={form.inventoryDueDate} onChange={event => update('inventoryDueDate', event.target.value)} /></label>
                <label className={ui.field}><span className={ui.label}>Nota de esta tanda</span><input className={ui.input} value={form.inventoryNotes} onChange={event => update('inventoryNotes', event.target.value)} placeholder="Paquete abierto" /></label>
              </div>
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
            <ChipsField label="Sabor" values={form.taste} options={tasteOptions} onChange={values => update('taste', values)} />
            <label className={ui.check}><input type="checkbox" checked={form.active} onChange={event => update('active', event.target.checked)} />Activo en mi cocina</label>
            <label className={ui.field}>
              <span className={ui.label}>Identificador</span>
              <input className={ui.input} value={form.id} onChange={event => { idWasEdited.current = true; update('id', event.target.value); }} placeholder="Sale del nombre" />
              <span className={ui.hint}>{isEdit ? 'Cambiarlo actualiza las referencias en recetas, stock y precios.' : 'Se arma solo con el nombre.'}</span>
            </label>
          </div>
        </section>
      </fieldset>

      <div className={forms.footer}>
        <button className={ui.button} type="submit" value="finish" disabled={disabled}>
          {isSubmitting ? <><span className={ui.spinner} /> Guardando…</> : isEdit ? 'Guardar cambios' : 'Guardar'}
        </button>
        {!isEdit ? <button className={ui.quiet} type="submit" value="another" disabled={disabled}>Guardar y cargar otro</button> : null}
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
