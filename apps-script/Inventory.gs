// Stock changes: setting an amount or a state, and taking what a cooked recipe used.

// Payload: { itemId, quantity?, state?, dueDate?, notes?, active? }. A quantity, a state or both: a food followed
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
      notes: parseString(payload.notes),
      updatedAt: updatedAt,
      active: typeof payload.active === 'boolean' ? payload.active : true,
      state: hasState ? state : '',
    };
    appendObjectRow(sheet, context.headerMap, created);
    return jsonResponse(true, { inventoryItem: created }, [], { action });
  }

  // The app sends back the date and notes it read (the date as an ISO string): a field is written only when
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

  if (hasOwn(payload, 'notes') && parseString(payload.notes) !== parseString(current.notes)) {
    changes.notes = parseString(payload.notes);
  }

  if (typeof payload.active === 'boolean') {
    changes.active = payload.active;
  }

  const saved = writeObjectToRow(sheet, context.headerMap, activeRows[0], changes);

  return jsonResponse(true, {
    inventoryItem: {
      itemId: itemId,
      quantity: hasQuantity ? quantity : parseNumber(saved.quantity, 0, INVENTORY_SHEET_NAME, activeRows[0], 'quantity', []),
      dueDate: parseDateString(saved.dueDate),
      notes: parseString(saved.notes),
      updatedAt: updatedAt,
      active: parseBoolean(saved.active, true, INVENTORY_SHEET_NAME, activeRows[0], 'active', []),
      state: parseString(saved.state),
    },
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
function consumeInventory(spreadsheet, payload, action) {
  const recipeId = parseString(payload.recipeId);
  const requested = Array.isArray(payload.consumptions) ? payload.consumptions : [];
  const model = readModel(spreadsheet);
  const itemById = indexBy(model.items, 'id');
  const itemIds = requested.map(function (entry) { return parseString(entry && entry.itemId); });
  const errors = blockingErrorsFor(model.errors, itemIds);
  const consumptions = [];

  if (requested.length === 0) {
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

  if (hasBlockingErrors(errors)) {
    return jsonResponse(false, { recipeId: recipeId, inventory: [] }, errors, { action });
  }

  const applied = applyConsumptions(spreadsheet, indexActiveInventory(model.inventory), consumptions, errors);

  if (!applied.ok) {
    return jsonResponse(false, { recipeId: recipeId, inventory: [] }, errors, { action });
  }

  return jsonResponse(true, { recipeId: recipeId, inventory: applied.inventory }, [], { action });
}
