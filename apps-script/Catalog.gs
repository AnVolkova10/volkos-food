// The catalogue of foods and their prices.

// How a food is followed, checked before saving: a measured food needs the size of its container, or the app
// could not show it in containers.
function checkItemMeasure(item, errors) {
  if (item.track && ITEM_TRACKS.indexOf(item.track) === -1) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      field: 'track',
      severity: 'error',
      code: 'invalid_enum',
      message: 'track debe ser count, measure o state.',
    }));
  }

  if (typeof item.content === 'number' && item.content < 0) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      field: 'content',
      severity: 'error',
      code: 'invalid_number',
      message: 'content no puede ser negativo.',
    }));
  } else if (item.track === 'measure' && !(item.content > 0)) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      field: 'content',
      severity: 'error',
      code: 'invalid_number',
      message: 'Para medirlo hace falta cuánto trae el envase: content tiene que ser mayor a 0.',
    }));
  }
}

function addItem(spreadsheet, payload, action) {
  const errors = [];
  const item = {
    id: parseString(payload.id),
    name: parseString(payload.name),
    kind: parseString(payload.kind),
    cat: parseString(payload.cat),
    unit: parseString(payload.unit),
    img: parseString(payload.img),
    market: parseList(payload.market),
    storage: parseString(payload.storage),
    diet: parseList(payload.diet),
    taste: parseList(payload.taste),
    base: typeof payload.base === 'boolean' ? payload.base : false,
    low: parseNumber(payload.low, 0, ITEMS_SHEET_NAME, null, 'low', errors),
    notes: parseString(payload.notes),
    active: typeof payload.active === 'boolean' ? payload.active : true,
    track: parseString(payload.track),
    container: parseString(payload.container),
    content: parseOptionalNumber(payload.content, ITEMS_SHEET_NAME, 'content', errors),
  };
  requireFields(item, ['id', 'name', 'kind', 'cat', 'unit'], ITEMS_SHEET_NAME, null, errors);
  checkItemMeasure(item, errors);

  if (typeof item.low === 'number' && item.low < 0) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      field: 'low',
      severity: 'error',
      code: 'invalid_number',
      message: 'low debe ser un número mayor o igual a 0.',
    }));
  }

  if (ITEM_KINDS.indexOf(item.kind) === -1) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      field: 'kind',
      severity: 'error',
      code: 'invalid_enum',
      message: 'kind debe ser ingredient, tool, supply o prep.',
    }));
  }

  const existing = indexBy(readItems(spreadsheet).rows, 'id');
  if (existing[item.id]) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      severity: 'error',
      code: 'duplicate_id',
      message: 'Ya existe un item con id ' + item.id + '.',
    }));
  }

  if (hasBlockingErrors(errors)) return jsonResponse(false, { item: null }, errors, { action });

  const context = getSheetContext(spreadsheet, ITEMS_SHEET_NAME, ITEMS_HEADERS);
  appendObjectRow(context.sheet, context.headerMap, Object.assign({}, item, {
    diet: item.diet.join(', '),
    taste: item.taste.join(', '),
  }));

  return jsonResponse(true, { item: item }, [], { action });
}

function updateItem(spreadsheet, payload, action) {
  const originalId = parseString(payload.originalId);
  const errors = [];
  const existingItems = readItems(spreadsheet).rows;
  const existingById = indexBy(existingItems, 'id');
  const current = existingById[originalId] || {};
  const pick = function (field, parse) {
    return hasOwn(payload, field) ? parse(payload[field]) : current[field];
  };
  const item = {
    id: hasOwn(payload, 'id') ? parseString(payload.id) : originalId,
    name: pick('name', parseString),
    kind: pick('kind', parseString),
    cat: pick('cat', parseString),
    unit: pick('unit', parseString),
    img: pick('img', parseString),
    market: pick('market', parseList),
    storage: pick('storage', parseString),
    diet: pick('diet', parseList),
    taste: pick('taste', parseList),
    base: hasOwn(payload, 'base') ? parseBoolean(payload.base, false, ITEMS_SHEET_NAME, null, 'base', errors) : current.base,
    low: hasOwn(payload, 'low') ? parseNumber(payload.low, 0, ITEMS_SHEET_NAME, null, 'low', errors) : current.low,
    notes: pick('notes', parseString),
    active: hasOwn(payload, 'active') ? parseBoolean(payload.active, true, ITEMS_SHEET_NAME, null, 'active', errors) : current.active,
    track: pick('track', parseString),
    container: pick('container', parseString),
    content: hasOwn(payload, 'content') ? parseOptionalNumber(payload.content, ITEMS_SHEET_NAME, 'content', errors) : current.content,
  };

  if (!originalId) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      field: 'originalId',
      severity: 'error',
      code: 'missing_required_field',
      message: 'originalId es requerido para editar un item.',
    }));
  }

  requireFields(item, ['id', 'name', 'kind', 'cat', 'unit'], ITEMS_SHEET_NAME, null, errors);
  checkItemMeasure(item, errors);

  if (ITEM_KINDS.indexOf(item.kind) === -1) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      field: 'kind',
      severity: 'error',
      code: 'invalid_enum',
      message: 'kind debe ser ingredient, tool, supply o prep.',
    }));
  }

  if (typeof item.low === 'number' && item.low < 0) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      field: 'low',
      severity: 'error',
      code: 'invalid_number',
      message: 'low debe ser un número mayor o igual a 0.',
    }));
  }

  if (!existingById[originalId]) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: originalId,
      severity: 'error',
      code: 'missing_item',
      message: 'No existe el item original: ' + originalId + '.',
    }));
  }

  if (item.id !== originalId && existingById[item.id]) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      severity: 'error',
      code: 'duplicate_id',
      message: 'Ya existe un item con id ' + item.id + '.',
    }));
  }

  if (hasBlockingErrors(errors)) {
    return jsonResponse(false, { item: null, previousItemId: originalId }, errors, { action });
  }

  const context = getSheetContext(spreadsheet, ITEMS_SHEET_NAME, ITEMS_HEADERS);
  const rows = findItemRows(context.sheet, context.headerMap, originalId);

  if (rows.length !== 1) {
    return jsonResponse(false, { item: null, previousItemId: originalId }, [createIssue({
      tab: ITEMS_SHEET_NAME,
      id: originalId,
      field: 'id',
      severity: 'error',
      code: rows.length === 0 ? 'missing_item' : 'duplicate_id',
      message: rows.length === 0
        ? 'No se encontró la fila del item original: ' + originalId + '.'
        : 'Hay más de una fila de Items para ' + originalId + '.',
    })], { action });
  }

  writeObjectToRow(context.sheet, context.headerMap, rows[0], item);

  if (item.id !== originalId) {
    replaceItemIdReferences(spreadsheet, originalId, item.id);
  }

  return jsonResponse(true, {
    item: item,
    previousItemId: originalId,
  }, [], { action });
}

function upsertItemPrice(spreadsheet, payload, action) {
  const itemId = parseString(payload.itemId);
  const market = parseString(payload.market);
  const errors = [];
  const itemsResult = readItems(spreadsheet);
  const itemById = indexBy(itemsResult.rows, 'id');
  const item = itemById[itemId];
  const price = parseNumber(payload.price, null, ITEM_PRICES_SHEET_NAME, null, 'price', errors);
  const quantity = parseNumber(payload.quantity, 1, ITEM_PRICES_SHEET_NAME, null, 'quantity', errors);

  if (!itemId || !item) {
    errors.push(createIssue({
      tab: ITEM_PRICES_SHEET_NAME,
      id: itemId,
      field: 'itemId',
      severity: 'error',
      code: 'broken_reference',
      message: 'itemId no existe en Items: ' + itemId + '.',
    }));
  }

  if (!market) {
    errors.push(createIssue({
      tab: ITEM_PRICES_SHEET_NAME,
      id: itemId,
      field: 'market',
      severity: 'error',
      code: 'missing_required_field',
      message: 'market es requerido para guardar precio.',
    }));
  }

  if (price === null || price < 0) {
    errors.push(createIssue({
      tab: ITEM_PRICES_SHEET_NAME,
      id: itemId + ':' + market,
      field: 'price',
      severity: 'error',
      code: 'invalid_number',
      message: 'price debe ser un número mayor o igual a 0.',
    }));
  }

  if (quantity === null || quantity <= 0) {
    errors.push(createIssue({
      tab: ITEM_PRICES_SHEET_NAME,
      id: itemId + ':' + market,
      field: 'quantity',
      severity: 'error',
      code: 'invalid_number',
      message: 'quantity debe ser un número mayor a 0.',
    }));
  }

  errors.push.apply(errors, itemsResult.errors);

  if (hasBlockingErrors(errors)) {
    return jsonResponse(false, { itemPrice: null }, errors, { action });
  }

  const context = getSheetContext(spreadsheet, ITEM_PRICES_SHEET_NAME, ITEM_PRICES_HEADERS);
  const activeRows = findItemPriceRows(context.sheet, context.headerMap, itemId, market, true);

  if (activeRows.length > 1) {
    return jsonResponse(false, { itemPrice: null }, [createIssue({
      tab: ITEM_PRICES_SHEET_NAME,
      id: itemId + ':' + market,
      field: 'market',
      severity: 'error',
      code: 'duplicate_id',
      message: 'Hay más de una fila activa de ItemPrices para ' + itemId + ' en ' + market + '.',
    })], { action });
  }

  const itemPrice = {
    itemId: itemId,
    market: market,
    price: price,
    currency: parseString(payload.currency) || 'ARS',
    quantity: quantity,
    unit: parseString(payload.unit) || item.unit,
    updatedAt: new Date().toISOString(),
    notes: parseString(payload.notes),
    active: typeof payload.active === 'boolean' ? payload.active : true,
  };

  if (activeRows.length === 1) {
    writeObjectToRow(context.sheet, context.headerMap, activeRows[0], itemPrice);
  } else {
    appendObjectRow(context.sheet, context.headerMap, itemPrice);
  }

  return jsonResponse(true, { itemPrice: itemPrice }, [], { action });
}
