// Reading each tab into typed rows, and checking the references between tabs.

// Fields the app stopped using in version 20, still answered with neutral values: a tab of the app opened before it
// reads them. The next version drops them.
function withOldItemFields(item) {
  return Object.assign(item, { img: '', taste: [], base: false });
}

function withOldStockFields(row) {
  return Object.assign(row, { notes: '' });
}

function withOldPriceFields(row) {
  return Object.assign(row, { currency: 'ARS' });
}

function withOldRecipeFields(recipe) {
  return Object.assign(recipe, { img: '' });
}

function withOldRecipeRowFields(row) {
  return Object.assign(row, { unit: '' });
}

function readModel(spreadsheet) {
  const itemsResult = readItems(spreadsheet);
  const inventoryResult = readInventory(spreadsheet);
  const recipesResult = readRecipes(spreadsheet);
  const recipeItemsResult = readRecipeItems(spreadsheet);

  const model = {
    items: itemsResult.rows,
    inventory: inventoryResult.rows,
    recipes: recipesResult.rows,
    recipeItems: recipeItemsResult.rows,
    errors: []
      .concat(itemsResult.errors)
      .concat(inventoryResult.errors)
      .concat(recipesResult.errors)
      .concat(recipeItemsResult.errors),
  };

  model.errors = model.errors.concat(validateModel(model));

  return model;
}

function readItems(spreadsheet) {
  const context = getSheetContext(spreadsheet, ITEMS_SHEET_NAME, ITEMS_HEADERS);
  if (context.errors.length > 0 || !context.sheet) return { rows: [], errors: context.errors };

  return readRows(context, ITEMS_HEADERS, function (rawRow, rowNumber) {
    const rowErrors = [];
    const fieldIssues = [];
    const item = {
      id: parseString(rawRow.id),
      name: parseString(rawRow.name),
      kind: parseString(rawRow.kind),
      cat: parseString(rawRow.cat),
      unit: parseString(rawRow.unit),
      market: parseList(rawRow.market),
      storage: parseString(rawRow.storage),
      diet: parseList(rawRow.diet),
      low: parseNumber(rawRow.low, 0, ITEMS_SHEET_NAME, rowNumber, 'low', fieldIssues),
      notes: parseString(rawRow.notes),
      active: parseBoolean(rawRow.active, true, ITEMS_SHEET_NAME, rowNumber, 'active', fieldIssues),
      track: parseString(rawRow.track),
      container: parseString(rawRow.container),
      content: parseNumber(rawRow.content, null, ITEMS_SHEET_NAME, rowNumber, 'content', fieldIssues),
      portion: parseNumber(rawRow.portion, null, ITEMS_SHEET_NAME, rowNumber, 'portion', fieldIssues),
    };

    requireFields(item, ['id', 'name', 'kind', 'cat', 'unit'], ITEMS_SHEET_NAME, rowNumber, rowErrors);
    readMeasureIssues(item, rowNumber).forEach(function (issue) { rowErrors.push(issue); });

    if (item.kind && ITEM_KINDS.indexOf(item.kind) === -1) {
      rowErrors.push(createIssue({
        tab: ITEMS_SHEET_NAME,
        row: rowNumber,
        id: item.id,
        field: 'kind',
        severity: 'error',
        code: 'invalid_enum',
        message: 'kind debe ser ingredient, tool, supply o prep.',
      }));
    }

    if (typeof item.low === 'number' && item.low < 0) {
      rowErrors.push(createIssue({
        tab: ITEMS_SHEET_NAME,
        row: rowNumber,
        id: item.id,
        field: 'low',
        severity: 'error',
        code: 'invalid_number',
        message: 'low debe ser un número mayor o igual a 0.',
      }));
    }

    pushSoftIssues(rowErrors, fieldIssues);

    return { row: withOldItemFields(item), errors: rowErrors };
  });
}

// How a food is followed, read leniently: a wrong value never hides the food. An unknown track counts it, and a
// measured food without a container size is counted too, with a warning, so nothing is divided by zero.
function readMeasureIssues(item, rowNumber) {
  const issues = [];

  if (item.track && ITEM_TRACKS.indexOf(item.track) === -1) {
    issues.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      row: rowNumber,
      id: item.id,
      field: 'track',
      severity: 'warning',
      code: 'invalid_enum',
      message: 'track debe ser count, measure o state. Se cuenta como unidades.',
    }));
    item.track = '';
  }

  if (typeof item.content === 'number' && item.content < 0) {
    issues.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      row: rowNumber,
      id: item.id,
      field: 'content',
      severity: 'warning',
      code: 'invalid_number',
      message: 'content no puede ser negativo.',
    }));
    item.content = null;
  }

  if (item.track === 'measure' && !(item.content > 0)) {
    issues.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      row: rowNumber,
      id: item.id,
      field: 'content',
      severity: 'warning',
      code: 'missing_content',
      message: 'Falta cuánto trae el envase de ' + item.name + ': se cuenta como unidades.',
    }));
  }

  if (typeof item.portion === 'number' && !(item.portion > 0)) {
    issues.push(createIssue({
      tab: ITEMS_SHEET_NAME,
      row: rowNumber,
      id: item.id,
      field: 'portion',
      severity: 'warning',
      code: 'invalid_number',
      message: 'La porción de ' + item.name + ' tiene que ser mayor a 0: queda sin porción.',
    }));
    item.portion = null;
  }

  return issues;
}

function readInventory(spreadsheet) {
  const context = getSheetContext(spreadsheet, INVENTORY_SHEET_NAME, INVENTORY_HEADERS);
  if (context.errors.length > 0 || !context.sheet) return { rows: [], errors: context.errors };

  return readRows(context, INVENTORY_HEADERS, function (rawRow, rowNumber) {
    const rowErrors = [];
    const fieldIssues = [];
    const inventoryItem = {
      itemId: parseString(rawRow.itemId),
      quantity: parseNumber(rawRow.quantity, null, INVENTORY_SHEET_NAME, rowNumber, 'quantity', rowErrors),
      dueDate: parseDateString(rawRow.dueDate),
      updatedAt: parseDateString(rawRow.updatedAt),
      active: parseBoolean(rawRow.active, true, INVENTORY_SHEET_NAME, rowNumber, 'active', fieldIssues),
      state: parseString(rawRow.state),
    };

    requireFields(inventoryItem, ['itemId'], INVENTORY_SHEET_NAME, rowNumber, rowErrors);

    if (inventoryItem.state && STOCK_STATES.indexOf(inventoryItem.state) === -1) {
      fieldIssues.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        row: rowNumber,
        id: inventoryItem.itemId,
        field: 'state',
        severity: 'error',
        code: 'invalid_enum',
        message: 'state debe ser ok, low u out.',
      }));
      inventoryItem.state = '';
    }

    if (inventoryItem.active && inventoryItem.quantity === null) {
      rowErrors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        row: rowNumber,
        id: inventoryItem.itemId,
        field: 'quantity',
        severity: 'error',
        code: 'invalid_number',
        message: 'quantity debe ser un número mayor o igual a 0.',
      }));
    }

    if (typeof inventoryItem.quantity === 'number' && inventoryItem.quantity < 0) {
      rowErrors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        row: rowNumber,
        id: inventoryItem.itemId,
        field: 'quantity',
        severity: 'error',
        code: 'invalid_number',
        message: 'quantity no puede ser negativo.',
      }));
    }

    pushSoftIssues(rowErrors, fieldIssues);

    return { row: withOldStockFields(inventoryItem), errors: rowErrors };
  });
}

function readItemPrices(spreadsheet) {
  const context = getSheetContext(spreadsheet, ITEM_PRICES_SHEET_NAME, ITEM_PRICES_HEADERS);
  if (context.errors.length > 0 || !context.sheet) return { rows: [], errors: context.errors };

  return readRows(context, ITEM_PRICES_HEADERS, function (rawRow, rowNumber) {
    const rowErrors = [];
    const fieldIssues = [];
    const itemPrice = {
      itemId: parseString(rawRow.itemId),
      market: parseString(rawRow.market),
      price: parseNumber(rawRow.price, null, ITEM_PRICES_SHEET_NAME, rowNumber, 'price', rowErrors),
      quantity: parseNumber(rawRow.quantity, 1, ITEM_PRICES_SHEET_NAME, rowNumber, 'quantity', fieldIssues),
      unit: parseString(rawRow.unit),
      updatedAt: parseDateString(rawRow.updatedAt),
      notes: parseString(rawRow.notes),
      active: parseBoolean(rawRow.active, true, ITEM_PRICES_SHEET_NAME, rowNumber, 'active', fieldIssues),
    };

    requireFields(itemPrice, ['itemId', 'market'], ITEM_PRICES_SHEET_NAME, rowNumber, rowErrors);

    if (itemPrice.active && itemPrice.price === null) {
      rowErrors.push(createIssue({
        tab: ITEM_PRICES_SHEET_NAME,
        row: rowNumber,
        id: itemPrice.itemId + ':' + itemPrice.market,
        field: 'price',
        severity: 'error',
        code: 'invalid_number',
        message: 'price debe ser un número mayor o igual a 0.',
      }));
    }

    if (typeof itemPrice.price === 'number' && itemPrice.price < 0) {
      rowErrors.push(createIssue({
        tab: ITEM_PRICES_SHEET_NAME,
        row: rowNumber,
        id: itemPrice.itemId + ':' + itemPrice.market,
        field: 'price',
        severity: 'error',
        code: 'invalid_number',
        message: 'price no puede ser negativo.',
      }));
    }

    if (typeof itemPrice.quantity === 'number' && itemPrice.quantity <= 0) {
      rowErrors.push(createIssue({
        tab: ITEM_PRICES_SHEET_NAME,
        row: rowNumber,
        id: itemPrice.itemId + ':' + itemPrice.market,
        field: 'quantity',
        severity: 'error',
        code: 'invalid_number',
        message: 'quantity debe ser mayor a 0.',
      }));
    }

    pushSoftIssues(rowErrors, fieldIssues);

    return { row: withOldPriceFields(itemPrice), errors: rowErrors };
  });
}

function readRecipes(spreadsheet) {
  const context = getSheetContext(spreadsheet, RECIPES_SHEET_NAME, RECIPES_HEADERS);
  if (context.errors.length > 0 || !context.sheet) return { rows: [], errors: context.errors };

  return readRows(context, RECIPES_HEADERS, function (rawRow, rowNumber) {
    const rowErrors = [];
    const fieldIssues = [];
    const recipe = {
      id: parseString(rawRow.id),
      name: parseString(rawRow.name),
      description: parseString(rawRow.description),
      servings: parseNumber(rawRow.servings, null, RECIPES_SHEET_NAME, rowNumber, 'servings', fieldIssues),
      time: parseNumber(rawRow.time, null, RECIPES_SHEET_NAME, rowNumber, 'time', fieldIssues),
      difficulty: parseString(rawRow.difficulty),
      meal: parseList(rawRow.meal),
      // As text, as before version 20: a level «2» and occasions «everyday, sharing». The app reads them.
      occasion: parseString(rawRow.occasion),
      flavor: parseList(rawRow.flavor),
      instructions: parseString(rawRow.instructions),
      notes: parseString(rawRow.notes),
      active: parseBoolean(rawRow.active, true, RECIPES_SHEET_NAME, rowNumber, 'active', fieldIssues),
      // Version 25: what cooking it leaves to keep, as the hummus to its jar.
      yieldItemId: parseString(rawRow.yieldItemId),
      yieldQuantity: parseNumber(rawRow.yieldQuantity, null, RECIPES_SHEET_NAME, rowNumber, 'yieldQuantity', fieldIssues),
    };

    requireFields(recipe, ['id', 'name'], RECIPES_SHEET_NAME, rowNumber, rowErrors);

    pushSoftIssues(rowErrors, fieldIssues);

    return { row: withOldRecipeFields(recipe), errors: rowErrors };
  });
}

function readRecipeItems(spreadsheet) {
  const context = getSheetContext(spreadsheet, RECIPE_ITEMS_SHEET_NAME, RECIPE_ITEMS_HEADERS);
  if (context.errors.length > 0 || !context.sheet) return { rows: [], errors: context.errors };

  return readRows(context, RECIPE_ITEMS_HEADERS, function (rawRow, rowNumber) {
    const rowErrors = [];
    const recipeItem = {
      recipeId: parseString(rawRow.recipeId),
      itemId: parseString(rawRow.itemId),
      quantity: parseNumber(rawRow.quantity, null, RECIPE_ITEMS_SHEET_NAME, rowNumber, 'quantity', rowErrors),
      requirement: parseString(rawRow.requirement) || 'required',
      groupId: parseString(rawRow.groupId),
      groupRule: parseString(rawRow.groupRule),
      notes: parseString(rawRow.notes),
    };

    if (recipeItem.groupId && !recipeItem.groupRule) {
      recipeItem.groupRule = 'one_of';
    }

    requireFields(recipeItem, ['recipeId', 'itemId'], RECIPE_ITEMS_SHEET_NAME, rowNumber, rowErrors);

    if (recipeItem.requirement && REQUIREMENTS.indexOf(recipeItem.requirement) === -1) {
      rowErrors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        row: rowNumber,
        id: recipeItem.recipeId + ':' + recipeItem.itemId,
        field: 'requirement',
        severity: 'error',
        code: 'invalid_enum',
        message: 'requirement debe ser required, optional o base.',
      }));
    }

    if (recipeItem.groupRule && GROUP_RULES.indexOf(recipeItem.groupRule) === -1) {
      rowErrors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        row: rowNumber,
        id: recipeItem.recipeId + ':' + recipeItem.itemId,
        field: 'groupRule',
        severity: 'error',
        code: 'invalid_enum',
        message: 'groupRule debe ser one_of, one_or_more, two_of o three_of.',
      }));
    }

    if (!recipeItem.groupId && recipeItem.groupRule) {
      rowErrors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        row: rowNumber,
        id: recipeItem.recipeId + ':' + recipeItem.itemId,
        field: 'groupId',
        severity: 'error',
        code: 'missing_required_field',
        message: 'groupId es requerido cuando groupRule tiene valor.',
      }));
    }

    if (typeof recipeItem.quantity === 'number' && recipeItem.quantity < 0) {
      rowErrors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        row: rowNumber,
        id: recipeItem.recipeId + ':' + recipeItem.itemId,
        field: 'quantity',
        severity: 'error',
        code: 'invalid_number',
        message: 'quantity no puede ser negativo.',
      }));
    }

    return { row: withOldRecipeRowFields(recipeItem), errors: rowErrors };
  });
}

function validateItemPrices(itemPrices, items) {
  let errors = [];
  const itemIds = {};
  const activeItemPriceKeys = {};

  items.forEach(function (item) {
    itemIds[item.id] = item;
  });

  itemPrices.forEach(function (itemPrice) {
    const item = itemIds[itemPrice.itemId];
    const key = itemPrice.itemId + '::' + itemPrice.market;

    if (!item) {
      errors.push(createIssue({
        tab: ITEM_PRICES_SHEET_NAME,
        id: itemPrice.itemId,
        field: 'itemId',
        severity: 'error',
        code: 'broken_reference',
        message: 'ItemPrices.itemId no existe en Items: ' + itemPrice.itemId + '.',
      }));
      return;
    }

    if (itemPrice.active && activeItemPriceKeys[key]) {
      errors.push(createIssue({
        tab: ITEM_PRICES_SHEET_NAME,
        id: key,
        field: 'market',
        severity: 'error',
        code: 'duplicate_id',
        message: 'Hay más de un precio activo para ' + itemPrice.itemId + ' en ' + itemPrice.market + '.',
      }));
    }

    if (itemPrice.active) {
      activeItemPriceKeys[key] = itemPrice;
    }

    if (!item.active) {
      errors.push(createIssue({
        tab: ITEM_PRICES_SHEET_NAME,
        id: key,
        field: 'itemId',
        severity: 'warning',
        code: 'inactive_reference',
        message: 'ItemPrices referencia un item inactivo: ' + itemPrice.itemId + '.',
      }));
    }
  });

  return errors;
}

function validateModel(model) {
  let errors = [];
  const itemIds = {};
  const recipeIds = {};
  const activeInventoryIds = {};
  const recipeItemKeys = {};
  const recipeItemGroups = {};

  model.items.forEach(function (item) {
    if (itemIds[item.id]) {
      errors.push(createIssue({
        tab: ITEMS_SHEET_NAME,
        id: item.id,
        severity: 'error',
        code: 'duplicate_id',
        message: 'Items.id duplicado: ' + item.id + '.',
      }));
    }
    itemIds[item.id] = item;
  });

  model.recipes.forEach(function (recipe) {
    if (recipeIds[recipe.id]) {
      errors.push(createIssue({
        tab: RECIPES_SHEET_NAME,
        id: recipe.id,
        severity: 'error',
        code: 'duplicate_id',
        message: 'Recipes.id duplicado: ' + recipe.id + '.',
      }));
    }
    recipeIds[recipe.id] = recipe;
  });

  model.inventory.forEach(function (inventoryItem) {
    const item = itemIds[inventoryItem.itemId];

    if (!item) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: inventoryItem.itemId,
        field: 'itemId',
        severity: 'error',
        code: 'broken_reference',
        message: 'Inventory.itemId no existe en Items: ' + inventoryItem.itemId + '.',
      }));
      return;
    }

    if (inventoryItem.active && activeInventoryIds[inventoryItem.itemId]) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: inventoryItem.itemId,
        field: 'itemId',
        severity: 'error',
        code: 'duplicate_id',
        message: 'Hay más de una fila activa de Inventory para ' + inventoryItem.itemId + '.',
      }));
    }

    if (inventoryItem.active) {
      activeInventoryIds[inventoryItem.itemId] = inventoryItem;
    }

    // An archived row of an archived food is how archiving looks: nothing to report.
    if (!item.active && inventoryItem.active) {
      errors.push(createIssue({
        tab: INVENTORY_SHEET_NAME,
        id: inventoryItem.itemId,
        field: 'itemId',
        severity: 'warning',
        code: 'inactive_reference',
        message: 'Inventory referencia un item inactivo: ' + inventoryItem.itemId + '.',
      }));
    }
  });

  model.recipeItems.forEach(function (recipeItem) {
    const recipe = recipeIds[recipeItem.recipeId];
    const item = itemIds[recipeItem.itemId];
    const key = recipeItem.recipeId + '::' + recipeItem.itemId;
    // The rows of an archived recipe stay, so restoring it brings it back whole: that is how archiving looks, and
    // neither it nor an archived food in it is a problem to report.
    const archived = Boolean(recipe && !recipe.active);

    if (!recipe) {
      errors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        id: key,
        field: 'recipeId',
        severity: 'error',
        code: 'broken_reference',
        message: 'RecipeItems.recipeId no existe en Recipes: ' + recipeItem.recipeId + '.',
      }));
    }

    if (!item) {
      errors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        id: key,
        field: 'itemId',
        severity: 'error',
        code: 'broken_reference',
        message: 'RecipeItems.itemId no existe en Items: ' + recipeItem.itemId + '.',
      }));
    } else if (!item.active && !archived) {
      errors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        id: key,
        field: 'itemId',
        severity: 'warning',
        code: 'inactive_reference',
        message: 'RecipeItems referencia un item inactivo: ' + recipeItem.itemId + '.',
      }));
    }

    if (recipeItemKeys[key]) {
      errors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        id: key,
        severity: 'warning',
        code: 'duplicate_relation',
        message: 'Relación RecipeItems duplicada: ' + key + '.',
      }));
    }

    recipeItemKeys[key] = true;

    if (recipeItem.groupId && !archived) {
      const groupKey = recipeItem.recipeId + '::' + recipeItem.groupId;
      const group = recipeItemGroups[groupKey] || (recipeItemGroups[groupKey] = { options: 0, rules: {}, requirements: {} });
      group.options += 1;
      group.rules[recipeItem.groupRule] = true;
      // «base» is an old value: it reads as required.
      group.requirements[recipeItem.requirement === 'optional' ? 'optional' : 'required'] = true;
    }
  });

  // Every row of a group says the same rule and requirement (the app goes by the first), and a group has more
  // options than it takes: with as many there is nothing to choose, with fewer the recipe can never be cooked.
  Object.keys(recipeItemGroups).forEach(function (groupKey) {
    const group = recipeItemGroups[groupKey];
    const rules = Object.keys(group.rules);
    const count = GROUP_RULE_COUNTS[rules[0]] || 1;
    const warn = function (code, message) {
      errors.push(createIssue({ tab: RECIPE_ITEMS_SHEET_NAME, id: groupKey, field: 'groupId', severity: 'warning', code: code, message: message }));
    };
    if (rules.length > 1) warn('group_mismatch', 'Las opciones del grupo ' + groupKey + ' no tienen la misma regla: vale la de la primera.');
    if (Object.keys(group.requirements).length > 1) warn('group_mismatch', 'Las opciones del grupo ' + groupKey + ' no son todas obligatorias u opcionales: vale la primera.');
    if (group.options < count) warn('group_too_few_options', 'El grupo ' + groupKey + ' pide ' + count + ' opciones y tiene ' + group.options + ': así no se puede cocinar.');
    else if (group.options === count) {
      warn('group_without_choice', count === 1 ? 'El grupo ' + groupKey + ' tiene una sola opción.' : 'El grupo ' + groupKey + ' pide ' + count + ' opciones y tiene justo ' + count + ': no hay nada para elegir.');
    }
  });

  return errors;
}

// Everything the app needs in one answer: each tab read once, with the same checks as the separate reads.
function getBootstrap(spreadsheet, action) {
  const model = readModel(spreadsheet);
  const itemPricesResult = readItemPrices(spreadsheet);
  const errors = model.errors
    .concat(itemPricesResult.errors)
    .concat(validateItemPrices(itemPricesResult.rows, model.items));

  return jsonResponse(true, {
    items: model.items,
    inventory: model.inventory,
    itemPrices: itemPricesResult.rows,
    recipes: model.recipes,
    recipeItems: model.recipeItems,
  }, errors, { action });
}
