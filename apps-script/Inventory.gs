// Stock changes: setting an amount and cooking.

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

  const quantity = parseNumber(payload.quantity, null, INVENTORY_SHEET_NAME, null, 'quantity', errors);

  if (quantity === null || quantity < 0) {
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
      quantity: quantity,
      dueDate: parseString(payload.dueDate),
      notes: parseString(payload.notes),
      updatedAt: updatedAt,
      active: typeof payload.active === 'boolean' ? payload.active : true,
    };
    appendObjectRow(sheet, context.headerMap, created);
    return jsonResponse(true, { inventoryItem: created }, [], { action });
  }

  // The app sends back the date and notes it read (the date as an ISO string): a field is written only when
  // it differs from what the cell holds, so an untouched date cell keeps its type.
  const current = readRowObject(sheet, context.headerMap, activeRows[0]);
  const changes = { quantity: quantity, updatedAt: updatedAt };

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
      quantity: quantity,
      dueDate: parseDateString(saved.dueDate),
      notes: parseString(saved.notes),
      updatedAt: updatedAt,
      active: parseBoolean(saved.active, true, INVENTORY_SHEET_NAME, activeRows[0], 'active', []),
    },
  }, [], { action });
}

function cookRecipe(spreadsheet, payload, action) {
  const recipeId = parseString(payload.recipeId);
  const overrides = Array.isArray(payload.consumptionOverrides) ? payload.consumptionOverrides : [];
  const model = readModel(spreadsheet);
  const recipeItemIds = model.recipeItems
    .filter(function (recipeItem) { return recipeItem.recipeId === recipeId; })
    .map(function (recipeItem) { return recipeItem.itemId; });
  const errors = blockingErrorsFor(model.errors, [recipeId].concat(recipeItemIds));
  const recipe = indexBy(model.recipes, 'id')[recipeId];

  if (!recipe || !recipe.active) {
    errors.push(createIssue({
      tab: RECIPES_SHEET_NAME,
      id: recipeId,
      field: 'recipeId',
      severity: 'error',
      code: 'broken_reference',
      message: 'recipeId no existe o está inactivo: ' + recipeId + '.',
    }));
  }

  if (hasBlockingErrors(errors)) {
    return jsonResponse(false, { recipeId: recipeId, inventory: [], lowStockWarnings: [] }, errors, { action });
  }

  const itemById = indexBy(model.items, 'id');
  const activeInventoryById = indexActiveInventory(model.inventory);
  const recipeItems = model.recipeItems.filter(function (recipeItem) {
    return recipeItem.recipeId === recipeId;
  });
  const overrideByItemId = indexBy(overrides.map(function (override) {
    return {
      itemId: parseString(override.itemId),
      quantity: override.quantity,
      unit: parseString(override.unit),
    };
  }), 'itemId');
  const consumptions = [];
  const splitRecipeItems = splitRecipeItemsByGroup(recipeItems);

  splitRecipeItems.ungrouped.forEach(function (recipeItem) {
    const item = itemById[recipeItem.itemId];
    if (!item || !item.active) return;
    if (!shouldDeductRecipeItem(item, recipeItem)) return;

    const override = overrideByItemId[item.id];
    const recipeQuantity = recipeItem.quantity === null ? defaultQuantityForItem(item) : recipeItem.quantity;
    const quantity = override ? parseNumber(override.quantity, null, RECIPE_ITEMS_SHEET_NAME, null, 'quantity', errors) : recipeQuantity;
    const unit = override && override.unit ? override.unit : recipeItem.unit || item.unit;

    if (quantity === null || quantity < 0) {
      errors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        id: recipeId + ':' + item.id,
        field: 'quantity',
        severity: 'error',
        code: 'invalid_number',
        message: 'La cantidad a descontar debe ser un número mayor o igual a 0.',
      }));
      return;
    }

    if (quantity === 0) return;

    if (recipeItem.requirement === 'optional' && !override) {
      const inventoryItem = activeInventoryById[item.id];
      const inventoryUnit = item.unit;

      if (!inventoryItem || inventoryUnit !== unit || inventoryItem.quantity < quantity) {
        return;
      }
    }

    consumptions.push({
      item: item,
      quantity: quantity,
      unit: unit,
    });
  });

  Object.keys(splitRecipeItems.grouped).forEach(function (groupId) {
    addConsumptionForAlternativeGroup(
      groupId,
      splitRecipeItems.grouped[groupId],
      itemById,
      activeInventoryById,
      overrideByItemId,
      errors,
      consumptions,
      recipeId
    );
  });

  const applied = applyConsumptions(spreadsheet, activeInventoryById, consumptions, errors);

  if (!applied.ok) {
    return jsonResponse(false, { recipeId: recipeId, inventory: [], lowStockWarnings: [] }, errors, { action });
  }

  const updatedInventory = applied.inventory;
  const lowStockWarnings = updatedInventory
    .filter(function (inventoryItem) {
      const item = itemById[inventoryItem.itemId];
      return item
        && !item.base
        && isLowStockApplicableItem(item)
        && inventoryItem.quantity <= item.low;
    })
    .map(function (inventoryItem) {
      const item = itemById[inventoryItem.itemId];
      return {
        itemId: item.id,
        name: item.name,
        kind: item.kind,
        requiredQuantity: null,
        availableQuantity: inventoryItem.quantity,
        unit: item.unit,
        requirement: 'required',
        base: item.base,
      };
    });

  return jsonResponse(true, {
    recipeId: recipeId,
    inventory: updatedInventory,
    lowStockWarnings: lowStockWarnings,
  }, [], { action });
}

// The same food can appear in more than one row of a recipe: it is checked and deducted once, with the total.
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

function addConsumptionForAlternativeGroup(
  groupId,
  recipeItems,
  itemById,
  activeInventoryById,
  overrideByItemId,
  errors,
  consumptions,
  recipeId
) {
  const selectedByOverride = recipeItems.filter(function (recipeItem) {
    return Boolean(overrideByItemId[recipeItem.itemId]);
  });

  if (selectedByOverride.length > 1) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeId + ':' + groupId,
      field: 'groupId',
      severity: 'error',
      code: 'multiple_alternative_selection',
      message: 'Elegi una sola opcion para el grupo alternativo ' + groupId + '.',
    }));
    return;
  }

  if (selectedByOverride.length === 1) {
    addSelectedRecipeItemConsumption(selectedByOverride[0], itemById, overrideByItemId, errors, consumptions, recipeId);
    return;
  }

  const availableOptions = recipeItems.filter(function (recipeItem) {
    const evaluation = evaluateRecipeItemAvailability(recipeItem, itemById, activeInventoryById);
    return Boolean(evaluation && !evaluation.dataError && evaluation.isAvailable);
  });

  if (availableOptions.length === 1) {
    addSelectedRecipeItemConsumption(availableOptions[0], itemById, overrideByItemId, errors, consumptions, recipeId);
    return;
  }

  if (availableOptions.length > 1) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeId + ':' + groupId,
      field: 'groupId',
      severity: 'error',
      code: 'missing_alternative_selection',
      message: 'Hay mas de una opcion disponible para ' + groupId + '; elegi cual usar antes de cocinar.',
    }));
    return;
  }

  errors.push(createIssue({
    tab: RECIPE_ITEMS_SHEET_NAME,
    id: recipeId + ':' + groupId,
    field: 'groupId',
    severity: 'error',
    code: 'missing_alternative_stock',
    message: 'No hay ninguna opcion disponible para el grupo alternativo ' + groupId + '.',
  }));
}

function addSelectedRecipeItemConsumption(recipeItem, itemById, overrideByItemId, errors, consumptions, recipeId) {
  const item = itemById[recipeItem.itemId];
  if (!item || !item.active) return;
  if (!shouldDeductRecipeItem(item, recipeItem)) return;

  const override = overrideByItemId[item.id];
  const recipeQuantity = recipeItem.quantity === null ? defaultQuantityForItem(item) : recipeItem.quantity;
  const quantity = override ? parseNumber(override.quantity, null, RECIPE_ITEMS_SHEET_NAME, null, 'quantity', errors) : recipeQuantity;
  const unit = override && override.unit ? override.unit : recipeItem.unit || item.unit;

  if (quantity === null || quantity < 0) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeId + ':' + item.id,
      field: 'quantity',
      severity: 'error',
      code: 'invalid_number',
      message: 'La cantidad a descontar debe ser un numero mayor o igual a 0.',
    }));
    return;
  }

  if (quantity === 0) return;

  consumptions.push({
    item: item,
    quantity: quantity,
    unit: unit,
  });
}

// Checks every food against its stock and, if all is right, writes the new amounts. One call per food, with the
// total of its rows; only the amount and its timestamp change. Used by cookRecipe and consumeInventory.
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
