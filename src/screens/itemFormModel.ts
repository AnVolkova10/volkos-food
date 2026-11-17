// Rules of the food form: validation and the payloads the backend expects.
import { NON_PURCHASABLE_ITEM_KINDS } from '@/consts';
import type {
  AddItemPayload,
  FieldOption,
  InventoryItem,
  Item,
  ItemKind,
  ItemPrice,
  UpdateItemPayload,
  UpsertItemPricePayload,
} from '@/types';
import { toDateInput } from '@/utils/dates';
import { editableQuantity } from '@/utils/quantity';

export type ItemPriceFormValue = {
  price: string;
  quantity: string;
  unit: string;
  notes: string;
};

export type ItemFormValues = {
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

export const INITIAL_FORM_VALUES: ItemFormValues = {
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

export function suggestItemId(name: string, items: Item[]) {
  const base = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!base) return '';
  const existingIds = new Set(items.map((item) => item.id));
  let result = base;
  let suffix = 2;
  while (existingIds.has(result)) result = `${base}_${suffix++}`;
  return result;
}
export function validateItemForm(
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

export function buildAddItemPayload(form: ItemFormValues): AddItemPayload {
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

export function buildUpdateItemPayload(
  form: ItemFormValues,
  originalId: string,
): UpdateItemPayload {
  return {
    ...buildAddItemPayload(form),
    originalId,
  };
}

export function buildEditFormValues(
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
    inventoryQuantity: inventoryItem ? editableQuantity(inventoryItem.quantity) : '1',
    inventoryDueDate: toDateInput(inventoryItem?.dueDate ?? ''),
    inventoryNotes: inventoryItem?.notes ?? '',
    pricesByMarket: buildEditPricesByMarket(item, itemPrices),
  };
}

export function buildEditPricesByMarket(item: Item, itemPrices: ItemPrice[]) {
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

export function buildItemPricePayloads(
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

export function buildPricesByMarket(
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

export function updateDefaultPriceUnits(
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

export function createInitialPriceFormValue(unit: string): ItemPriceFormValue {
  return {
    price: '',
    quantity: '1',
    unit,
    notes: '',
  };
}

export function hasItemPriceInput(itemPrice: ItemPriceFormValue) {
  return Boolean(itemPrice.price.trim() || itemPrice.notes.trim());
}

export function formatSuccessMessage(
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

export function isNonPurchasableItemKind(kind: ItemKind) {
  return NON_PURCHASABLE_ITEM_KINDS.includes(kind);
}

export function getExistingSingleValueOptions(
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

export function getExistingListOptions(
  items: Item[],
  field: 'market' | 'diet' | 'taste',
) {
  return createOptionsFromValues(items.flatMap((item) => item[field]));
}

export function createOptionsFromValues(values: string[]) {
  return values
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => ({
      value,
      label: capitalizeFirstLetter(value),
    }));
}

export function mergeOptions(...optionGroups: FieldOption[][]) {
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

export function toggleMultiValue(values: string[], value: string) {
  if (values.includes(value)) {
    return values.filter((currentValue) => currentValue !== value);
  }

  return [...values, value];
}

export function parseDecimal(value: string) {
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

export function parsePositiveDecimal(value: string) {
  const parsed = parseDecimal(value);

  if (parsed === null || parsed <= 0) {
    return null;
  }

  return parsed;
}

export function capitalizeFirstLetter(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return value;
  }

  return `${trimmedValue.charAt(0).toLocaleUpperCase('es')}${trimmedValue.slice(1)}`;
}
