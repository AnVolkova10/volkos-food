import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { Stepper } from '@/components/Stepper';
import ui from '@/components/ui.module.css';
import {
  ITEM_CATEGORY_OPTIONS_BY_KIND, ITEM_DIET_OPTIONS, ITEM_KIND_OPTIONS, ITEM_MARKET_OPTIONS,
  ITEM_STORAGE_OPTIONS, ITEM_TASTE_OPTIONS, ITEM_UNIT_OPTIONS,
} from '@/consts';
import { useStore } from '@/store/useStore';
import type { FieldOption, ItemKind } from '@/types';
import { toDateInput } from '@/utils/dates';
import { allArtwork, ARTWORK_PREFIX, resolveArtwork } from '@/utils/foodArtwork';
import type { FoodFamily } from '@/utils/foodArtwork';
import { formatQuantity, quantityStep } from '@/utils/quantity';
import { capitalize, normalizeText } from '@/utils/text';
import {
  buildAddItemPayload, buildEditFormValues, buildItemPricePayloads, buildPricesByMarket, buildUpdateItemPayload,
  createInitialPriceFormValue, createOptionsFromValues, getExistingListOptions, getExistingSingleValueOptions,
  INITIAL_FORM_VALUES, isNonPurchasableItemKind, mergeOptions, parseDecimal, suggestItemId, toggleMultiValue,
  updateDefaultPriceUnits, validateItemForm,
} from './itemFormModel';
import type { ItemFormValues, ItemPriceFormValue } from './itemFormModel';
import forms from './forms.module.css';

type ItemFormProps = {
  itemId?: string;
  suggestedName?: string;
  onBusyChange?: (busy: boolean) => void;
  onDone: () => void;
};

// Typing a known name is enough to fill in what kind of thing it is.
const FAMILY_DEFAULTS: Record<FoodFamily, { kind: ItemKind; cat: string }> = {
  produce: { kind: 'ingredient', cat: 'vegetable' },
  protein: { kind: 'ingredient', cat: 'protein' },
  dairy: { kind: 'ingredient', cat: 'dairy' },
  pantry: { kind: 'ingredient', cat: 'carbohydrates' },
  seasoning: { kind: 'ingredient', cat: 'seasoning' },
  sauces: { kind: 'ingredient', cat: 'dressing' },
  sweet: { kind: 'ingredient', cat: 'sweet' },
  prep: { kind: 'prep', cat: 'cooked' },
  tools: { kind: 'tool', cat: 'cookware' },
  supply: { kind: 'supply', cat: 'other' },
};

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
        ...(defaults ? { kind: defaults.kind, cat: defaults.cat } : {}),
      };
    });
    setJustSaved(null);
  };
  const applyNameRef = useRef(applyName);
  applyNameRef.current = applyName;
  useEffect(() => {
    if (suggestedName) { applyNameRef.current(capitalize(suggestedName)); nameInput.current?.focus(); }
  }, [suggestedName]);

  const isNonPurchasable = isNonPurchasableItemKind(form.kind);
  const validationErrors = validateItemForm(form, items, savedCatalogItemId ?? itemId ?? null);
  const visibleErrors = hasTriedSubmit ? validationErrors : [];
  const categoryOptions = mergeOptions(ITEM_CATEGORY_OPTIONS_BY_KIND[form.kind], getExistingSingleValueOptions(items, 'cat', item => item.kind === form.kind), createOptionsFromValues([form.cat]));
  const unitOptions = mergeOptions(ITEM_UNIT_OPTIONS, getExistingSingleValueOptions(items, 'unit'), createOptionsFromValues([form.unit]));
  const storageOptions = mergeOptions(ITEM_STORAGE_OPTIONS, getExistingSingleValueOptions(items, 'storage'), createOptionsFromValues([form.storage]));
  const marketOptions = mergeOptions(ITEM_MARKET_OPTIONS, getExistingListOptions(items, 'market'), createOptionsFromValues(form.market));
  const dietOptions = mergeOptions(ITEM_DIET_OPTIONS, getExistingListOptions(items, 'diet'), createOptionsFromValues(form.diet));
  const tasteOptions = mergeOptions(ITEM_TASTE_OPTIONS, getExistingListOptions(items, 'taste'), createOptionsFromValues(form.taste));
  const disabled = isSubmitting || !initialized || !itemsLoaded;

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
  const updateUnit = (unit: string) =>
    setForm(current => ({ ...current, unit, pricesByMarket: updateDefaultPriceUnits(current.pricesByMarket, current.unit, unit) }));
  const updateMarkets = (market: string[]) =>
    setForm(current => ({ ...current, market, pricesByMarket: buildPricesByMarket(market, current.pricesByMarket, current.unit) }));
  const updatePrice = <TField extends keyof ItemPriceFormValue>(market: string, field: TField, value: ItemPriceFormValue[TField]) =>
    setForm(current => ({
      ...current,
      pricesByMarket: { ...current.pricesByMarket, [market]: { ...createInitialPriceFormValue(current.unit), ...current.pricesByMarket[market], [field]: value } },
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
        const stock = await saveInventory({ itemId: savedItem.id, quantity: parseDecimal(form.inventoryQuantity) ?? 0, dueDate, notes: form.inventoryNotes.trim(), active: true });
        if (!stock.ok) failedParts.push('la cantidad');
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
            Ya tenés {twin.name}{twinStock ? ` (${formatQuantity(twinStock.quantity, twin.unit)})` : ''}.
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

        <div className={forms.group}>
          <label className={ui.check}>
            <input type="checkbox" checked={form.addInitialStock} onChange={event => update('addInitialStock', event.target.checked)} />
            {isEdit ? 'Guardar también cuánto hay' : 'Ya lo tengo en casa'}
          </label>
          <div className={forms.amountRow}>
            {form.addInitialStock ? <Stepper value={form.inventoryQuantity} onChange={value => update('inventoryQuantity', value)} step={quantityStep(form.unit)} label="Cantidad" invalid={quantityInvalid} /> : null}
            <select className={ui.select} value={form.unit} onChange={event => updateUnit(event.target.value)} aria-label="Unidad de medida">
              {unitOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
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
            {!isNonPurchasable ? (
              <label className={ui.field}>
                <span className={ui.label}>Avisarme cuando quede esto o menos</span>
                <input className={ui.input} inputMode="decimal" value={form.low} onChange={event => update('low', event.target.value)} placeholder="0" />
              </label>
            ) : null}
            <ChipsField label="Dónde lo comprás" values={form.market} options={marketOptions} onChange={updateMarkets} />
            {form.market.map(market => {
              const price = form.pricesByMarket[market] ?? createInitialPriceFormValue(form.unit);
              return (
                <fieldset key={market} className={forms.price}>
                  <legend>Precio en {capitalize(market)}</legend>
                  <label className={ui.field}><span className={ui.label}>Precio ($)</span><input className={ui.input} inputMode="decimal" value={price.price} onChange={event => updatePrice(market, 'price', event.target.value)} placeholder="0" /></label>
                  <label className={ui.field}><span className={ui.label}>Por</span><input className={ui.input} inputMode="decimal" value={price.quantity} onChange={event => updatePrice(market, 'quantity', event.target.value)} placeholder="1" /></label>
                  <label className={ui.field}><span className={ui.label}>Unidad</span>
                    <select className={ui.select} value={price.unit} onChange={event => updatePrice(market, 'unit', event.target.value)}>{unitOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                  </label>
                  <label className={`${ui.field} ${forms.span}`}><span className={ui.label}>Nota del precio</span><input className={ui.input} value={price.notes} onChange={event => updatePrice(market, 'notes', event.target.value)} placeholder="Pack de 12" /></label>
                </fieldset>
              );
            })}
            <label className={ui.field}><span className={ui.label}>Notas</span><textarea className={ui.textarea} value={form.notes} onChange={event => update('notes', event.target.value)} /></label>
            <ChipsField label="Alimentación" values={form.diet} options={dietOptions} onChange={values => update('diet', values)} />
            <ChipsField label="Sabor" values={form.taste} options={tasteOptions} onChange={values => update('taste', values)} />
            <div>
              <label className={ui.check}><input type="checkbox" checked={form.base} onChange={event => update('base', event.target.checked)} />No descontarlo al cocinar</label>
              <p className={ui.hint}>Para básicos como la sal o el aceite, que reponés a ojo.</p>
            </div>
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
