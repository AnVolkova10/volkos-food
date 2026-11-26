// Rules of the food form: validation and the payloads the backend expects. A measured food is typed in containers
// (its stock and its minimum) and saved in its measure, with the size of the container the form says; what is measured
// one at a time (units, portions, cloves) is typed in whole pieces, as it is saved (Sprint 13, 26/11).
import { CONTAINER_OPTIONS, COUNT_UNIT_OPTIONS, JAR_OPTIONS, MEASURE_UNIT_OPTIONS, NON_PURCHASABLE_ITEM_KINDS } from '../consts/index.ts';
import { isPieceMeasure, stockStatus, storedFromShown, trackOf, wholeIfHair } from '../domain/measures.ts';
import type {
  AddItemPayload,
  FieldOption,
  InventoryItem,
  Item,
  ItemKind,
  ItemPrice,
  ItemTrack,
  PriceChange,
  SaveItemPayload,
  StockChange,
  StockState,
  UpdateInventoryItemPayload,
  UpsertItemPricePayload,
} from '@/types';
import { toDateInput } from '../utils/dates.ts';
import { editableQuantity } from '../utils/quantity.ts';

export type ItemPriceFormValue = {
  price: string;
  quantity: string;
  unit: string;
  notes: string;
};

// What the form showed when it opened: an amount left as it was keeps its exact stored value. `pieces`: it was typed in
// whole pieces then.
export type LoadedAmounts = { stockText: string; stock: number; lowText: string; low: number; content: number | null; pieces: boolean };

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
  // Measured in grams or millilitres: how much one portion is (backend 26). Empty: none.
  portion: string;
  market: string[];
  storage: string;
  diet: string[];
  // In containers for something measured; in whole pieces for what is measured one at a time.
  low: string;
  notes: string;
  active: boolean;
  addInitialStock: boolean;
  // In containers for something measured; in whole pieces for what is measured one at a time.
  inventoryQuantity: string;
  inventoryState: StockState;
  inventoryDueDate: string;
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
  portion: '',
  market: [],
  storage: '',
  diet: [],
  low: '0',
  notes: '',
  active: true,
  addInitialStock: true,
  inventoryQuantity: '1',
  inventoryState: 'ok',
  inventoryDueDate: '',
  pricesByMarket: {},
  loaded: null,
};

// The unit each way of following a food starts with.
export const DEFAULT_UNIT_BY_TRACK: Record<ItemTrack, string> = { count: 'unit', measure: 'g', state: 'unit' };

const isOptionOf = (options: FieldOption[], value: string) => options.some(option => option.value === value);

// Switching how a food is followed brings a unit and a container that fit it, keeping what still does. Counted in
// units is not measured in units: a new food starts counted in units, and «Se mide» starts it in grams, as before
// Sprint 13; «unidades» is picked in «Medida». Counted in portions stays in portions.
export function trackFields(current: ItemFormValues, track: ItemTrack): Partial<ItemFormValues> {
  if (track === current.track) return {};
  if (track === 'measure') {
    return {
      track,
      unit: current.unit !== 'unit' && isOptionOf(MEASURE_UNIT_OPTIONS, current.unit) ? current.unit : DEFAULT_UNIT_BY_TRACK.measure,
      container: isOptionOf(CONTAINER_OPTIONS, current.container) ? current.container : 'package',
    };
  }
  if (track === 'state') {
    return { track, container: isOptionOf(JAR_OPTIONS, current.container) ? current.container : '' };
  }
  return { track, unit: isOptionOf(COUNT_UNIT_OPTIONS, current.unit) ? current.unit : DEFAULT_UNIT_BY_TRACK.count, container: '' };
}

// Tools are there or not: they are counted, whatever the form says.
export function effectiveTrack(form: Pick<ItemFormValues, 'kind' | 'track'>): ItemTrack {
  return form.kind === 'tool' ? 'count' : form.track;
}

export function parseContent(form: Pick<ItemFormValues, 'content'>) {
  return parsePositiveDecimal(form.content || '');
}

// A portion goes only with what is measured in grams or millilitres: the rest of what is measured counts its own pieces.
export function takesPortion(form: Pick<ItemFormValues, 'kind' | 'track' | 'unit'>) {
  return effectiveTrack(form) === 'measure' && ['g', 'ml'].includes(form.unit.trim().toLowerCase());
}

// The portion to save: none when the food does not take one, so a measure changed to units leaves none behind.
export function portionToSave(form: Pick<ItemFormValues, 'kind' | 'track' | 'unit' | 'portion'>) {
  return takesPortion(form) ? parsePositiveDecimal(form.portion || '') : null;
}

// Its amounts go in whole pieces: it is measured one at a time.
export function typedInPieces(form: Pick<ItemFormValues, 'kind' | 'track' | 'unit'>) {
  return effectiveTrack(form) === 'measure' && isPieceMeasure(form.unit);
}

// An amount typed in the form, as the sheet stores it. In pieces: as it is typed. Measured: containers times their
// size. Left as it was loaded (same text, typed the same way, and for containers the same size), the exact stored
// amount instead of the rounded one the screen showed.
export function storedAmount(text: string, form: Pick<ItemFormValues, 'kind' | 'track' | 'unit' | 'content'>, loaded?: { text: string; stored: number; content: number | null; pieces: boolean }) {
  const shown = parseDecimal(text);
  if (shown === null) return null;
  const pieces = typedInPieces(form);
  const asLoaded = loaded && loaded.pieces === pieces ? loaded : undefined;
  if (pieces) return asLoaded && parseDecimal(asLoaded.text) === shown ? asLoaded.stored : shown;
  const content = effectiveTrack(form) === 'measure' ? parseContent(form) : null;
  return storedFromShown(shown, content, asLoaded ? { shown: parseDecimal(asLoaded.text) ?? Number.NaN, stored: asLoaded.stored, content: asLoaded.content } : undefined);
}

// Switching between pieces and containers, an amount keeps what it means: 4 buns are 0,67 packages of 6, and back.
// Without a container size there is nothing to go by, and it stays as typed.
export function retypedAmount(text: string, content: number | null, toPieces: boolean) {
  const value = parseDecimal(text);
  if (value === null || !content) return text;
  return editableQuantity(toPieces ? wholeIfHair(value * content, content) : value / content);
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

  // The id is typed, in English, and never made up from the name (19/11): its drawing comes from it.
  if (!id) {
    errors.push('Poné un identificador, en inglés: por ejemplo, «carrot».');
  } else if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(id)) {
    errors.push('El identificador va en minúsculas, sin tildes ni espacios, con las palabras unidas por _: por ejemplo, «red_onion».');
  } else if (items.some((item) => item.id === id && item.id !== originalItemId)) {
    errors.push(`Ese identificador ya lo tiene otro alimento: ${id}.`);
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
    if (takesPortion(form) && form.portion.trim() && portionToSave(form) === null) errors.push('La porción tiene que ser un número mayor a 0, o quedar vacía.');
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
  const loadedLow = form.loaded ? { text: form.loaded.lowText, stored: form.loaded.low, content: form.loaded.content, pieces: form.loaded.pieces } : undefined;
  return {
    id: form.id.trim(),
    name: form.name.trim(),
    kind: form.kind,
    cat: form.cat.trim(),
    track: form.kind === 'tool' ? '' : track,
    unit: form.unit.trim() || DEFAULT_UNIT_BY_TRACK[track],
    container: track === 'count' ? '' : form.container.trim(),
    content: track === 'measure' ? parseContent(form) : null,
    portion: portionToSave(form),
    market: form.market,
    storage: form.storage.trim(),
    diet: form.diet,
    low: isNonPurchasableItemKind(form.kind) || track === 'state'
      ? (form.loaded?.low ?? 0)
      : storedAmount(form.low || '0', form, loadedLow) ?? 0,
    notes: form.notes.trim(),
    active: form.active,
  };
}

// What saving the form sends, in one request (saveItem, version 24). A new food sends all of it. An edit sends only
// what changed since the form opened (`baseline`): its columns, its stock and its prices touched here, so what
// changed meanwhile somewhere else, an amount on the table or a recipe cooked, is not written over. Null when an edit
// changed nothing.
export function buildSaveItemPayload(form: ItemFormValues, edit?: { originalId: string; baseline: ItemFormValues }): SaveItemPayload | null {
  const item = buildAddItemPayload(form);
  const stock = form.addInitialStock ? stockChangeOf(form) : null;
  const prices = priceChangesOf(form);
  if (!edit) {
    return { item, ...(stock ? { stock: withoutEmptyDate(stock) } : {}), ...(prices.length ? { prices } : {}) };
  }

  const before = buildAddItemPayload(edit.baseline);
  const itemChanges = Object.fromEntries(
    Object.entries(item).filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(before[field as keyof AddItemPayload])),
  ) as Partial<AddItemPayload>;
  const stockBefore = edit.baseline.addInitialStock ? stockChangeOf(edit.baseline) : null;
  const stockChanges = stock ? changedStock(stock, stockBefore) : null;
  const pricesBefore = priceChangesOf(edit.baseline);
  const priceChanges = prices.filter(price => !pricesBefore.some(old => JSON.stringify(old) === JSON.stringify(price)));

  const payload: SaveItemPayload = {
    originalId: edit.originalId,
    ...(Object.keys(itemChanges).length ? { item: itemChanges } : {}),
    ...(stockChanges ? { stock: stockChanges } : {}),
    ...(priceChanges.length ? { prices: priceChanges } : {}),
  };
  return payload.item || payload.stock || payload.prices ? payload : null;
}

// The stock as the form says it: a state for what goes by state, an amount for the rest, and its due date.
function stockChangeOf(form: ItemFormValues): StockChange {
  const { quantity, state } = buildInventoryPayload(form, '', '');
  return { ...(state ? { state } : { quantity }), dueDate: form.inventoryDueDate.trim() };
}

// Of the stock, what differs from what the form opened with; all of it when there was no stock to start with. A
// date left as it was is not sent, so its cell stays a date.
function changedStock(now: StockChange, before: StockChange | null): StockChange | null {
  if (!before) return withoutEmptyDate(now);
  const changes = Object.fromEntries(
    Object.entries(now).filter(([field, value]) => value !== before[field as keyof StockChange]),
  ) as StockChange;
  return Object.keys(changes).length ? changes : null;
}

const withoutEmptyDate = ({ dueDate, ...stock }: StockChange): StockChange => (dueDate ? { ...stock, dueDate } : stock);

function priceChangesOf(form: ItemFormValues): PriceChange[] {
  return buildItemPricePayloads(form, '').map(({ market, price, quantity, unit, notes }) => ({
    market, price, quantity: quantity ?? 1, unit: unit ?? '', notes: notes ?? '',
  }));
}

// The stock row to save: a state for what goes by state, an amount for the rest.
export function buildInventoryPayload(form: ItemFormValues, itemId: string, dueDate: string): UpdateInventoryItemPayload {
  const base = { itemId, dueDate, active: true };
  if (effectiveTrack(form) === 'state') return { ...base, state: form.inventoryState };
  const loaded = form.loaded ? { text: form.loaded.stockText, stored: form.loaded.stock, content: form.loaded.content, pieces: form.loaded.pieces } : undefined;
  return { ...base, quantity: storedAmount(form.inventoryQuantity, form, loaded) ?? 0 };
}

export function buildEditFormValues(
  item: Item,
  inventoryItem: InventoryItem | null,
  itemPrices: ItemPrice[],
): ItemFormValues {
  const track = trackOf(item);
  const content = track === 'measure' ? item.content : null;
  const pieces = track === 'measure' && isPieceMeasure(item.unit);
  const shown = (stored: number) => editableQuantity(pieces ? wholeIfHair(stored, content) : content ? stored / content : stored);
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
    portion: item.portion ? editableQuantity(item.portion) : '',
    market: item.market,
    storage: item.storage,
    diet: item.diet,
    low: lowText,
    notes: item.notes,
    active: item.active,
    addInitialStock: Boolean(inventoryItem),
    inventoryQuantity: stockText,
    inventoryState: stockStatus(item, inventoryItem),
    inventoryDueDate: toDateInput(inventoryItem?.dueDate ?? ''),
    pricesByMarket: buildEditPricesByMarket(item, itemPrices),
    loaded: { stockText, stock: inventoryItem?.quantity ?? 0, lowText, low: item.low, content, pieces },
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
  field: 'market' | 'diet',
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
