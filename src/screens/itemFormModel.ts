// Rules of the food form: validation and the payloads the backend expects. A measured food is typed in containers
// (its stock and its minimum) and saved in its measure, with the size of the container the form says.
import { NON_PURCHASABLE_ITEM_KINDS } from '@/consts';
import { stockStatus, storedFromShown, trackOf } from '@/domain/measures';
import type {
  AddItemPayload,
  FieldOption,
  InventoryItem,
  Item,
  ItemKind,
  ItemPrice,
  ItemTrack,
  StockState,
  UpdateInventoryItemPayload,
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

// What the form showed when it opened: an amount left as it was keeps its exact stored value.
export type LoadedAmounts = { stockText: string; stock: number; lowText: string; low: number; content: number | null };

export type ItemFormValues = {
  id: string;
  name: string;
  kind: ItemKind;
  cat: string;
  track: ItemTrack;
  // Counted: what it is counted in. Measured: its measure (g, ml, portion, clove). By state: kept as it was.
  unit: string;
  // Measured: what it comes in. By state: the jar it lives in, or none.
  container: string;
  // Measured: how much of its measure one container holds.
  content: string;
  img: string;
  market: string[];
  storage: string;
  diet: string[];
  taste: string[];
  // In containers for something measured.
  low: string;
  notes: string;
  active: boolean;
  addInitialStock: boolean;
  // In containers for something measured.
  inventoryQuantity: string;
  inventoryState: StockState;
  inventoryDueDate: string;
  inventoryNotes: string;
  pricesByMarket: Record<string, ItemPriceFormValue>;
  loaded: LoadedAmounts | null;
};

export const INITIAL_FORM_VALUES: ItemFormValues = {
  id: '',
  name: '',
  kind: 'ingredient',
  cat: '',
  track: 'count',
  unit: 'unit',
  container: '',
  content: '',
  img: '',
  market: [],
  storage: '',
  diet: [],
  taste: [],
  low: '0',
  notes: '',
  active: true,
  addInitialStock: true,
  inventoryQuantity: '1',
  inventoryState: 'ok',
  inventoryDueDate: '',
  inventoryNotes: '',
  pricesByMarket: {},
  loaded: null,
};

// The unit each way of following a food starts with.
export const DEFAULT_UNIT_BY_TRACK: Record<ItemTrack, string> = { count: 'unit', measure: 'g', state: 'unit' };

export function suggestItemId(name: string, items: Item[]) {
  const base = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!base) return '';
  const existingIds = new Set(items.map((item) => item.id));
  let result = base;
  let suffix = 2;
  while (existingIds.has(result)) result = `${base}_${suffix++}`;
  return result;
}

// Tools are there or not: they are counted, whatever the form says.
export function effectiveTrack(form: Pick<ItemFormValues, 'kind' | 'track'>): ItemTrack {
  return form.kind === 'tool' ? 'count' : form.track;
}

export function parseContent(form: Pick<ItemFormValues, 'content'>) {
  return parsePositiveDecimal(form.content || '');
}

// An amount typed in the form, as the sheet stores it. Measured: containers times their size; left as it was loaded
// (same text, same container size), the exact stored amount instead of the rounded one the screen showed.
export function storedAmount(text: string, form: Pick<ItemFormValues, 'kind' | 'track' | 'content'>, loaded?: { text: string; stored: number; content: number | null }) {
  const shown = parseDecimal(text);
  if (shown === null) return null;
  const content = effectiveTrack(form) === 'measure' ? parseContent(form) : null;
  return storedFromShown(shown, content, loaded ? { shown: parseDecimal(loaded.text) ?? Number.NaN, stored: loaded.stored, content: loaded.content } : undefined);
}

export function validateItemForm(
  form: ItemFormValues,
  items: Item[],
  originalItemId: string | null,
) {
  const errors: string[] = [];
  const id = form.id.trim();
  const track = effectiveTrack(form);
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

  if (track !== 'state' && !form.unit.trim()) {
    errors.push(track === 'measure' ? 'Elegí en qué se mide.' : 'Elegí en qué se cuenta.');
  }

  if (track === 'measure') {
    if (!form.container.trim()) errors.push('Elegí en qué viene.');
    if (parseContent(form) === null) errors.push('Cuánto trae el envase tiene que ser un número mayor a 0.');
  }

  if (track !== 'state' && !isNonPurchasableItemKind(form.kind) && low === null) {
    errors.push('El aviso de reposición debe ser un número mayor o igual a 0.');
  }

  if (track !== 'state' && form.addInitialStock && inventoryQuantity === null) {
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
  const track = effectiveTrack(form);
  const loadedLow = form.loaded ? { text: form.loaded.lowText, stored: form.loaded.low, content: form.loaded.content } : undefined;
  return {
    id: form.id.trim(),
    name: form.name.trim(),
    kind: form.kind,
    cat: form.cat.trim(),
    track: form.kind === 'tool' ? '' : track,
    unit: form.unit.trim() || DEFAULT_UNIT_BY_TRACK[track],
    container: track === 'count' ? '' : form.container.trim(),
    content: track === 'measure' ? parseContent(form) : null,
    img: form.img.trim(),
    market: form.market,
    storage: form.storage.trim(),
    diet: form.diet,
    taste: form.taste,
    low: isNonPurchasableItemKind(form.kind) || track === 'state'
      ? (form.loaded?.low ?? 0)
      : storedAmount(form.low || '0', form, loadedLow) ?? 0,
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

// The stock row to save: a state for what goes by state, an amount for the rest.
export function buildInventoryPayload(form: ItemFormValues, itemId: string, dueDate: string): UpdateInventoryItemPayload {
  const base = { itemId, dueDate, notes: form.inventoryNotes.trim(), active: true };
  if (effectiveTrack(form) === 'state') return { ...base, state: form.inventoryState };
  const loaded = form.loaded ? { text: form.loaded.stockText, stored: form.loaded.stock, content: form.loaded.content } : undefined;
  return { ...base, quantity: storedAmount(form.inventoryQuantity, form, loaded) ?? 0 };
}

export function buildEditFormValues(
  item: Item,
  inventoryItem: InventoryItem | null,
  itemPrices: ItemPrice[],
): ItemFormValues {
  const track = trackOf(item);
  const content = track === 'measure' ? item.content : null;
  const shown = (stored: number) => editableQuantity(content ? stored / content : stored);
  const stockText = inventoryItem ? shown(inventoryItem.quantity) : '1';
  const lowText = shown(item.low);
  return {
    id: item.id,
    name: item.name,
    kind: item.kind,
    cat: item.cat,
    track,
    unit: item.unit,
    container: item.container,
    content: content ? editableQuantity(content) : '',
    img: item.img,
    market: item.market,
    storage: item.storage,
    diet: item.diet,
    taste: item.taste,
    low: lowText,
    notes: item.notes,
    active: item.active,
    addInitialStock: Boolean(inventoryItem),
    inventoryQuantity: stockText,
    inventoryState: stockStatus(item, inventoryItem),
    inventoryDueDate: toDateInput(inventoryItem?.dueDate ?? ''),
    inventoryNotes: inventoryItem?.notes ?? '',
    pricesByMarket: buildEditPricesByMarket(item, itemPrices),
    loaded: { stockText, stock: inventoryItem?.quantity ?? 0, lowText, low: item.low, content },
  };
}

// A price is per container for something measured: «$1.200 por 1 paquete».
export function priceUnitOf(item: Pick<Item, 'unit' | 'container' | 'track'>) {
  return item.track === 'measure' && item.container ? item.container : item.unit;
}

export function buildEditPricesByMarket(item: Item, itemPrices: ItemPrice[]) {
  const itemPriceByMarket = new Map(
    itemPrices.map((itemPrice) => [
      itemPrice.market,
      {
        price:
          typeof itemPrice.price === 'number' ? String(itemPrice.price) : '',
        quantity: String(itemPrice.quantity),
        unit: itemPrice.unit || priceUnitOf(item),
        notes: itemPrice.notes,
      },
    ]),
  );

  return item.market.reduce<Record<string, ItemPriceFormValue>>(
    (pricesByMarket, market) => ({
      ...pricesByMarket,
      [market]:
        itemPriceByMarket.get(market) ?? createInitialPriceFormValue(priceUnitOf(item)),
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
        unit: itemPrice.unit.trim() || priceUnitOf(form),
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
