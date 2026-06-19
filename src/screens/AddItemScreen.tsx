import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ITEM_KIND_OPTIONS } from '@/consts';
import { useStore } from '@/store/useStore';
import type { AddItemPayload, Item, ItemKind } from '@/types';

type ItemFormValues = {
  id: string;
  name: string;
  kind: ItemKind;
  cat: string;
  unit: string;
  img: string;
  market: string;
  storage: string;
  diet: string;
  taste: string;
  base: boolean;
  low: string;
  notes: string;
  active: boolean;
  addInitialStock: boolean;
  inventoryQuantity: string;
  inventoryNotes: string;
};

const INITIAL_FORM_VALUES: ItemFormValues = {
  id: '',
  name: '',
  kind: 'ingredient',
  cat: '',
  unit: 'unit',
  img: '',
  market: '',
  storage: '',
  diet: '',
  taste: '',
  base: false,
  low: '0',
  notes: '',
  active: true,
  addInitialStock: true,
  inventoryQuantity: '1',
  inventoryNotes: '',
};

export function AddItemScreen() {
  const items = useStore((state) => state.items);
  const hasLoadedItems = useStore((state) => state.hasLoadedItems);
  const isLoadingItems = useStore((state) => state.isLoadingItems);
  const isSaving = useStore((state) => state.isSaving);
  const error = useStore((state) => state.error);
  const loadItems = useStore((state) => state.loadItems);
  const addItem = useStore((state) => state.addItem);
  const updateInventoryItem = useStore((state) => state.updateInventoryItem);

  const [form, setForm] = useState<ItemFormValues>(INITIAL_FORM_VALUES);
  const [isIdEdited, setIsIdEdited] = useState(false);
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!hasLoadedItems) {
      void loadItems();
    }
  }, [hasLoadedItems, loadItems]);

  const validationErrors = validateItemForm(form, items);
  const visibleValidationErrors = hasTriedSubmit ? validationErrors : [];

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

  const updateName = (name: string) => {
    setForm((currentForm) => ({
      ...currentForm,
      name,
      id: isIdEdited ? currentForm.id : createItemId(name),
    }));
    setSuccessMessage(null);
  };

  const updateId = (id: string) => {
    setIsIdEdited(true);
    updateField('id', id);
  };

  const resetForm = (keepSuccessMessage = false) => {
    setForm(INITIAL_FORM_VALUES);
    setIsIdEdited(false);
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

    const payload = buildAddItemPayload(form);
    const createdItem = await addItem(payload);

    if (!createdItem) {
      return;
    }

    if (form.addInitialStock) {
      await updateInventoryItem({
        itemId: createdItem.id,
        quantity: parseDecimal(form.inventoryQuantity) ?? 0,
        unit: createdItem.unit,
        storage: createdItem.storage,
        notes: form.inventoryNotes.trim(),
        active: true,
      });
    }

    setSuccessMessage(`Item guardado: ${createdItem.name}. Podés cargar otro.`);
    resetForm(true);
  };

  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-5 text-slate-950 sm:px-6">
      <section className="mx-auto grid w-full max-w-3xl gap-5">
        <header className="grid gap-1">
          <p className="m-0 text-sm font-bold uppercase text-emerald-700">
            Volko&apos;s Food
          </p>
          <h1 className="m-0 text-3xl leading-none font-bold">Agregar item</h1>
          <p className="m-0 text-sm text-slate-600">
            Alta rápida para catálogo e inventario.
          </p>
        </header>

        {isLoadingItems && !hasLoadedItems ? (
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            Cargando items existentes...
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

        <form className="grid gap-4" onSubmit={submitItem}>
          <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
            <SectionHeader
              title="Datos del item"
              subtitle="Lo mínimo para que exista en Items."
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Nombre"
                value={form.name}
                onChange={updateName}
                placeholder="Manteca"
                required
              />
              <TextField
                label="ID"
                value={form.id}
                onChange={updateId}
                placeholder="manteca"
                required
              />
              <label className="grid gap-1">
                <span className="text-xs font-semibold uppercase text-slate-500">
                  Kind *
                </span>
                <select
                  className="min-h-10 cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
                  value={form.kind}
                  onChange={(event) =>
                    updateField('kind', event.target.value as ItemKind)
                  }
                >
                  {ITEM_KIND_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <TextField
                label="Categoría"
                value={form.cat}
                onChange={(value) => updateField('cat', value)}
                placeholder="dressing"
                required
              />
              <TextField
                label="Unidad"
                value={form.unit}
                onChange={(value) => updateField('unit', value)}
                placeholder="unit"
                required
              />
              <TextField
                label="Img"
                value={form.img}
                onChange={(value) => updateField('img', value)}
                placeholder="🧈"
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

            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Market"
                value={form.market}
                onChange={(value) => updateField('market', value)}
                placeholder="coto, mayorista"
              />
              <TextField
                label="Storage"
                value={form.storage}
                onChange={(value) => updateField('storage', value)}
                placeholder="fridge"
              />
              <TextField
                label="Low"
                value={form.low}
                onChange={(value) => updateField('low', value)}
                inputMode="decimal"
                placeholder="0"
              />
              <TextField
                label="Diet"
                value={form.diet}
                onChange={(value) => updateField('diet', value)}
                placeholder="vegetarian"
              />
              <TextField
                label="Taste"
                value={form.taste}
                onChange={(value) => updateField('taste', value)}
                placeholder="salty"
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
              title="Stock inicial"
              subtitle="Para items que ya tenés en casa."
            />

            <CheckboxField
              checked={form.addInitialStock}
              label="Agregar también al inventario"
              onChange={(checked) => updateField('addInitialStock', checked)}
            />

            {form.addInitialStock ? (
              <div className="grid gap-3">
                <div className="rounded-md bg-slate-50 p-3 text-sm text-slate-600">
                  Se va a guardar con unidad{' '}
                  <span className="font-semibold text-slate-800">
                    {form.unit.trim() || 'unit'}
                  </span>
                  {form.storage.trim() ? (
                    <>
                      {' '}
                      y storage{' '}
                      <span className="font-semibold text-slate-800">
                        {form.storage.trim()}
                      </span>
                    </>
                  ) : null}
                  .
                </div>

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
                    label="Notas de stock"
                    value={form.inventoryNotes}
                    onChange={(value) => updateField('inventoryNotes', value)}
                    placeholder="Opcional"
                  />
                </div>
              </div>
            ) : null}
          </section>

          <div className="flex flex-wrap gap-2">
            <button
              className="cursor-pointer rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              type="submit"
              disabled={isSaving}
            >
              {isSaving ? 'Guardando' : 'Guardar item'}
            </button>
            <button
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              onClick={() => resetForm()}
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

function validateItemForm(form: ItemFormValues, items: Item[]) {
  const errors: string[] = [];
  const id = form.id.trim();
  const low = parseDecimal(form.low || '0');
  const inventoryQuantity = parseDecimal(form.inventoryQuantity);

  if (!form.name.trim()) {
    errors.push('Nombre es requerido.');
  }

  if (!id) {
    errors.push('ID es requerido.');
  } else if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(id)) {
    errors.push('ID debe estar en snake_case, sin espacios ni tildes.');
  }

  if (items.some((item) => item.id === id)) {
    errors.push(`Ya existe un item con id ${id}.`);
  }

  if (!form.cat.trim()) {
    errors.push('Categoría es requerida.');
  }

  if (!form.unit.trim()) {
    errors.push('Unidad es requerida.');
  }

  if (low === null) {
    errors.push('Low debe ser un número mayor o igual a 0.');
  }

  if (form.addInitialStock && inventoryQuantity === null) {
    errors.push('Cantidad de stock debe ser un número mayor o igual a 0.');
  }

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
    market: parseList(form.market),
    storage: form.storage.trim(),
    diet: parseList(form.diet),
    taste: parseList(form.taste),
    base: form.base,
    low: parseDecimal(form.low || '0') ?? 0,
    notes: form.notes.trim(),
    active: form.active,
  };
}

function parseList(value: string) {
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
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

function createItemId(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}
