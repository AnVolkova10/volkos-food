import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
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
  const itemToEdit = itemId
    ? items.find((item) => item.id === itemId) ?? null
    : null;
  const inventoryItemToEdit = itemId
    ? inventory.find((inventoryItem) => inventoryItem.itemId === itemId && inventoryItem.active) ?? null
    : null;
  const itemPricesToEdit = itemId
    ? itemPrices.filter((itemPrice) => itemPrice.itemId === itemId && itemPrice.active)
    : [];
  const [form, setForm] = useState<ItemFormValues>(INITIAL_FORM_VALUES);
  const [initializedEditItemId, setInitializedEditItemId] = useState<string | null>(null);
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    scrollToTop('auto');
  }, []);

  useEffect(() => {
    if (!hasLoadedItems) {
      void loadItems();
    }

    if (isEditMode && !hasLoadedInventory) {
      void loadInventory();
    }

    if (isEditMode && !hasLoadedItemPrices) {
      void loadItemPrices();
    }
  }, [
    hasLoadedItems,
    hasLoadedInventory,
    hasLoadedItemPrices,
    isEditMode,
    loadItems,
    loadInventory,
    loadItemPrices,
  ]);

  useEffect(() => {
    if (
      !isEditMode ||
      !itemId ||
      !itemToEdit ||
      !hasLoadedInventory ||
      !hasLoadedItemPrices ||
      initializedEditItemId === itemId
    ) {
      return;
    }

    setForm(
      buildEditFormValues(itemToEdit, inventoryItemToEdit, itemPricesToEdit),
    );
    setInitializedEditItemId(itemId);
    setHasTriedSubmit(false);
    setSuccessMessage(null);
  }, [
    hasLoadedInventory,
    hasLoadedItemPrices,
    initializedEditItemId,
    inventoryItemToEdit,
    isEditMode,
    itemId,
    itemPricesToEdit,
    itemToEdit,
  ]);

  const isNonPurchasableKind = isNonPurchasableItemKind(form.kind);
  const validationErrors = validateItemForm(form, items, itemId ?? null);
  const visibleValidationErrors =
    !isSaving && hasTriedSubmit ? validationErrors : [];
  const categoryOptions = mergeOptions(
    ITEM_CATEGORY_OPTIONS_BY_KIND[form.kind],
    getExistingSingleValueOptions(
      items,
      'cat',
      (item) => item.kind === form.kind,
    ),
    createOptionsFromValues([form.cat]),
  );
  const unitOptions = mergeOptions(
    ITEM_UNIT_OPTIONS,
    getExistingSingleValueOptions(items, 'unit'),
    createOptionsFromValues([form.unit]),
  );
  const storageOptions = mergeOptions(
    ITEM_STORAGE_OPTIONS,
    getExistingSingleValueOptions(items, 'storage'),
    createOptionsFromValues([form.storage]),
  );
  const marketOptions = mergeOptions(
    ITEM_MARKET_OPTIONS,
    getExistingListOptions(items, 'market'),
    createOptionsFromValues(form.market),
  );
  const dietOptions = mergeOptions(
    ITEM_DIET_OPTIONS,
    getExistingListOptions(items, 'diet'),
    createOptionsFromValues(form.diet),
  );
  const tasteOptions = mergeOptions(
    ITEM_TASTE_OPTIONS,
    getExistingListOptions(items, 'taste'),
    createOptionsFromValues(form.taste),
  );

  const updateField = <TField extends keyof ItemFormValues>(
    field: TField,
    value: ItemFormValues[TField],
  ) => {
    setForm((currentForm) => ({
      ...currentForm,
      [field]: value,
    }));
    setSuccessMessage(null);
  };

  const updateUnit = (unit: string) => {
    setForm((currentForm) => ({
      ...currentForm,
      unit,
      pricesByMarket: updateDefaultPriceUnits(
        currentForm.pricesByMarket,
        currentForm.unit,
        unit,
      ),
    }));
    setSuccessMessage(null);
  };

  const updateKind = (kind: ItemKind) => {
    setForm((currentForm) => ({
      ...currentForm,
      kind,
      cat: '',
      low: isNonPurchasableItemKind(kind) ? '0' : currentForm.low,
    }));
    setSuccessMessage(null);
  };

  const updateMarkets = (markets: string[]) => {
    setForm((currentForm) => ({
      ...currentForm,
      market: markets,
      pricesByMarket: buildPricesByMarket(
        markets,
        currentForm.pricesByMarket,
        currentForm.unit,
      ),
    }));
    setSuccessMessage(null);
  };

  const updateMarketPriceField = <TField extends keyof ItemPriceFormValue>(
    market: string,
    field: TField,
    value: ItemPriceFormValue[TField],
  ) => {
    setForm((currentForm) => ({
      ...currentForm,
      pricesByMarket: {
        ...currentForm.pricesByMarket,
        [market]: {
          ...createInitialPriceFormValue(currentForm.unit),
          ...currentForm.pricesByMarket[market],
          [field]: value,
        },
      },
    }));
    setSuccessMessage(null);
  };

  const resetForm = (keepSuccessMessage = false) => {
    setForm(INITIAL_FORM_VALUES);
    setHasTriedSubmit(false);

    if (!keepSuccessMessage) {
      setSuccessMessage(null);
    }
  };

  const submitItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHasTriedSubmit(true);
    setSuccessMessage(null);

    if (validationErrors.length > 0) {
      return;
    }

    setHasTriedSubmit(false);

    const payload = buildAddItemPayload(form);
    const savedItem = isEditMode && itemId
      ? await updateItem(buildUpdateItemPayload(form, itemId))
      : await addItem(payload);

    if (!savedItem) {
      return;
    }

    if (form.addInitialStock) {
      await updateInventoryItem({
        itemId: savedItem.id,
        quantity: parseDecimal(form.inventoryQuantity) ?? 0,
        dueDate: form.inventoryDueDate.trim(),
        notes: form.inventoryNotes.trim(),
        active: true,
      });
    }

    const itemPricePayloads = buildItemPricePayloads(form, savedItem.id);
    let savedPriceCount = 0;

    for (const itemPricePayload of itemPricePayloads) {
      const savedItemPrice = await upsertItemPrice(itemPricePayload);

      if (savedItemPrice) {
        savedPriceCount += 1;
      }
    }

    if (isEditMode) {
      setInitializedEditItemId(savedItem.id);
      onSaved?.(savedItem.id);
    } else {
      resetForm(true);
    }

    setSuccessMessage(
      formatSuccessMessage(
        savedItem.name,
        savedPriceCount,
        itemPricePayloads.length,
        isEditMode,
      ),
    );
    requestAnimationFrame(() => scrollToTop());
  };

  const isLoadingEditData =
    isEditMode && (isLoadingItems || isLoadingInventory || isLoadingItemPrices);
  const shouldRenderForm = !isEditMode || Boolean(itemToEdit);

  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-5 text-slate-950 sm:px-6">
      <section className="mx-auto grid w-full max-w-3xl gap-5">
        <header className="grid gap-1">
          <p className="m-0 text-sm font-bold uppercase text-emerald-700">
            Volko&apos;s Food
          </p>
          <h1 className="m-0 text-3xl leading-none font-bold">
            {isEditMode ? 'Editar item' : 'Agregar item'}
          </h1>
          <p className="m-0 text-sm text-slate-600">
            {isEditMode
              ? 'Editar catálogo, stock y precios del item.'
              : 'Alta rápida para catálogo e inventario.'}
          </p>
          {onBack ? (
            <button
              className="mt-2 w-fit cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
              type="button"
              onClick={onBack}
            >
              Volver a inventario
            </button>
          ) : null}
        </header>

        {isLoadingItems && !hasLoadedItems ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Cargando items existentes...
          </div>
        ) : null}

        {isLoadingEditData ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Cargando datos del item...
          </div>
        ) : null}

        {isEditMode && hasLoadedItems && !itemToEdit ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            No encontré ese item para editar.
          </div>
        ) : null}

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="m-0 font-semibold">{error.message}</p>
          </div>
        ) : null}

        {successMessage ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <p className="m-0 font-semibold">{successMessage}</p>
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

        {shouldRenderForm ? (
        <form className="grid gap-4" onSubmit={submitItem}>
          <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
            <SectionHeader
              title="Datos del item"
              subtitle={
                isEditMode
                  ? 'Si cambiás el ID, se actualizan las referencias técnicas.'
                  : 'Primero el ID interno en inglés; después el nombre visible.'
              }
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="ID"
                value={form.id}
                onChange={(value) => updateField('id', value)}
                placeholder="cream_cheese"
                required
              />
              <TextField
                label="Nombre"
                value={form.name}
                onChange={(value) => updateField('name', value)}
                placeholder="Queso crema"
                required
              />
              <SelectField
                label="Kind"
                value={form.kind}
                onChange={(value) => updateKind(value as ItemKind)}
                options={ITEM_KIND_OPTIONS}
                required
              />
              <SelectField
                label="Categoría"
                value={form.cat}
                onChange={(value) => updateField('cat', value)}
                options={categoryOptions}
                placeholder="Elegí una categoría"
                required
              />
              <SelectField
                label="Unidad"
                value={form.unit}
                onChange={updateUnit}
                options={unitOptions}
                required
              />
              <TextField
                label="Img"
                value={form.img}
                onChange={(value) => updateField('img', value)}
                placeholder="🧅🟣"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <CheckboxField
                checked={form.base}
                label="No descontar al cocinar"
                onChange={(checked) => updateField('base', checked)}
              />
              <CheckboxField
                checked={form.active}
                label="Activo"
                onChange={(checked) => updateField('active', checked)}
              />
            </div>
          </section>

          <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
            <SectionHeader
              title="Organización"
              subtitle="Datos para buscar, guardar y reponer."
            />

            <div className="grid gap-3">
              <MultiSelectField
                label="Market"
                values={form.market}
                onChange={updateMarkets}
                options={marketOptions}
              />
              <SelectField
                label="Storage"
                value={form.storage}
                onChange={(value) => updateField('storage', value)}
                options={storageOptions}
                placeholder="Sin storage"
              />
            </div>

            {form.market.length > 0 ? (
              <div className="grid gap-3">
                <SectionHeader
                  title="Precios por market"
                  subtitle="Opcional. Si dejás el precio vacío, no se guarda en ItemPrices."
                />

                <div className="grid gap-3">
                  {form.market.map((market) => {
                    const priceValue =
                      form.pricesByMarket[market] ??
                      createInitialPriceFormValue(form.unit);

                    return (
                      <article
                        className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3"
                        key={market}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="m-0 text-sm font-semibold text-slate-900">
                            {capitalizeFirstLetter(market)}
                          </h3>
                          <p className="m-0 text-xs font-semibold text-slate-500">
                            ARS
                          </p>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <TextField
                            label="Precio total"
                            value={priceValue.price}
                            onChange={(value) =>
                              updateMarketPriceField(market, 'price', value)
                            }
                            inputMode="decimal"
                            placeholder="10000"
                          />
                          <TextField
                            label="Cantidad"
                            value={priceValue.quantity}
                            onChange={(value) =>
                              updateMarketPriceField(market, 'quantity', value)
                            }
                            inputMode="decimal"
                            placeholder="1"
                          />
                          <SelectField
                            label="Unidad precio"
                            value={priceValue.unit}
                            onChange={(value) =>
                              updateMarketPriceField(market, 'unit', value)
                            }
                            options={unitOptions}
                          />
                        </div>

                        <TextField
                          label="Notas precio"
                          value={priceValue.notes}
                          onChange={(value) =>
                            updateMarketPriceField(market, 'notes', value)
                          }
                          placeholder="Ej: pack 12 unidades"
                        />
                      </article>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {isNonPurchasableKind ? (
              <div className="rounded-md bg-slate-50 p-3 text-sm text-slate-600">
                Las preparaciones pueden tener stock, pero no entran en compras
                por low stock. Se guardan con low 0.
              </div>
            ) : (
              <TextField
                label="Low"
                value={form.low}
                onChange={(value) => updateField('low', value)}
                inputMode="decimal"
                placeholder="0"
              />
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <MultiSelectField
                label="Diet"
                values={form.diet}
                onChange={(values) => updateField('diet', values)}
                options={dietOptions}
              />
              <MultiSelectField
                label="Taste"
                values={form.taste}
                onChange={(values) => updateField('taste', values)}
                options={tasteOptions}
              />
            </div>

            <TextareaField
              label="Notes"
              value={form.notes}
              onChange={(value) => updateField('notes', value)}
              placeholder="Notas generales del item"
            />
          </section>

          <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
            <SectionHeader
              title={isEditMode ? 'Stock' : 'Stock inicial'}
              subtitle={
                isEditMode
                  ? 'Cantidad actual del item en casa.'
                  : 'Para items que ya tenés en casa.'
              }
            />

            <CheckboxField
              checked={form.addInitialStock}
              label={
                isEditMode
                  ? 'Agregar o actualizar inventario'
                  : 'Agregar también al inventario'
              }
              onChange={(checked) => updateField('addInitialStock', checked)}
            />

            {form.addInitialStock ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label="Cantidad"
                  value={form.inventoryQuantity}
                  onChange={(value) => updateField('inventoryQuantity', value)}
                  inputMode="decimal"
                  placeholder="1"
                  required
                />
                <TextField
                  label="Vencimiento opcional"
                  value={form.inventoryDueDate}
                  onChange={(value) => updateField('inventoryDueDate', value)}
                  type="date"
                />
                <TextField
                  label="Notas de stock"
                  value={form.inventoryNotes}
                  onChange={(value) => updateField('inventoryNotes', value)}
                  placeholder="Opcional"
                />
              </div>
            ) : null}
          </section>

          <div className="flex flex-wrap gap-2">
            <button
              className="cursor-pointer rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              type="submit"
              disabled={isSaving}
            >
              {isSaving
                ? 'Guardando'
                : isEditMode
                  ? 'Guardar cambios'
                  : 'Guardar item'}
            </button>
            {!isEditMode ? (
              <button
                className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                type="button"
                onClick={() => resetForm()}
                disabled={isSaving}
              >
                Limpiar
              </button>
            ) : null}
          </div>
        </form>
        ) : null}
      </section>
    </main>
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
  type?: 'date' | 'text';
  required?: boolean;
};

function TextField({
  label,
  value,
  onChange,
  placeholder,
  inputMode = 'text',
  type = 'text',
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
        type={type}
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
};

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  required = false,
}: SelectFieldProps) {
  return (
    <label className="grid gap-1">
      <span className="text-xs font-semibold uppercase text-slate-500">
        {label}
        {required ? ' *' : ''}
      </span>
      <select
        className="min-h-10 cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
        value={value}
        onChange={(event) => onChange(event.target.value)}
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
              onClick={() =>
                onChange(toggleMultiValue(values, option.value))
              }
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
    errors.push('ID es requerido.');
  } else if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(id)) {
    errors.push('ID debe estar en snake_case, sin espacios ni tildes.');
  }

  if (items.some((item) => item.id === id && item.id !== originalItemId)) {
    errors.push(`Ya existe un item con id ${id}.`);
  }

  if (!form.name.trim()) {
    errors.push('Nombre es requerido.');
  }

  if (!form.cat.trim()) {
    errors.push('Categoría es requerida.');
  }

  if (!form.unit.trim()) {
    errors.push('Unidad es requerida.');
  }

  if (!isNonPurchasableItemKind(form.kind) && low === null) {
    errors.push('Low debe ser un número mayor o igual a 0.');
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

  return `${isEditMode ? 'Item actualizado' : 'Item guardado'}: ${itemName}.${
    isEditMode ? '' : ' Podés cargar otro.'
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
