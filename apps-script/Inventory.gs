// Stock changes: setting an amount or a state, and taking what a cooked recipe used.

// Payload: { itemId, quantity?, state?, dueDate?, active? }. Notes sent by a tab opened before version 20 are ignored. A quantity, a state or both: a food followed
// by state sends only its state, and its amount stays as it was (0 on a new row).
function updateInventoryItem(spreadsheet, payload, action) {
  const model = readModel(spreadsheet);
  const itemById = indexBy(model.items, 'id');
  const itemId = parseString(payload.itemId);
  const errors = blockingErrorsFor(model.errors, [itemId]);

  if (!itemId || !itemById[itemId]) {
    errors.push(createIssue({
      tab: INVENTORY_SHEET_NAME,
      field: 'itemId',
      severity: 'error',
      code: 'broken_reference',
      message: 'itemId no existe en Items: ' + itemId + '.',
    }));
  }

  const hasState = hasOwn(payload, 'state');
  const state = parseString(payload.state);
  const hasQuantity = !hasState || (hasOwn(payload, 'quantity') && parseString(payload.quantity) !== '');
  const quantity = hasQuantity ? parseNumber(payload.quantity, null, INVENTORY_SHEET_NAME, null, 'quantity', errors) : null;

  if (hasState && STOCK_STATES.indexOf(state) === -1) {
    errors.push(createIssue({
      tab: INVENTORY_SHEET_NAME,
      id: itemId,
      field: 'state',
      severity: 'error',
      code: 'invalid_enum',
      message: 'state debe ser ok, low u out.',
    }));
  }

  if (hasQuantity && (quantity === null || quantity < 0)) {
    errors.push(createIssue({
      tab: INVENTORY_SHEET_NAME,
      id: itemId,
      field: 'quantity',
      severity: 'error',
      code: 'invalid_number',
      message: 'quantity debe ser un número mayor o igual a 0.',
    }));
  }

  if (hasBlockingErrors(errors)) {
    return jsonResponse(false, { inventoryItem: null }, errors, { action });
  }

  const sheet = spreadsheet.getSheetByName(INVENTORY_SHEET_NAME);
  const context = getSheetContext(spreadsheet, INVENTORY_SHEET_NAME, INVENTORY_HEADERS);
  const activeRows = findInventoryRows(sheet, context.headerMap, itemId, true);

  if (activeRows.length > 1) {
    return jsonResponse(false, { inventoryItem: null }, [createIssue({
      tab: INVENTORY_SHEET_NAME,
      id: itemId,
      severity: 'error',
      code: 'duplicate_id',
      message: 'Hay más de una fila activa de Inventory para ' + itemId + '.',
    })], { action });
  }

  const updatedAt = new Date().toISOString();

  if (activeRows.length === 0) {
    const created = {
      itemId: itemId,
      quantity: hasQuantity ? quantity : 0,
      dueDate: parseString(payload.dueDate),
      updatedAt: updatedAt,
      active: typeof payload.active === 'boolean' ? payload.active : true,
      state: hasState ? state : '',
    };
    appendObjectRow(sheet, context.headerMap, created);
    return jsonResponse(true, { inventoryItem: withOldStockFields(created) }, [], { action });
  }

  // The app sends back the date it read (as an ISO string): a field is written only when
  // it differs from what the cell holds, so an untouched date cell keeps its type.
  const current = readRowObject(sheet, context.headerMap, activeRows[0]);
  const changes = { updatedAt: updatedAt };

  if (hasQuantity) {
    changes.quantity = quantity;
  }

  if (hasState) {
    changes.state = state;
  }

  if (hasOwn(payload, 'dueDate') && parseString(payload.dueDate) !== parseDateString(current.dueDate)) {
    changes.dueDate = parseString(payload.dueDate);
  }

  if (typeof payload.active === 'boolean') {
    changes.active = payload.active;
  }

  const saved = writeObjectToRow(sheet, context.headerMap, activeRows[0], changes);

  return jsonResponse(true, {
    inventoryItem: withOldStockFields({
      itemId: itemId,
      quantity: hasQuantity ? quantity : parseNumber(saved.quantity, 0, INVENTORY_SHEET_NAME, activeRows[0], 'quantity', []),
      dueDate: parseDateString(saved.dueDate),
      updatedAt: updatedAt,
      active: parseBoolean(saved.active, true, INVENTORY_SHEET_NAME, activeRows[0], 'active', []),
      state: parseString(saved.state),
    }),
  }, [], { action });
}

// The same food can come more than once: it is checked and deducted once, with the total.
function sumConsumptionsByItem(consumptions) {
  const byId = {};
  const order = [];

  consumptions.forEach(function (consumption) {
    const id = consumption.item.id;

    if (!byId[id]) {
      byId[id] = { item: consumption.item, quantity: 0, unit: consumption.unit, unitConflict: false };
      order.push(id);
    }

    if (byId[id].unit !== consumption.unit) {
      byId[id].unitConflict = true;
    }

    byId[id].quantity = roundQuantity(byId[id].quantity + consumption.quantity);
  });

  return order.map(function (id) { return byId[id]; });
}

// Checks every food against its stock and, if all is right, writes the new amounts. One call per food, with the
// total of its rows; only the amount and its timestamp change.
function applyConsumptions(spreadsheet, activeInventoryById, consumptions, errors) {
  const totals = sumConsumptionsByItem(consumptions);

  totals.forEach(function (consumption) {
    const inventoryItem = activeInventoryById[consumption.item.id];
    const inventoryUnit = consumption.item.unit;

    if (!inventoryItem) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: consumption.item.id,
        severity: 'error',
        code: 'missing_stock',
        message: 'No hay stock activo para descontar ' + consumption.item.name + '.',
      }));
      return;
    }

    if (consumption.unitConflict || inventoryUnit !== consumption.unit) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: consumption.item.id,
        field: 'unit',
        severity: 'error',
        code: 'unit_mismatch',
        message: 'La unidad de inventario no coincide para ' + consumption.item.name + '.',
      }));
      return;
    }

    if (roundQuantity(inventoryItem.quantity - consumption.quantity) < 0) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: consumption.item.id,
        field: 'quantity',
        severity: 'error',
        code: 'not_enough_stock',
        message: 'No hay cantidad suficiente de ' + consumption.item.name + '.',
      }));
    }
  });

  if (hasBlockingErrors(errors)) {
    return { ok: false, inventory: [] };
  }

  const inventorySheet = spreadsheet.getSheetByName(INVENTORY_SHEET_NAME);
  const context = getSheetContext(spreadsheet, INVENTORY_SHEET_NAME, INVENTORY_HEADERS);
  const rowByItemId = indexActiveInventoryRows(inventorySheet, context.headerMap);
  const updatedAt = new Date().toISOString();
  const updatedInventory = [];

  totals.forEach(function (consumption) {
    const currentInventory = activeInventoryById[consumption.item.id];
    const quantity = roundQuantity(currentInventory.quantity - consumption.quantity);

    writeObjectToRow(inventorySheet, context.headerMap, rowByItemId[consumption.item.id], {
      quantity: quantity,
      updatedAt: updatedAt,
    });
    updatedInventory.push(Object.assign({}, currentInventory, { quantity: quantity, updatedAt: updatedAt }));
  });

  return { ok: true, inventory: updatedInventory };
}

// Cooking as the app decides it: the app already chose which rows apply and how much of each, so the backend
// only checks the foods and the stock, then deducts. Payload: { recipeId, consumptions: [{ itemId, quantity, unit? }] }.
// Since version 25 the payload can bring `produced: [{ itemId, quantity?, unit? }]`: what the recipe leaves to keep, added
// after the deductions in the same request (applyProductions). Either all of it is written or nothing.
function consumeInventory(spreadsheet, payload, action) {
  const recipeId = parseString(payload.recipeId);
  const requested = Array.isArray(payload.consumptions) ? payload.consumptions : [];
  const producedList = Array.isArray(payload.produced) ? payload.produced : [];
  const model = readModel(spreadsheet);
  const itemById = indexBy(model.items, 'id');
  const itemIds = requested.map(function (entry) { return parseString(entry && entry.itemId); });
  const producedIds = producedList.map(function (entry) { return parseString(entry && entry.itemId); });
  const errors = blockingErrorsFor(model.errors, itemIds.concat(producedIds));
  const consumptions = [];

  if (requested.length === 0 && producedList.length === 0) {
    errors.push(createIssue({
      tab: INVENTORY_SHEET_NAME,
      field: 'consumptions',
      severity: 'error',
      code: 'missing_required_field',
      message: 'No hay nada para descontar.',
    }));
  }

  requested.forEach(function (entry, index) {
    const itemId = itemIds[index];
    const item = itemById[itemId];
    const quantity = parseNumber(entry && entry.quantity, null, INVENTORY_SHEET_NAME, null, 'quantity', errors);

    if (!item || !item.active) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: itemId,
        field: 'itemId',
        severity: 'error',
        code: 'broken_reference',
        message: 'itemId no existe o está inactivo: ' + itemId + '.',
      }));
      return;
    }

    if (item.kind !== 'ingredient' && item.kind !== 'prep') {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: itemId,
        field: 'itemId',
        severity: 'error',
        code: 'not_deductible',
        message: item.name + ' no se descuenta al cocinar.',
      }));
      return;
    }

    if (item.track === 'state') {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: itemId,
        field: 'itemId',
        severity: 'error',
        code: 'not_deductible',
        message: item.name + ' va por estado: no se descuenta al cocinar.',
      }));
      return;
    }

    if (quantity === null || quantity <= 0) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: itemId,
        field: 'quantity',
        severity: 'error',
        code: 'invalid_number',
        message: 'La cantidad a descontar de ' + item.name + ' tiene que ser mayor a 0.',
      }));
      return;
    }

    consumptions.push({ item: item, quantity: quantity, unit: parseString(entry.unit) || item.unit });
  });

  const productions = readProductions(producedList, producedIds, itemById, errors);

  if (hasBlockingErrors(errors)) {
    return jsonResponse(false, { recipeId: recipeId, inventory: [] }, errors, { action });
  }

  const activeInventory = indexActiveInventory(model.inventory);
  const applied = applyConsumptions(spreadsheet, activeInventory, consumptions, errors);

  if (!applied.ok) {
    return jsonResponse(false, { recipeId: recipeId, inventory: [] }, errors, { action });
  }

  const inventory = productions.length > 0
    ? latestRows(applied.inventory.concat(applyProductions(spreadsheet, activeInventory, applied.inventory, productions)))
    : applied.inventory;
  return jsonResponse(true, { recipeId: recipeId, inventory: inventory }, [], { action });
}

// What cooking leaves to keep (version 25), checked like the deductions: an active ingredient or preparation, and an
// amount above 0 in its own unit unless it goes by state. The same food twice adds up.
function readProductions(list, itemIds, itemById, errors) {
  const byId = {};
  const order = [];

  list.forEach(function (entry, index) {
    const itemId = itemIds[index];
    const item = itemById[itemId];

    if (!item || !item.active) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: itemId,
        field: 'itemId',
        severity: 'error',
        code: 'broken_reference',
        message: 'itemId no existe o está inactivo: ' + itemId + '.',
      }));
      return;
    }

    if (item.kind !== 'ingredient' && item.kind !== 'prep') {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: itemId,
        field: 'itemId',
        severity: 'error',
        code: 'not_producible',
        message: item.name + ' no se suma al cocinar.',
      }));
      return;
    }

    const byState = item.track === 'state';
    const quantity = byState ? 0 : parseNumber(entry && entry.quantity, null, INVENTORY_SHEET_NAME, null, 'quantity', errors);

    if (!byState && (quantity === null || quantity <= 0)) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: itemId,
        field: 'quantity',
        severity: 'error',
        code: 'invalid_number',
        message: 'La cantidad a sumar de ' + item.name + ' tiene que ser mayor a 0.',
      }));
      return;
    }

    if (!byState && (parseString(entry.unit) || item.unit) !== item.unit) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: itemId,
        field: 'unit',
        severity: 'error',
        code: 'unit_mismatch',
        message: 'La unidad de inventario no coincide para ' + item.name + '.',
      }));
      return;
    }

    if (!byId[itemId]) {
      byId[itemId] = { item: item, quantity: 0, byState: byState };
      order.push(itemId);
    }
    byId[itemId].quantity = roundQuantity(byId[itemId].quantity + quantity);
  });

  return order.map(function (id) { return byId[id]; });
}

// Adds what cooking left to keep, on the stock as the deductions left it: a food counted or measured gains its amount,
// with a new row when it has none, and one that goes by state is «hay». Only the amount, or the state, and the time
// change; the due date stays.
function applyProductions(spreadsheet, activeInventoryById, consumed, productions) {
  const inventorySheet = spreadsheet.getSheetByName(INVENTORY_SHEET_NAME);
  const context = getSheetContext(spreadsheet, INVENTORY_SHEET_NAME, INVENTORY_HEADERS);
  const rowByItemId = indexActiveInventoryRows(inventorySheet, context.headerMap);
  const current = Object.assign({}, activeInventoryById);
  const updatedAt = new Date().toISOString();

  consumed.forEach(function (row) { current[row.itemId] = row; });

  return productions.map(function (production) {
    const itemId = production.item.id;
    const before = current[itemId];
    const changes = production.byState
      ? { state: 'ok', updatedAt: updatedAt }
      : { quantity: roundQuantity((before ? before.quantity : 0) + production.quantity), updatedAt: updatedAt };

    if (before && rowByItemId[itemId]) {
      writeObjectToRow(inventorySheet, context.headerMap, rowByItemId[itemId], changes);
      return Object.assign({}, before, changes);
    }

    const created = Object.assign({ itemId: itemId, quantity: 0, dueDate: '', updatedAt: updatedAt, active: true, state: '' }, changes);
    appendObjectRow(inventorySheet, context.headerMap, created);
    return created;
  });
}

// Each food once, as it was left last.
function latestRows(rows) {
  const byId = {};
  const order = [];

  rows.forEach(function (row) {
    if (!byId[row.itemId]) order.push(row.itemId);
    byId[row.itemId] = row;
  });

  return order.map(function (id) { return byId[id]; });
}
