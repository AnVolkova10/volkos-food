import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import styles from './AddItemScreen.module.css';
import {
  ITEM_CATEGORY_OPTIONS_BY_KIND,
  ITEM_DIET_OPTIONS,
  ITEM_KIND_OPTIONS,
  ITEM_MARKET_OPTIONS,
  ITEM_STORAGE_OPTIONS,
  ITEM_TASTE_OPTIONS,
  ITEM_UNIT_OPTIONS,
  NON_PURCHASABLE_ITEM_KINDS,
} from '@/consts';
import { useStore } from '@/store/useStore';
import type {
  AddItemPayload,
  FieldOption,
  InventoryItem,
  Item,
  ItemPrice,
  ItemKind,
  UpdateItemPayload,
  UpsertItemPricePayload,
} from '@/types';

type ItemPriceFormValue = {
  price: string;
  quantity: string;
  unit: string;
  notes: string;
};

type ItemFormValues = {
  id: string;
  name: string;
  kind: ItemKind;
  cat: string;
  unit: string;
  img: string;
  market: string[];
  storage: string;
  diet: string[];
  taste: string[];
  base: boolean;
  low: string;
  notes: string;
  active: boolean;
  addInitialStock: boolean;
  inventoryQuantity: string;
  inventoryDueDate: string;
  inventoryNotes: string;
  pricesByMarket: Record<string, ItemPriceFormValue>;
};

const INITIAL_FORM_VALUES: ItemFormValues = {
  id: '',
  name: '',
  kind: 'ingredient',
  cat: '',
  unit: 'unit',
  img: '',
  market: [],
  storage: '',
  diet: [],
  taste: [],
  base: false,
  low: '0',
  notes: '',
  active: true,
  addInitialStock: true,
  inventoryQuantity: '1',
  inventoryDueDate: '',
  inventoryNotes: '',
  pricesByMarket: {},
};

type AddItemScreenProps = {
  itemId?: string;
  onBack?: () => void;
  onSaved?: (itemId: string) => void;
};


export function AddItemScreen({ itemId, onBack, onSaved }: AddItemScreenProps = {}) {
  const formId = useId();
  const items = useStore((state) => state.items);
  const inventory = useStore((state) => state.inventory);
  const itemPrices = useStore((state) => state.itemPrices);
  const hasLoadedItems = useStore((state) => state.hasLoadedItems);
  const hasLoadedInventory = useStore((state) => state.hasLoadedInventory);
  const hasLoadedItemPrices = useStore((state) => state.hasLoadedItemPrices);
  const isLoadingItems = useStore((state) => state.isLoadingItems);
  const isLoadingInventory = useStore((state) => state.isLoadingInventory);
  const isLoadingItemPrices = useStore((state) => state.isLoadingItemPrices);
  const isSaving = useStore((state) => state.isSaving);
  const error = useStore((state) => state.error);
  const loadItems = useStore((state) => state.loadItems);
  const loadInventory = useStore((state) => state.loadInventory);
  const loadItemPrices = useStore((state) => state.loadItemPrices);
  const addItem = useStore((state) => state.addItem);
  const updateItem = useStore((state) => state.updateItem);
  const upsertItemPrice = useStore((state) => state.upsertItemPrice);
  const updateInventoryItem = useStore((state) => state.updateInventoryItem);
  const isEditMode = Boolean(itemId);
  const [form, setForm] = useState<ItemFormValues>(INITIAL_FORM_VALUES);
  const [initializedEditItemId, setInitializedEditItemId] = useState<string | null>(null);
  const [savedCatalogItemId, setSavedCatalogItemId] = useState<string | null>(null);
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [partialSaveMessage, setPartialSaveMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const idWasEdited = useRef(false);
  const submitting = useRef(false);
  const errorSummary = useRef<HTMLDivElement>(null);
  const formElement = useRef<HTMLFormElement>(null);
  const targetItemId = savedCatalogItemId ?? itemId;
  const itemToEdit = targetItemId ? items.find((item) => item.id === targetItemId) ?? null : null;
  const inventoryItemToEdit = targetItemId
    ? inventory.find((entry) => entry.itemId === targetItemId && entry.active) ?? null
    : null;
  const itemPricesToEdit = targetItemId
    ? itemPrices.filter((price) => price.itemId === targetItemId && price.active)
    : [];

  useEffect(() => {
    if (!hasLoadedItems) void loadItems();
    if (isEditMode && !hasLoadedInventory) void loadInventory();
    if (isEditMode && !hasLoadedItemPrices) void loadItemPrices();
  }, [hasLoadedItems, hasLoadedInventory, hasLoadedItemPrices, isEditMode, loadItems, loadInventory, loadItemPrices]);

  useEffect(() => {
    if (!isEditMode || !itemId || !itemToEdit || !hasLoadedInventory || !hasLoadedItemPrices || initializedEditItemId === itemId) return;
    setForm(buildEditFormValues(itemToEdit, inventoryItemToEdit, itemPricesToEdit));
    setInitializedEditItemId(itemId);
    setHasTriedSubmit(false);
    setSuccessMessage(null);
    idWasEdited.current = true;
  }, [hasLoadedInventory, hasLoadedItemPrices, initializedEditItemId, inventoryItemToEdit, isEditMode, itemId, itemPricesToEdit, itemToEdit]);

  const isNonPurchasableKind = isNonPurchasableItemKind(form.kind);
  const validationErrors = validateItemForm(form, items, savedCatalogItemId ?? itemId ?? null);
  const visibleValidationErrors = hasTriedSubmit ? validationErrors : [];
  const categoryOptions = mergeOptions(ITEM_CATEGORY_OPTIONS_BY_KIND[form.kind], getExistingSingleValueOptions(items, 'cat', (item) => item.kind === form.kind), createOptionsFromValues([form.cat]));
  const unitOptions = mergeOptions(ITEM_UNIT_OPTIONS, getExistingSingleValueOptions(items, 'unit'), createOptionsFromValues([form.unit]));
  const storageOptions = mergeOptions(ITEM_STORAGE_OPTIONS, getExistingSingleValueOptions(items, 'storage'), createOptionsFromValues([form.storage]));
  const marketOptions = mergeOptions(ITEM_MARKET_OPTIONS, getExistingListOptions(items, 'market'), createOptionsFromValues(form.market));
  const dietOptions = mergeOptions(ITEM_DIET_OPTIONS, getExistingListOptions(items, 'diet'), createOptionsFromValues(form.diet));
  const tasteOptions = mergeOptions(ITEM_TASTE_OPTIONS, getExistingListOptions(items, 'taste'), createOptionsFromValues(form.taste));
  const isLoadingEditData = isEditMode && (isLoadingItems || isLoadingInventory || isLoadingItemPrices || initializedEditItemId !== itemId);
  const disabled = isSubmitting || isSaving || isLoadingEditData || !hasLoadedItems;

  const updateField = <TField extends keyof ItemFormValues>(field: TField, value: ItemFormValues[TField]) => {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
    setSuccessMessage(null);
  };
  const updateName = (name: string) => {
    setForm((currentForm) => ({
      ...currentForm,
      name,
      id: !isEditMode && !idWasEdited.current && !savedCatalogItemId ? suggestItemId(name, items) : currentForm.id,
    }));
    setSuccessMessage(null);
  };
  const updateUnit = (unit: string) => {
    setForm((currentForm) => ({ ...currentForm, unit, pricesByMarket: updateDefaultPriceUnits(currentForm.pricesByMarket, currentForm.unit, unit) }));
    setSuccessMessage(null);
  };
  const updateKind = (kind: ItemKind) => {
    setForm((currentForm) => ({ ...currentForm, kind, cat: '', low: isNonPurchasableItemKind(kind) ? '0' : currentForm.low }));
    setSuccessMessage(null);
  };
  const updateMarkets = (market: string[]) => {
    setForm((currentForm) => ({ ...currentForm, market, pricesByMarket: buildPricesByMarket(market, currentForm.pricesByMarket, currentForm.unit) }));
    setSuccessMessage(null);
  };
  const updateMarketPriceField = <TField extends keyof ItemPriceFormValue>(market: string, field: TField, value: ItemPriceFormValue[TField]) => {
    setForm((currentForm) => ({ ...currentForm, pricesByMarket: { ...currentForm.pricesByMarket, [market]: { ...createInitialPriceFormValue(currentForm.unit), ...currentForm.pricesByMarket[market], [field]: value } } }));
    setSuccessMessage(null);
  };
  const resetForm = () => {
    setForm(INITIAL_FORM_VALUES);
    setSavedCatalogItemId(null);
    setHasTriedSubmit(false);
    setPartialSaveMessage(null);
    setAdvancedOpen(false);
    idWasEdited.current = false;
  };

  const submitItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || disabled) return;
    setHasTriedSubmit(true);
    setSuccessMessage(null);
    if (validationErrors.length > 0) {
      setAdvancedOpen(true);
      requestAnimationFrame(() => errorSummary.current?.focus());
      return;
    }
    const addAnother = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'another';
    submitting.current = true;
    setIsSubmitting(true);
    setHasTriedSubmit(false);
    setPartialSaveMessage(null);
    try {
      // The catalog may already exist after a partial save. Retry its update,
      // rather than creating a second item or losing the remaining form values.
      const originalId = savedCatalogItemId ?? itemId;
      const savedItem = originalId
        ? await updateItem(buildUpdateItemPayload(form, originalId))
        : await addItem(buildAddItemPayload(form));
      if (!savedItem) return;
      setSavedCatalogItemId(savedItem.id);
      const failedParts: string[] = [];
      if (form.addInitialStock) {
        await updateInventoryItem({ itemId: savedItem.id, quantity: parseDecimal(form.inventoryQuantity) ?? 0, dueDate: form.inventoryDueDate.trim(), notes: form.inventoryNotes.trim(), active: true });
        if (useStore.getState().error) failedParts.push('el stock');
      }
      const pricePayloads = buildItemPricePayloads(form, savedItem.id);
      let savedPriceCount = 0;
      for (const pricePayload of pricePayloads) {
        if (await upsertItemPrice(pricePayload)) savedPriceCount += 1;
        else failedParts.push(`el precio de ${pricePayload.market}`);
      }
      if (failedParts.length > 0) {
        setPartialSaveMessage(`${savedItem.name} se guardó, pero falta guardar ${failedParts.join(' y ')}. Tus datos siguen acá: volvé a guardar para reintentar.`);
        requestAnimationFrame(() => errorSummary.current?.focus());
        return;
      }
      setSuccessMessage(formatSuccessMessage(savedItem.name, savedPriceCount, pricePayloads.length, isEditMode));
      if (!isEditMode) {
        resetForm();
        if (!addAnother) onSaved?.(savedItem.id);
        else requestAnimationFrame(() => formElement.current?.querySelector<HTMLInputElement>('[name="item-name"]')?.focus());
      } else onSaved?.(savedItem.id);
      requestAnimationFrame(() => scrollToTop());
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        {onBack ? <button className={styles.back} type="button" onClick={onBack} disabled={isSubmitting}><span aria-hidden="true">←</span> Volver a mi cocina</button> : null}
        <p className={styles.eyebrow}>{isEditMode ? 'TU COCINA, A TU MANERA' : 'UN POCO MÁS DE ORDEN'}</p>
        <h1>{isEditMode ? `Editá ${itemToEdit?.name ?? 'tu alimento'}` : 'Sumá algo a tu cocina.'}</h1>
        <p>{isEditMode ? 'Actualizá lo que tenés y dejá todo listo para la próxima receta.' : 'Un nombre, cuánto tenés y dónde lo guardás. Así de simple.'}</p>
      </header>

      {(isLoadingItems && !hasLoadedItems) || (isLoadingEditData && itemToEdit) ? <div className={styles.notice} role="status">Preparando tu cocina…</div> : null}
      {isEditMode && hasLoadedItems && !itemToEdit ? <div className={styles.warning} role="status">No encontramos ese alimento para editar.</div> : null}
      {error && !partialSaveMessage ? <div className={styles.warning} role="alert">{error.message}</div> : null}
      {successMessage ? <div className={styles.success} role="status"><span aria-hidden="true">✓</span> {successMessage}</div> : null}
      {partialSaveMessage || visibleValidationErrors.length > 0 ? (
        <div className={styles.warning} ref={errorSummary} tabIndex={-1} role="alert">
          {partialSaveMessage ? <p>{partialSaveMessage}</p> : <><strong>Nos falta un detalle:</strong><ul>{visibleValidationErrors.map((message) => <li key={message}>{message}</li>)}</ul></>}
        </div>
      ) : null}

      {!isEditMode || itemToEdit ? (
        <form className={styles.form} onSubmit={submitItem} noValidate ref={formElement}>
          <fieldset className={styles.formBody} disabled={disabled}>
            <div className={styles.fieldsColumn}>
              <section className={styles.panel} aria-labelledby={`${formId}-essential-heading`}>
                <SectionHeader id={`${formId}-essential-heading`} number="01" title="Empecemos por lo esencial" subtitle="Lo que necesitás para encontrarlo y usarlo después." />
                <TextField label="¿Qué querés agregar?" name="item-name" value={form.name} onChange={updateName} placeholder="Por ejemplo, tomates cherry" required prominent />
                <div className={styles.twoColumns}>
                  <SelectField label="Tipo" value={form.kind} onChange={(value) => updateKind(value as ItemKind)} options={ITEM_KIND_OPTIONS} />
                  <SelectField label="Categoría" value={form.cat} onChange={(value) => updateField('cat', value)} options={categoryOptions} placeholder="Elegí una categoría" required />
                </div>
                <div className={styles.twoColumns}>
                  <SelectField label="Unidad de medida" value={form.unit} onChange={updateUnit} options={unitOptions} required />
                  <SelectField label="¿Dónde lo guardás?" value={form.storage} onChange={(value) => updateField('storage', value)} options={storageOptions} placeholder="Sin ubicación" />
                </div>
              </section>

              <section className={styles.panel} aria-labelledby={`${formId}-stock-heading`}>
                <SectionHeader id={`${formId}-stock-heading`} number="02" title="Lo que tenés en casa" subtitle="La cantidad actual, para saber qué podés cocinar." />
                <CheckboxField label={isEditMode ? 'Actualizar también mi stock' : 'Ya lo tengo, sumarlo a mi stock'} checked={form.addInitialStock} onChange={(checked) => updateField('addInitialStock', checked)} />
                {form.addInitialStock ? <div className={styles.quantityRow}>
                  <TextField label={`Cantidad (${unitOptions.find((option) => option.value === form.unit)?.label ?? form.unit})`} value={form.inventoryQuantity} onChange={(value) => updateField('inventoryQuantity', value)} inputMode="decimal" placeholder="1" required />
                  <p className={styles.hint}>Podés ajustar esta cantidad cuando quieras desde tu cocina.</p>
                </div> : <p className={styles.hint}>Queda en tu catálogo para usarlo en recetas. Podés sumar stock más adelante.</p>}
              </section>

              <section className={styles.advanced}>
                <button className={styles.advancedToggle} type="button" aria-expanded={advancedOpen} aria-controls={`${formId}-additional-details`} onClick={() => setAdvancedOpen((open) => !open)}>
                  <span><strong>Un poco más de detalle</strong><span>Imagen, vencimiento, precios y preferencias. Todo opcional.</span></span><span className={styles.expandIcon} aria-hidden="true">{advancedOpen ? '−' : '+'}</span>
                </button>
                <div className={styles.advancedBody} id={`${formId}-additional-details`} hidden={!advancedOpen}>
                  <div className={styles.detailSection}>
                    <h3>Hacelo tuyo</h3>
                    <TextField label="Imagen o emoji" value={form.img} onChange={(value) => updateField('img', value)} placeholder="🍅 o una URL de imagen" />
                    <TextareaField label="Notas del alimento" value={form.notes} onChange={(value) => updateField('notes', value)} placeholder="Lo que te gustaría recordar" />
                    <MultiSelectField label="Preferencias alimentarias" values={form.diet} onChange={(values) => updateField('diet', values)} options={dietOptions} />
                    <MultiSelectField label="Sabores" values={form.taste} onChange={(values) => updateField('taste', values)} options={tasteOptions} />
                  </div>
                  {form.addInitialStock ? <div className={styles.detailSection}>
                    <h3>Conservación</h3>
                    <div className={styles.twoColumns}>
                      <TextField label="Fecha de vencimiento" value={form.inventoryDueDate} onChange={(value) => updateField('inventoryDueDate', value)} type="date" />
                      <TextField label="Notas de stock" value={form.inventoryNotes} onChange={(value) => updateField('inventoryNotes', value)} placeholder="Por ejemplo, un paquete abierto" />
                    </div>
                  </div> : null}
                  <div className={styles.detailSection}>
                    <h3>Compras y reposición</h3>
                    {!isNonPurchasableKind ? <TextField label="Avisarme cuando quede esta cantidad o menos" value={form.low} onChange={(value) => updateField('low', value)} inputMode="decimal" placeholder="0" /> : <p className={styles.hint}>Las preparaciones no generan avisos de compra.</p>}
                    <MultiSelectField label="¿Dónde lo comprás?" values={form.market} onChange={updateMarkets} options={marketOptions} />
                    {form.market.length > 0 ? <p className={styles.hint}>Si querés, registrá el precio. Podés dejarlo vacío.</p> : null}
                    {form.market.map((market) => {
                      const priceValue = form.pricesByMarket[market] ?? createInitialPriceFormValue(form.unit);
                      return <article key={market} className={styles.pricePanel}>
                        <div className={styles.priceTitle}><h4>{capitalizeFirstLetter(market)}</h4><span>ARS</span></div>
                        <div className={styles.priceColumns}>
                          <TextField label="Precio total" value={priceValue.price} onChange={(value) => updateMarketPriceField(market, 'price', value)} inputMode="decimal" placeholder="0" />
                          <TextField label="Cantidad" value={priceValue.quantity} onChange={(value) => updateMarketPriceField(market, 'quantity', value)} inputMode="decimal" placeholder="1" />
                          <SelectField label="Unidad" value={priceValue.unit} onChange={(value) => updateMarketPriceField(market, 'unit', value)} options={unitOptions} />
                        </div>
                        <TextField label="Notas del precio" value={priceValue.notes} onChange={(value) => updateMarketPriceField(market, 'notes', value)} placeholder="Por ejemplo, pack de 12" />
                      </article>;
                    })}
                  </div>
                  <div className={styles.detailSection}>
                    <h3>Preferencias de uso</h3>
                    <CheckboxField checked={form.base} label="No descontar este alimento al cocinar" onChange={(checked) => updateField('base', checked)} />
                    <p className={styles.hint}>Útil para básicos como la sal o el aceite que reponés por tu cuenta.</p>
                    <CheckboxField checked={form.active} label="Disponible en mi catálogo" onChange={(checked) => updateField('active', checked)} />
                    <TextField label="Identificador interno" value={form.id} onChange={(value) => { idWasEdited.current = true; updateField('id', value); }} placeholder="Se completa con el nombre" required />
                    <p className={styles.hint}>{isEditMode ? 'Cambiarlo actualiza las referencias en tus recetas, stock y precios.' : 'Lo generamos con el nombre. Solo hace falta editarlo si querés personalizarlo.'}</p>
                  </div>
                </div>
              </section>
            </div>
            <aside className={styles.preview} aria-label="Vista previa del alimento">
              <span className={styles.previewEyebrow}>UN NUEVO LUGAR EN TU MESA</span>
              <FoodVisual value={form.img} category={form.cat} kind={form.kind} className={styles.foodVisual} />
              <h2>{form.name.trim() || 'Tu próximo ingrediente'}</h2>
              <p>{categoryOptions.find((option) => option.value === form.cat)?.label ?? 'Un detalle que suma a tu cocina'}</p>
              <div className={styles.previewMeta}>
                <span>{form.addInitialStock ? `${form.inventoryQuantity || '0'} ${unitOptions.find((option) => option.value === form.unit)?.label ?? form.unit}` : 'Solo en el catálogo'}</span>
                <span>{storageOptions.find((option) => option.value === form.storage)?.label ?? 'Sin ubicación'}</span>
              </div>
              <p className={styles.previewNote}>Menos cosas para recordar.<br />Más ganas de cocinar.</p>
            </aside>
          </fieldset>
          <div className={styles.actions}>
            <p>{savedCatalogItemId && partialSaveMessage ? 'Conservamos lo que ya se guardó.' : 'Tu cocina, un poquito más organizada.'}</p>
            <div className={styles.actionButtons}>
              {!isEditMode ? <button className={styles.secondaryButton} type="submit" value="another" disabled={disabled}>Guardar y cargar otro</button> : null}
              <button className={styles.primaryButton} type="submit" value="finish" disabled={disabled}>{isSubmitting ? 'Guardando…' : isEditMode ? 'Guardar cambios' : 'Guardar alimento'}<span aria-hidden="true">{isSubmitting ? '' : ' →'}</span></button>
            </div>
          </div>
        </form>
      ) : null}
    </main>
  );
}

function SectionHeader({ id, number, title, subtitle }: { id: string; number: string; title: string; subtitle: string }) {
  return <div className={styles.sectionHeader}><span aria-hidden="true">{number}</span><div><h2 id={id}>{title}</h2><p>{subtitle}</p></div></div>;
}

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputMode?: 'decimal' | 'text';
  type?: 'date' | 'text';
  name?: string;
  required?: boolean;
  prominent?: boolean;
};
function TextField({ label, value, onChange, placeholder, inputMode = 'text', type = 'text', name, required = false, prominent = false }: TextFieldProps) {
  return <label className={`${styles.field} ${prominent ? styles.prominentField : ''}`}><span>{label}{required ? <span className={styles.required} aria-hidden="true"> *</span> : null}</span><input name={name} inputMode={inputMode} type={type} value={value} placeholder={placeholder} required={required} onChange={(event) => onChange(event.target.value)} /></label>;
}
function SelectField({ label, value, onChange, options, placeholder, required = false }: { label: string; value: string; onChange: (value: string) => void; options: FieldOption[]; placeholder?: string; required?: boolean }) {
  return <label className={styles.field}><span>{label}{required ? <span className={styles.required} aria-hidden="true"> *</span> : null}</span><select value={value} required={required} onChange={(event) => onChange(event.target.value)}>{placeholder ? <option value="">{placeholder}</option> : null}{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>;
}
function MultiSelectField({ label, values, onChange, options }: { label: string; values: string[]; onChange: (values: string[]) => void; options: FieldOption[] }) {
  return <fieldset className={styles.multiSelect}><legend>{label}</legend><div>{options.map((option) => <button key={option.value} aria-pressed={values.includes(option.value)} className={values.includes(option.value) ? styles.selectedPill : styles.pill} type="button" onClick={() => onChange(toggleMultiValue(values, option.value))}>{option.label}</button>)}</div></fieldset>;
}
function TextareaField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className={styles.field}><span>{label}</span><textarea value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} /></label>;
}
function CheckboxField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className={styles.checkbox}><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span>{label}</span></label>;
}

function suggestItemId(name: string, items: Item[]) {
  const base = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!base) return '';
  const existingIds = new Set(items.map((item) => item.id));
  let result = base;
  let suffix = 2;
  while (existingIds.has(result)) result = `${base}_${suffix++}`;
  return result;
}
function validateItemForm(
  form: ItemFormValues,
  items: Item[],
  originalItemId: string | null,
) {
  const errors: string[] = [];
  const id = form.id.trim();
  const low = parseDecimal(form.low || '0');
  const inventoryQuantity = parseDecimal(form.inventoryQuantity);

  if (!id) {
    errors.push('Agregá un nombre para generar el identificador.');
  } else if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(id)) {
    errors.push('El identificador debe usar letras minúsculas, números y guiones bajos, sin espacios ni tildes.');
  }

  if (items.some((item) => item.id === id && item.id !== originalItemId)) {
    errors.push(`Ya existe un elemento con el identificador ${id}.`);
  }

  if (!form.name.trim()) {
    errors.push('Agregá el nombre del alimento.');
  }

  if (!form.cat.trim()) {
    errors.push('Elegí una categoría.');
  }

  if (!form.unit.trim()) {
    errors.push('Elegí la unidad de medida.');
  }

  if (!isNonPurchasableItemKind(form.kind) && low === null) {
    errors.push('El aviso de reposición debe ser un número mayor o igual a 0.');
  }

  if (form.addInitialStock && inventoryQuantity === null) {
    errors.push('Cantidad de stock debe ser un número mayor o igual a 0.');
  }

  form.market.forEach((market) => {
    const itemPrice = form.pricesByMarket[market];

    if (!itemPrice || !hasItemPriceInput(itemPrice)) {
      return;
    }

    const price = parseDecimal(itemPrice.price);
    const quantity = parsePositiveDecimal(itemPrice.quantity || '1');

    if (price === null) {
      errors.push(`Precio de ${market} debe ser un número mayor o igual a 0.`);
    }

    if (quantity === null) {
      errors.push(`Cantidad de precio de ${market} debe ser mayor a 0.`);
    }

    if (!itemPrice.unit.trim()) {
      errors.push(`Unidad de precio de ${market} es requerida.`);
    }
  });

  return errors;
}

function buildAddItemPayload(form: ItemFormValues): AddItemPayload {
  return {
    id: form.id.trim(),
    name: form.name.trim(),
    kind: form.kind,
    cat: form.cat.trim(),
    unit: form.unit.trim(),
    img: form.img.trim(),
    market: form.market,
    storage: form.storage.trim(),
    diet: form.diet,
    taste: form.taste,
    base: form.base,
    low: isNonPurchasableItemKind(form.kind)
      ? 0
      : parseDecimal(form.low || '0') ?? 0,
    notes: form.notes.trim(),
    active: form.active,
  };
}

function buildUpdateItemPayload(
  form: ItemFormValues,
  originalId: string,
): UpdateItemPayload {
  return {
    ...buildAddItemPayload(form),
    originalId,
  };
}

function buildEditFormValues(
  item: Item,
  inventoryItem: InventoryItem | null,
  itemPrices: ItemPrice[],
): ItemFormValues {
  return {
    id: item.id,
    name: item.name,
    kind: item.kind,
    cat: item.cat,
    unit: item.unit,
    img: item.img,
    market: item.market,
    storage: item.storage,
    diet: item.diet,
    taste: item.taste,
    base: item.base,
    low: String(item.low),
    notes: item.notes,
    active: item.active,
    addInitialStock: Boolean(inventoryItem),
    inventoryQuantity: inventoryItem ? String(inventoryItem.quantity) : '1',
    inventoryDueDate: inventoryItem?.dueDate ?? '',
    inventoryNotes: inventoryItem?.notes ?? '',
    pricesByMarket: buildEditPricesByMarket(item, itemPrices),
  };
}

function buildEditPricesByMarket(item: Item, itemPrices: ItemPrice[]) {
  const itemPriceByMarket = new Map(
    itemPrices.map((itemPrice) => [
      itemPrice.market,
      {
        price:
          typeof itemPrice.price === 'number' ? String(itemPrice.price) : '',
        quantity: String(itemPrice.quantity),
        unit: itemPrice.unit || item.unit,
        notes: itemPrice.notes,
      },
    ]),
  );

  return item.market.reduce<Record<string, ItemPriceFormValue>>(
    (pricesByMarket, market) => ({
      ...pricesByMarket,
      [market]:
        itemPriceByMarket.get(market) ?? createInitialPriceFormValue(item.unit),
    }),
    {},
  );
}

function buildItemPricePayloads(
  form: ItemFormValues,
  itemId: string,
): UpsertItemPricePayload[] {
  return form.market.reduce<UpsertItemPricePayload[]>(
    (itemPricePayloads, market) => {
      const itemPrice = form.pricesByMarket[market];

      if (!itemPrice || !hasItemPriceInput(itemPrice)) {
        return itemPricePayloads;
      }

      const price = parseDecimal(itemPrice.price);
      const quantity = parsePositiveDecimal(itemPrice.quantity || '1');

      if (price === null || quantity === null) {
        return itemPricePayloads;
      }

      itemPricePayloads.push({
        itemId,
        market,
        price,
        currency: 'ARS',
        quantity,
        unit: itemPrice.unit.trim() || form.unit.trim(),
        notes: itemPrice.notes.trim(),
        active: true,
      });

      return itemPricePayloads;
    },
    [],
  );
}

function buildPricesByMarket(
  markets: string[],
  currentPricesByMarket: Record<string, ItemPriceFormValue>,
  unit: string,
) {
  return markets.reduce<Record<string, ItemPriceFormValue>>(
    (pricesByMarket, market) => ({
      ...pricesByMarket,
      [market]:
        currentPricesByMarket[market] ?? createInitialPriceFormValue(unit),
    }),
    {},
  );
}

function updateDefaultPriceUnits(
  pricesByMarket: Record<string, ItemPriceFormValue>,
  previousUnit: string,
  nextUnit: string,
) {
  return Object.fromEntries(
    Object.entries(pricesByMarket).map(([market, itemPrice]) => [
      market,
      {
        ...itemPrice,
        unit:
          !itemPrice.unit || itemPrice.unit === previousUnit
            ? nextUnit
            : itemPrice.unit,
      },
    ]),
  );
}

function createInitialPriceFormValue(unit: string): ItemPriceFormValue {
  return {
    price: '',
    quantity: '1',
    unit,
    notes: '',
  };
}

function hasItemPriceInput(itemPrice: ItemPriceFormValue) {
  return Boolean(itemPrice.price.trim() || itemPrice.notes.trim());
}

function formatSuccessMessage(
  itemName: string,
  savedPriceCount: number,
  priceCount: number,
  isEditMode: boolean,
) {
  const priceMessage =
    priceCount > 0
      ? ` ${savedPriceCount}/${priceCount} precio${
          priceCount === 1 ? '' : 's'
        } guardado${priceCount === 1 ? '' : 's'}.`
      : '';

  return `${isEditMode ? 'Cambios guardados' : 'Ya está en tu cocina'}: ${itemName}.${
    isEditMode ? '' : ' Podés cargar el siguiente.'
  }${priceMessage}`;
}

function isNonPurchasableItemKind(kind: ItemKind) {
  return NON_PURCHASABLE_ITEM_KINDS.includes(kind);
}

function getExistingSingleValueOptions(
  items: Item[],
  field: 'cat' | 'unit' | 'storage',
  filterItem?: (item: Item) => boolean,
) {
  return createOptionsFromValues(
    items.filter((item) => (filterItem ? filterItem(item) : true)).map((item) =>
      item[field],
    ),
  );
}

function getExistingListOptions(
  items: Item[],
  field: 'market' | 'diet' | 'taste',
) {
  return createOptionsFromValues(items.flatMap((item) => item[field]));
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

function parseDecimal(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  const parsed = Number(trimmedValue.replace(',', '.'));

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
}

function parsePositiveDecimal(value: string) {
  const parsed = parseDecimal(value);

  if (parsed === null || parsed <= 0) {
    return null;
  }

  return parsed;
}

function capitalizeFirstLetter(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return value;
  }

  return `${trimmedValue.charAt(0).toLocaleUpperCase('es')}${trimmedValue.slice(1)}`;
}

function scrollToTop(behavior: ScrollBehavior = 'smooth') {
  window.scrollTo({
    top: 0,
    behavior,
  });
}
