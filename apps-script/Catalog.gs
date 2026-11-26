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

  if (typeof item.portion === 'number' && !(item.portion > 0)) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      field: 'portion',
      severity: 'error',
      code: 'invalid_number',
      message: 'La porción tiene que ser mayor a 0, o quedar vacía.',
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
    market: parseList(payload.market),
    storage: parseString(payload.storage),
    diet: parseList(payload.diet),
    low: parseNumber(payload.low, 0, ITEMS_SHEET_NAME, null, 'low', errors),
    notes: parseString(payload.notes),
    active: typeof payload.active === 'boolean' ? payload.active : true,
    track: parseString(payload.track),
    container: parseString(payload.container),
    content: parseOptionalNumber(payload.content, ITEMS_SHEET_NAME, 'content', errors),
    portion: parseOptionalNumber(payload.portion, ITEMS_SHEET_NAME, 'portion', errors),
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
  appendObjectRow(context.sheet, context.headerMap, item);

  return jsonResponse(true, { item: withOldItemFields(item) }, [], { action });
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
    market: pick('market', parseList),
    storage: pick('storage', parseString),
    diet: pick('diet', parseList),
    low: hasOwn(payload, 'low') ? parseNumber(payload.low, 0, ITEMS_SHEET_NAME, null, 'low', errors) : current.low,
    notes: pick('notes', parseString),
    active: hasOwn(payload, 'active') ? parseBoolean(payload.active, true, ITEMS_SHEET_NAME, null, 'active', errors) : current.active,
    track: pick('track', parseString),
    container: pick('container', parseString),
    content: hasOwn(payload, 'content') ? parseOptionalNumber(payload.content, ITEMS_SHEET_NAME, 'content', errors) : current.content,
    portion: hasOwn(payload, 'portion') ? parseOptionalNumber(payload.portion, ITEMS_SHEET_NAME, 'portion', errors) : current.portion,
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
    item: withOldItemFields(item),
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

  return jsonResponse(true, { itemPrice: withOldPriceFields(itemPrice) }, [], { action });
}

// A food with its stock and its prices, in one request (version 24). Without originalId it creates the food; with it,
// it edits that one, and of `item` only the columns sent change. `stock` ({ quantity }, { state }, { dueDate }, or
// several) and `prices` ([{ market, price, quantity, unit, notes }]) are optional: what is not sent stays as it is.
// Everything is checked before the first write, so a refusal leaves the sheet as it was. The stock and the prices go
// first, under the id the sheet knows, and the food's row last, renaming its references if its id changes: a request
// cut in the middle can be sent again, since the stock and the prices are written over, never added twice, and the
// food is created, or renamed, only once.
function saveItem(spreadsheet, payload, action) {
  const originalId = parseString(payload.originalId);
  const creating = !originalId;
  const fields = isObject(payload.item) ? payload.item : {};
  const errors = [];
  const refuse = function (issues) {
    return jsonResponse(false, { item: null, previousItemId: originalId, inventoryItem: null, itemPrices: [] }, issues, { action });
  };

  const items = getSheetContext(spreadsheet, ITEMS_SHEET_NAME, ITEMS_HEADERS);
  const inventory = getSheetContext(spreadsheet, INVENTORY_SHEET_NAME, INVENTORY_HEADERS);
  const prices = getSheetContext(spreadsheet, ITEM_PRICES_SHEET_NAME, ITEM_PRICES_HEADERS);
  const sheetErrors = items.errors.concat(inventory.errors, prices.errors);
  if (hasBlockingErrors(sheetErrors)) return refuse(sheetErrors);

  const current = creating ? null : indexBy(readItems(spreadsheet).rows, 'id')[originalId] || null;
  const itemRows = creating ? [] : findRowNumbers(items, 'id', originalId);
  const changes = readItemChanges(fields, creating, errors);
  const item = Object.assign({}, current || {}, changes);

  if (!creating && (itemRows.length !== 1 || !current)) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: originalId,
      severity: 'error',
      code: itemRows.length > 1 ? 'duplicate_id' : 'missing_item',
      message: itemRows.length > 1 ? 'Hay más de una fila de Items para ' + originalId + '.' : 'No existe el alimento ' + originalId + '.',
    }));
  } else {
    checkItemFields(item, errors);
  }

  if (item.id && item.id !== originalId && findRowNumbers(items, 'id', item.id).length > 0) {
    errors.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      id: item.id,
      field: 'id',
      severity: 'error',
      code: 'duplicate_id',
      message: 'Ya existe un alimento con el identificador ' + item.id + '.',
    }));
  }

  // The stock and the prices are found and written under the id the sheet knows now; a new id comes at the end.
  const sheetId = creating ? item.id : originalId;
  const stock = isObject(payload.stock) ? readStockChange(payload.stock, sheetId, errors) : null;
  const priceChanges = Array.isArray(payload.prices) ? readPriceChanges(payload.prices, sheetId, item.unit, errors) : [];
  const stockRows = stock && sheetId ? findInventoryRows(inventory.sheet, inventory.headerMap, sheetId, true) : [];

  if (stockRows.length > 1) {
    errors.push(createIssue({
      tab: INVENTORY_SHEET_NAME,
      id: sheetId,
      severity: 'error',
      code: 'duplicate_id',
      message: 'Hay más de una fila activa de Inventory para ' + sheetId + '.',
    }));
  }

  const priceRows = priceChanges.map(function (price) {
    const rows = sheetId && price.market ? findItemPriceRows(prices.sheet, prices.headerMap, sheetId, price.market, true) : [];
    if (rows.length > 1) {
      errors.push(createIssue({
        tab: ITEM_PRICES_SHEET_NAME,
        id: sheetId + ':' + price.market,
        field: 'market',
        severity: 'error',
        code: 'duplicate_id',
        message: 'Hay más de una fila activa de ItemPrices para ' + sheetId + ' en ' + price.market + '.',
      }));
    }
    return rows[0] || 0;
  });

  if (hasBlockingErrors(errors)) return refuse(errors);

  const updatedAt = new Date().toISOString();
  const savedStock = stock ? writeStockChange(inventory, stockRows[0] || 0, sheetId, stock, updatedAt) : null;
  const savedPrices = priceChanges.map(function (price, index) {
    const row = Object.assign({}, price, { updatedAt: updatedAt });
    if (priceRows[index]) writeObjectToRow(prices.sheet, prices.headerMap, priceRows[index], row);
    else appendObjectRow(prices.sheet, prices.headerMap, row);
    return row;
  });

  if (creating) {
    appendObjectRow(items.sheet, items.headerMap, item);
  } else if (Object.keys(changes).length > 0) {
    writeObjectToRow(items.sheet, items.headerMap, itemRows[0], changes);
    if (item.id !== originalId) replaceItemIdReferences(spreadsheet, originalId, item.id);
  }

  // The answer carries the id the food has now, also on the stock and the prices written under the old one.
  const withId = function (row) {
    return Object.assign(row, { itemId: item.id });
  };
  return jsonResponse(true, {
    item: withOldItemFields(item),
    previousItemId: originalId,
    inventoryItem: savedStock ? withOldStockFields(withId(savedStock)) : null,
    itemPrices: savedPrices.map(function (row) { return withOldPriceFields(withId(row)); }),
  }, [], { action });
}

// The food's columns a save writes: creating, all of them with their defaults; editing, only the ones sent.
function readItemChanges(fields, creating, errors) {
  const changes = {};
  const sent = function (field) {
    return creating || hasOwn(fields, field);
  };

  ['id', 'name', 'kind', 'cat', 'unit', 'storage', 'notes', 'track', 'container'].forEach(function (field) {
    if (sent(field)) changes[field] = parseString(fields[field]);
  });
  ['market', 'diet'].forEach(function (field) {
    if (sent(field)) changes[field] = parseList(fields[field]);
  });
  if (sent('low')) changes.low = parseNumber(fields.low, 0, ITEMS_SHEET_NAME, null, 'low', errors);
  if (sent('content')) changes.content = parseOptionalNumber(fields.content, ITEMS_SHEET_NAME, 'content', errors);
  if (sent('portion')) changes.portion = parseOptionalNumber(fields.portion, ITEMS_SHEET_NAME, 'portion', errors);
  if (sent('active')) changes.active = parseBoolean(fields.active, true, ITEMS_SHEET_NAME, null, 'active', errors);

  return changes;
}

// The food as it would be saved: its required columns, its kind, its minimum and how it is followed.
function checkItemFields(item, errors) {
  requireFields(item, ['id', 'name', 'kind', 'cat', 'unit'], ITEMS_SHEET_NAME, null, errors);
  checkItemMeasure(item, errors);

  if (item.kind && ITEM_KINDS.indexOf(item.kind) === -1) {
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
      message: 'El aviso de reposición no puede ser negativo.',
    }));
  }
}

// What a save changes of the stock: an amount, a state, a due date, or several. Null when it sends none of them.
function readStockChange(fields, itemId, errors) {
  const change = {};
  const reject = function (field, code, message) {
    errors.push(createIssue({ tab: INVENTORY_SHEET_NAME, id: itemId, field: field, severity: 'error', code: code, message: message }));
  };

  if (hasOwn(fields, 'quantity') && parseString(fields.quantity) !== '') {
    change.quantity = parseNumber(fields.quantity, null, INVENTORY_SHEET_NAME, null, 'quantity', []);
    if (change.quantity === null || change.quantity < 0) reject('quantity', 'invalid_number', 'La cantidad tiene que ser un número mayor o igual a 0.');
  }

  if (hasOwn(fields, 'state')) {
    change.state = parseString(fields.state);
    if (STOCK_STATES.indexOf(change.state) === -1) reject('state', 'invalid_enum', 'state debe ser ok, low u out.');
  }

  if (hasOwn(fields, 'dueDate')) change.dueDate = parseString(fields.dueDate);

  return Object.keys(change).length > 0 ? change : null;
}

// The prices a save sends, checked and shaped as the reads give them back: one per market, in pesos.
function readPriceChanges(list, itemId, unit, errors) {
  const seen = {};

  return list.map(function (entry) {
    const raw = isObject(entry) ? entry : {};
    const market = parseString(raw.market);
    const reject = function (field, code, message) {
      errors.push(createIssue({ tab: ITEM_PRICES_SHEET_NAME, id: itemId + ':' + market, field: field, severity: 'error', code: code, message: message }));
    };
    const price = parseNumber(raw.price, null, ITEM_PRICES_SHEET_NAME, null, 'price', []);
    const quantity = parseNumber(raw.quantity, 1, ITEM_PRICES_SHEET_NAME, null, 'quantity', []);

    if (!market) reject('market', 'missing_required_field', 'Falta dónde se compra ese precio.');
    else if (seen[market.toLowerCase()]) reject('market', 'duplicate_relation', 'El precio en ' + market + ' está dos veces.');
    seen[market.toLowerCase()] = true;

    if (price === null || price < 0) reject('price', 'invalid_number', 'El precio en ' + market + ' tiene que ser un número mayor o igual a 0.');
    if (quantity === null || quantity <= 0) reject('quantity', 'invalid_number', 'La cantidad del precio en ' + market + ' tiene que ser mayor a 0.');

    return {
      itemId: itemId,
      market: market,
      price: price,
      quantity: quantity,
      unit: parseString(raw.unit) || unit,
      updatedAt: '',
      notes: parseString(raw.notes),
      active: true,
    };
  });
}

// Writes a stock change on the food's active row, or on a new one. A date is written only when it differs from the
// cell, so an untouched date cell keeps its type. A new row without an amount starts at 0.
function writeStockChange(context, rowNumber, itemId, change, updatedAt) {
  if (!rowNumber) {
    const created = {
      itemId: itemId,
      quantity: hasOwn(change, 'quantity') ? change.quantity : 0,
      dueDate: change.dueDate || '',
      updatedAt: updatedAt,
      active: true,
      state: change.state || '',
    };
    appendObjectRow(context.sheet, context.headerMap, created);
    return created;
  }

  const before = readRowObject(context.sheet, context.headerMap, rowNumber);
  const changes = { updatedAt: updatedAt };
  if (hasOwn(change, 'quantity')) changes.quantity = change.quantity;
  if (hasOwn(change, 'state')) changes.state = change.state;
  if (hasOwn(change, 'dueDate') && change.dueDate !== parseDateString(before.dueDate)) changes.dueDate = change.dueDate;

  const saved = writeObjectToRow(context.sheet, context.headerMap, rowNumber, changes);
  return {
    itemId: itemId,
    quantity: parseNumber(saved.quantity, 0, INVENTORY_SHEET_NAME, rowNumber, 'quantity', []),
    dueDate: parseDateString(saved.dueDate),
    updatedAt: updatedAt,
    active: true,
    state: parseString(saved.state),
  };
}
