// The spreadsheet id is not in the code: it lives in Project Settings > Script properties > SPREADSHEET_ID.
const SPREADSHEET_ID_PROPERTY = 'SPREADSHEET_ID';
const DEBUG_MODE = false;

const ITEMS_SHEET_NAME = 'Items';
const INVENTORY_SHEET_NAME = 'Inventory';
const ITEM_PRICES_SHEET_NAME = 'ItemPrices';
const RECIPES_SHEET_NAME = 'Recipes';
const RECIPE_ITEMS_SHEET_NAME = 'RecipeItems';

const ITEMS_HEADERS = [
  'id',
  'name',
  'kind',
  'cat',
  'unit',
  'img',
  'market',
  'storage',
  'diet',
  'taste',
  'base',
  'low',
  'notes',
  'active',
];

const INVENTORY_HEADERS = [
  'itemId',
  'quantity',
  'dueDate',
  'notes',
  'updatedAt',
  'active',
];

const ITEM_PRICES_HEADERS = [
  'itemId',
  'market',
  'price',
  'currency',
  'quantity',
  'unit',
  'updatedAt',
  'notes',
  'active',
];

const RECIPES_HEADERS = [
  'id',
  'name',
  'description',
  'servings',
  'time',
  'difficulty',
  'meal',
  'occasion',
  'instructions',
  'img',
  'notes',
  'active',
];

const RECIPE_ITEMS_HEADERS = [
  'recipeId',
  'itemId',
  'quantity',
  'unit',
  'requirement',
  'groupId',
  'groupRule',
  'notes',
];

const SHEET_SCHEMAS = [
  { name: ITEMS_SHEET_NAME, headers: ITEMS_HEADERS },
  { name: INVENTORY_SHEET_NAME, headers: INVENTORY_HEADERS },
  { name: ITEM_PRICES_SHEET_NAME, headers: ITEM_PRICES_HEADERS },
  { name: RECIPES_SHEET_NAME, headers: RECIPES_HEADERS },
  { name: RECIPE_ITEMS_SHEET_NAME, headers: RECIPE_ITEMS_HEADERS },
];

const ITEM_KINDS = ['ingredient', 'tool', 'supply', 'prep'];
const REQUIREMENTS = ['required', 'optional', 'base'];
const GROUP_RULES = ['one_of'];
const NON_PURCHASABLE_ITEM_KINDS = ['prep'];

function doGet(e) {
  return routeRequest('GET', e);
}

function doPost(e) {
  return routeRequest('POST', e);
}

function routeRequest(method, e) {
  let action = '';
  let payload = {};

  try {
    if (method === 'POST') {
      const parsedBody = parsePostBody(e);
      if (parsedBody.error) {
        return jsonResponse(false, null, [parsedBody.error], { action: '' });
      }

      action = parsedBody.action;
      payload = parsedBody.payload || {};
    } else {
      action = parseString((e && e.parameter && e.parameter.action) || '');
    }

    if (!action) {
      return jsonResponse(false, null, [createIssue({
        severity: 'error',
        code: 'missing_action',
        message: 'Falta el parámetro action.',
      })], { action });
    }

    return handleAction(method, action, payload);
  } catch (error) {
    return jsonResponse(false, null, [createIssue({
      severity: 'error',
      code: 'internal_error',
      message: 'Ocurrió un error inesperado en Apps Script.',
    })], {
      action,
      debug: DEBUG_MODE ? String(error && error.stack ? error.stack : error) : undefined,
    });
  }
}

function handleAction(method, action, payload) {
  const readActions = [
    'migrateSchema',
    'getItems',
    'getInventory',
    'getItemPrices',
    'getRecipes',
    'getRecipeItems',
    'getAvailableRecipes',
    'getShoppingListCandidates',
  ];

  const writeActions = [
    'updateInventoryItem',
    'cookRecipe',
    'addItem',
    'updateItem',
    'upsertItemPrice',
    'addRecipe',
    'addRecipeItem',
  ];

  if (method === 'GET' && readActions.indexOf(action) === -1) {
    return unknownAction(action);
  }

  if (method === 'POST' && writeActions.indexOf(action) === -1) {
    return unknownAction(action);
  }

  if (!isSpreadsheetConfigured()) {
    return jsonResponse(false, null, [createIssue({
      severity: 'error',
      code: 'missing_spreadsheet_id',
      message: 'Falta la propiedad SPREADSHEET_ID en la configuración del proyecto de Apps Script.',
    })], { action });
  }

  const spreadsheet = getSpreadsheet();

  // Only migrateSchema creates tabs or columns. Reads and saves report a broken sheet instead of changing it.
  if (action === 'migrateSchema') {
    return withScriptLock(action, function () {
      const schemaResult = ensureSchema(spreadsheet);
      return jsonResponse(!hasBlockingErrors(schemaResult.errors), schemaResult, schemaResult.errors, {
        action,
      });
    });
  }

  if (writeActions.indexOf(action) !== -1) {
    return withScriptLock(action, function () {
      return handleWriteAction(spreadsheet, action, payload);
    });
  }

  return handleReadAction(spreadsheet, action);
}

function handleWriteAction(spreadsheet, action, payload) {
  if (action === 'updateInventoryItem') {
    return updateInventoryItem(spreadsheet, payload, action);
  }

  if (action === 'cookRecipe') {
    return cookRecipe(spreadsheet, payload, action);
  }

  if (action === 'addItem') {
    return addItem(spreadsheet, payload, action);
  }

  if (action === 'updateItem') {
    return updateItem(spreadsheet, payload, action);
  }

  if (action === 'upsertItemPrice') {
    return upsertItemPrice(spreadsheet, payload, action);
  }

  if (action === 'addRecipe') {
    return addRecipe(spreadsheet, payload, action);
  }

  if (action === 'addRecipeItem') {
    return addRecipeItem(spreadsheet, payload, action);
  }

  return unknownAction(action);
}

function handleReadAction(spreadsheet, action) {

  if (action === 'getItemPrices') {
    const itemsResult = readItems(spreadsheet);
    const itemPricesResult = readItemPrices(spreadsheet);
    const errors = []
      .concat(itemsResult.errors)
      .concat(itemPricesResult.errors)
      .concat(validateItemPrices(itemPricesResult.rows, itemsResult.rows));

    return jsonResponse(true, { itemPrices: itemPricesResult.rows }, errors, { action });
  }

  const model = readModel(spreadsheet);

  if (action === 'getItems') {
    return jsonResponse(true, { items: model.items }, model.errors, { action });
  }

  if (action === 'getInventory') {
    return jsonResponse(true, { inventory: model.inventory }, model.errors, { action });
  }

  if (action === 'getRecipes') {
    return jsonResponse(true, { recipes: model.recipes }, model.errors, { action });
  }

  if (action === 'getRecipeItems') {
    return jsonResponse(true, { recipeItems: model.recipeItems }, model.errors, { action });
  }

  if (action === 'getAvailableRecipes') {
    const availableRecipes = buildAvailableRecipes(model);
    return jsonResponse(true, { availableRecipes }, model.errors, { action });
  }

  if (action === 'getShoppingListCandidates') {
    const availableRecipes = buildAvailableRecipes(model);
    const candidates = buildShoppingListCandidates(model, availableRecipes);
    return jsonResponse(true, { candidates }, model.errors, { action });
  }

  return unknownAction(action);
}

const LOCK_WAIT_MS = 20000;

// Saves run one at a time: the lock covers the reads a save makes and its writes, and the writes reach the
// sheet before another save can read it.
function withScriptLock(action, work) {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(LOCK_WAIT_MS)) {
    return jsonResponse(false, null, [createIssue({
      severity: 'error',
      code: 'busy',
      message: 'La planilla está ocupada con otro guardado. Probá de nuevo en unos segundos.',
    })], { action });
  }

  try {
    return work();
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

function unknownAction(action) {
  return jsonResponse(false, null, [createIssue({
    severity: 'error',
    code: 'unknown_action',
    message: 'Acción no soportada: ' + action + '.',
  })], { action });
}

function jsonResponse(ok, data, errors, meta) {
  const safeErrors = Array.isArray(errors) ? errors : [];
  const safeMeta = meta || {};
  const output = {
    ok: ok,
    data: data,
    errors: safeErrors,
    meta: Object.assign({}, safeMeta, {
      timestamp: new Date().toISOString(),
      hasWarnings: hasWarnings(safeErrors),
    }),
  };

  return ContentService
    .createTextOutput(JSON.stringify(output))
    .setMimeType(ContentService.MimeType.JSON);
}

function createIssue(options) {
  const issue = {
    severity: options.severity || 'error',
    code: options.code,
    message: options.message,
  };

  if (options.tab) issue.tab = options.tab;
  if (options.row) issue.row = options.row;
  if (options.id) issue.id = options.id;
  if (options.field) issue.field = options.field;

  return issue;
}

function hasBlockingErrors(errors) {
  return (errors || []).some(function (error) {
    return error.severity === 'error';
  });
}

// A badly written optional cell does not hide its row: the default is used and the problem becomes a warning.
function pushSoftIssues(target, issues) {
  issues.forEach(function (issue) {
    target.push(Object.assign({}, issue, {
      severity: 'warning',
      message: issue.message + ' Se usó el valor por defecto.',
    }));
  });
}

const SHEET_LEVEL_ISSUE_CODES = ['missing_sheet', 'missing_required_header', 'duplicate_header'];

// What stops a save: a broken sheet, or an error in the rows the save touches. Problems elsewhere do not.
function blockingErrorsFor(errors, ids) {
  return (errors || []).filter(function (issue) {
    if (issue.severity !== 'error') return false;
    if (SHEET_LEVEL_ISSUE_CODES.indexOf(issue.code) !== -1) return true;
    const issueId = parseString(issue.id);
    return Boolean(issueId) && ids.some(function (id) {
      return Boolean(id) && (issueId === id || issueId.indexOf(id + ':') === 0);
    });
  });
}

function hasWarnings(errors) {
  return (errors || []).some(function (error) {
    return error.severity === 'warning';
  });
}

function parsePostBody(e) {
  const contents = e && e.postData && e.postData.contents;

  if (!contents) {
    return {
      error: createIssue({
        severity: 'error',
        code: 'invalid_json',
        message: 'El body POST está vacío.',
      }),
    };
  }

  let body;

  try {
    body = JSON.parse(contents);
  } catch (error) {
    return {
      error: createIssue({
        severity: 'error',
        code: 'invalid_json',
        message: 'El body POST debe ser JSON válido.',
      }),
    };
  }

  const action = parseString(body.action);

  if (!action) {
    return {
      error: createIssue({
        severity: 'error',
        code: 'missing_action',
        message: 'Falta action en el body POST.',
      }),
    };
  }

  return {
    action: action,
    payload: isObject(body.payload) ? body.payload : {},
  };
}

function getSpreadsheetId() {
  return String(PropertiesService.getScriptProperties().getProperty(SPREADSHEET_ID_PROPERTY) || '').trim();
}

function getSpreadsheet() {
  return SpreadsheetApp.openById(getSpreadsheetId());
}

function isSpreadsheetConfigured() {
  return Boolean(getSpreadsheetId());
}

function ensureSchema(spreadsheet) {
  const createdTabs = [];
  const addedHeaders = {};
  let errors = [];

  SHEET_SCHEMAS.forEach(function (schema) {
    let sheet = spreadsheet.getSheetByName(schema.name);

    if (!sheet) {
      sheet = spreadsheet.insertSheet(schema.name);
      sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
      createdTabs.push(schema.name);
      return;
    }

    const lastColumn = sheet.getLastColumn();

    if (lastColumn === 0) {
      sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
      addedHeaders[schema.name] = schema.headers.slice();
      return;
    }

    const headerValues = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
    const headerState = buildHeaderState(headerValues, schema.name);
    errors = errors.concat(headerState.errors);

    const missingHeaders = schema.headers.filter(function (header) {
      return !headerState.byNormalized[normalizeHeader(header)];
    });

    if (missingHeaders.length > 0) {
      sheet.getRange(1, lastColumn + 1, 1, missingHeaders.length).setValues([missingHeaders]);
      addedHeaders[schema.name] = missingHeaders;
    }
  });

  return {
    createdTabs: createdTabs,
    addedHeaders: addedHeaders,
    errors: errors,
  };
}

function getSheetContext(spreadsheet, sheetName, expectedHeaders) {
  const sheet = spreadsheet.getSheetByName(sheetName);

  if (!sheet) {
    return {
      sheet: null,
      headerMap: {},
      errors: [createIssue({
        tab: sheetName,
        severity: 'error',
        code: 'missing_sheet',
        message: 'Falta la tab ' + sheetName + '.',
      })],
    };
  }

  const lastColumn = sheet.getLastColumn();

  if (lastColumn === 0) {
    return {
      sheet: sheet,
      headerMap: {},
      errors: expectedHeaders.map(function (header) {
        return createIssue({
          tab: sheetName,
          field: header,
          severity: 'error',
          code: 'missing_required_header',
          message: 'Falta el header ' + header + ' en ' + sheetName + '.',
        });
      }),
    };
  }

  const headerValues = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const headerState = buildHeaderState(headerValues, sheetName);
  const errors = headerState.errors.slice();
  const headerMap = {};

  expectedHeaders.forEach(function (header) {
    const column = headerState.byNormalized[normalizeHeader(header)];

    if (!column) {
      errors.push(createIssue({
        tab: sheetName,
        field: header,
        severity: 'error',
        code: 'missing_required_header',
        message: 'Falta el header ' + header + ' en ' + sheetName + '.',
      }));
    } else {
      headerMap[header] = column;
    }
  });

  return {
    sheet: sheet,
    headerMap: headerMap,
    errors: errors,
  };
}

function buildHeaderState(headerValues, sheetName) {
  const byNormalized = {};
  const errors = [];

  headerValues.forEach(function (headerValue, index) {
    const rawHeader = parseString(headerValue);

    if (!rawHeader) {
      return;
    }

    const normalized = normalizeHeader(rawHeader);

    if (byNormalized[normalized]) {
      errors.push(createIssue({
        tab: sheetName,
        field: rawHeader,
        severity: 'error',
        code: 'duplicate_header',
        message: 'Header duplicado o ambiguo en ' + sheetName + ': ' + rawHeader + '.',
      }));
      return;
    }

    byNormalized[normalized] = index + 1;
  });

  return {
    byNormalized: byNormalized,
    errors: errors,
  };
}

function normalizeHeader(header) {
  return parseString(header).toLowerCase().replace(/\s+/g, '');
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
      img: parseString(rawRow.img),
      market: parseList(rawRow.market),
      storage: parseString(rawRow.storage),
      diet: parseList(rawRow.diet),
      taste: parseList(rawRow.taste),
      base: parseBoolean(rawRow.base, false, ITEMS_SHEET_NAME, rowNumber, 'base', fieldIssues),
      low: parseNumber(rawRow.low, 0, ITEMS_SHEET_NAME, rowNumber, 'low', fieldIssues),
      notes: parseString(rawRow.notes),
      active: parseBoolean(rawRow.active, true, ITEMS_SHEET_NAME, rowNumber, 'active', fieldIssues),
    };

    requireFields(item, ['id', 'name', 'kind', 'cat', 'unit'], ITEMS_SHEET_NAME, rowNumber, rowErrors);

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

    return { row: item, errors: rowErrors };
  });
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
      notes: parseString(rawRow.notes),
      updatedAt: parseDateString(rawRow.updatedAt),
      active: parseBoolean(rawRow.active, true, INVENTORY_SHEET_NAME, rowNumber, 'active', fieldIssues),
    };

    requireFields(inventoryItem, ['itemId'], INVENTORY_SHEET_NAME, rowNumber, rowErrors);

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

    return { row: inventoryItem, errors: rowErrors };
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
      currency: parseString(rawRow.currency) || 'ARS',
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

    return { row: itemPrice, errors: rowErrors };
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
      occasion: parseString(rawRow.occasion),
      instructions: parseString(rawRow.instructions),
      img: parseString(rawRow.img),
      notes: parseString(rawRow.notes),
      active: parseBoolean(rawRow.active, true, RECIPES_SHEET_NAME, rowNumber, 'active', fieldIssues),
    };

    requireFields(recipe, ['id', 'name'], RECIPES_SHEET_NAME, rowNumber, rowErrors);

    pushSoftIssues(rowErrors, fieldIssues);

    return { row: recipe, errors: rowErrors };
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
      unit: parseString(rawRow.unit),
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
        message: 'groupRule debe ser one_of.',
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

    if (recipeItem.groupId && recipeItem.requirement !== 'required') {
      rowErrors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        row: rowNumber,
        id: recipeItem.recipeId + ':' + recipeItem.itemId,
        field: 'requirement',
        severity: 'error',
        code: 'invalid_group_requirement',
        message: 'Para el MVP, los grupos alternativos solo aceptan requirement=required.',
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

    return { row: recipeItem, errors: rowErrors };
  });
}

function readRows(context, headers, mapper) {
  const sheet = context.sheet;
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  const rows = [];
  let errors = context.errors.slice();

  if (lastRow < 2) {
    return { rows: rows, errors: errors };
  }

  const values = sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();

  values.forEach(function (valuesRow, index) {
    if (isEmptyRow(valuesRow)) {
      return;
    }

    const rawRow = {};

    headers.forEach(function (header) {
      const column = context.headerMap[header];
      rawRow[header] = column ? valuesRow[column - 1] : '';
    });

    const rowNumber = index + 2;
    const mapped = mapper(rawRow, rowNumber);

    errors = errors.concat(mapped.errors);

    if (!hasBlockingErrors(mapped.errors)) {
      rows.push(mapped.row);
    }
  });

  return { rows: rows, errors: errors };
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
  const recipeItemGroupCounts = {};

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

    if (!item.active) {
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

    if (!recipe) {
      errors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        id: key,
        field: 'recipeId',
        severity: 'error',
        code: 'broken_reference',
        message: 'RecipeItems.recipeId no existe en Recipes: ' + recipeItem.recipeId + '.',
      }));
    } else if (!recipe.active) {
      errors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        id: key,
        field: 'recipeId',
        severity: 'warning',
        code: 'inactive_reference',
        message: 'RecipeItems referencia una receta inactiva: ' + recipeItem.recipeId + '.',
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
    } else if (!item.active) {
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

    if (recipeItem.groupId) {
      const groupKey = recipeItem.recipeId + '::' + recipeItem.groupId;
      recipeItemGroupCounts[groupKey] = (recipeItemGroupCounts[groupKey] || 0) + 1;
    }
  });

  Object.keys(recipeItemGroupCounts).forEach(function (groupKey) {
    if (recipeItemGroupCounts[groupKey] < 2) {
      errors.push(createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        id: groupKey,
        field: 'groupId',
        severity: 'warning',
        code: 'alternative_group_single_option',
        message: 'El grupo alternativo ' + groupKey + ' tiene una sola opcion.',
      }));
    }
  });

  return errors;
}

function buildAvailableRecipes(model) {
  const itemById = indexBy(model.items, 'id');
  const inventoryByItemId = indexActiveInventory(model.inventory);
  const recipeItemsByRecipeId = groupBy(model.recipeItems, 'recipeId');

  return model.recipes.map(function (recipe) {
    if (!recipe.active) {
      return createUnavailableRecipe(recipe, 'recipe_inactive', 'La receta está inactiva.');
    }

    const recipeItems = recipeItemsByRecipeId[recipe.id] || [];

    if (recipeItems.length === 0) {
      return createUnavailableRecipe(recipe, 'recipe_without_items', 'La receta no tiene RecipeItems.');
    }

    const result = {
      recipe: recipe,
      availabilityState: 'available',
      missingRequiredItems: [],
      missingOptionalItems: [],
      missingBaseItems: [],
      missingTools: [],
      supplyWarnings: [],
      lowStockWarnings: [],
      alternativeGroups: [],
      missingAlternativeGroups: [],
      dataErrors: [],
    };

    const splitRecipeItems = splitRecipeItemsByGroup(recipeItems);

    splitRecipeItems.ungrouped.forEach(function (recipeItem) {
      applyRecipeItemAvailability(recipeItem, itemById, inventoryByItemId, result);
    });

    Object.keys(splitRecipeItems.grouped).forEach(function (groupId) {
      applyAlternativeGroupAvailability(
        groupId,
        splitRecipeItems.grouped[groupId],
        itemById,
        inventoryByItemId,
        result
      );
    });

    result.availabilityState = resolveAvailabilityState(result);

    return result;
  });
}

function splitRecipeItemsByGroup(recipeItems) {
  const ungrouped = [];
  const grouped = {};

  recipeItems.forEach(function (recipeItem) {
    if (!recipeItem.groupId) {
      ungrouped.push(recipeItem);
      return;
    }

    if (!grouped[recipeItem.groupId]) {
      grouped[recipeItem.groupId] = [];
    }

    grouped[recipeItem.groupId].push(recipeItem);
  });

  return {
    ungrouped: ungrouped,
    grouped: grouped,
  };
}

function applyRecipeItemAvailability(recipeItem, itemById, inventoryByItemId, result) {
  const evaluation = evaluateRecipeItemAvailability(recipeItem, itemById, inventoryByItemId);

  if (evaluation.dataError) {
    result.dataErrors.push(evaluation.dataError);
    return;
  }

  if (evaluation.lowStockWarning) {
    result.lowStockWarnings.push(evaluation.lowStockWarning);
  }

  const availabilityItem = evaluation.availabilityItem;
  const itemKind = availabilityItem.kind;

  if (itemKind === 'supply') {
    if (!evaluation.isAvailable) {
      result.supplyWarnings.push(availabilityItem);
    }
    return;
  }

  if (itemKind === 'tool') {
    if (recipeItem.requirement === 'required' && !evaluation.isAvailable) {
      result.missingTools.push(availabilityItem);
    } else if (recipeItem.requirement !== 'required' && !evaluation.isAvailable) {
      result.missingOptionalItems.push(availabilityItem);
    }
    return;
  }

  if (!evaluation.isAvailable) {
    if (recipeItem.requirement === 'optional') {
      result.missingOptionalItems.push(availabilityItem);
    } else if (recipeItem.requirement === 'base') {
      result.missingBaseItems.push(availabilityItem);
    } else {
      result.missingRequiredItems.push(availabilityItem);
    }
  }
}

function applyAlternativeGroupAvailability(groupId, recipeItems, itemById, inventoryByItemId, result) {
  const groupResult = {
    groupId: groupId,
    groupRule: 'one_of',
    requirement: 'required',
    availableOptions: [],
    missingOptions: [],
  };

  recipeItems.forEach(function (recipeItem) {
    const evaluation = evaluateRecipeItemAvailability(recipeItem, itemById, inventoryByItemId);

    if (evaluation.dataError) {
      result.dataErrors.push(evaluation.dataError);
      return;
    }

    if (evaluation.lowStockWarning) {
      result.lowStockWarnings.push(evaluation.lowStockWarning);
    }

    if (evaluation.isAvailable) {
      groupResult.availableOptions.push(evaluation.availabilityItem);
    } else {
      groupResult.missingOptions.push(evaluation.availabilityItem);
    }
  });

  if (groupResult.availableOptions.length > 0) {
    result.alternativeGroups.push(groupResult);
    return;
  }

  result.missingAlternativeGroups.push(groupResult);
}

function evaluateRecipeItemAvailability(recipeItem, itemById, inventoryByItemId) {
  const item = itemById[recipeItem.itemId];

  if (!item || !item.active) {
    return {
      dataError: createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        id: recipeItem.recipeId + ':' + recipeItem.itemId,
        field: 'itemId',
        severity: 'error',
        code: 'broken_reference',
        message: 'La receta referencia un item inexistente o inactivo: ' + recipeItem.itemId + '.',
      }),
    };
  }

  const inventoryItem = inventoryByItemId[item.id];
  const requiredQuantity = recipeItem.quantity === null ? defaultQuantityForItem(item) : recipeItem.quantity;
  const availableQuantity = inventoryItem ? inventoryItem.quantity : 0;
  const unit = recipeItem.unit || item.unit;
  const recipeUnit = recipeItem.unit || item.unit;
  const availabilityItem = {
    itemId: item.id,
    name: item.name,
    kind: item.kind,
    requiredQuantity: requiredQuantity,
    availableQuantity: availableQuantity,
    unit: unit,
    requirement: recipeItem.requirement,
    base: item.base,
  };

  if ((item.kind === 'ingredient' || item.kind === 'prep') && recipeUnit !== item.unit && inventoryItem) {
    return {
      availabilityItem: availabilityItem,
      dataError: createIssue({
        tab: RECIPE_ITEMS_SHEET_NAME,
        id: recipeItem.recipeId + ':' + recipeItem.itemId,
        field: 'unit',
        severity: 'error',
        code: 'unit_mismatch',
        message: 'La unidad de receta no coincide con la unidad del item para ' + item.name + '.',
      }),
    };
  }

  const lowStockWarning = inventoryItem
    && isLowStockApplicableItem(item)
    && typeof item.low === 'number'
    && inventoryItem.quantity <= item.low
    ? availabilityItem
    : null;

  if (item.kind === 'supply') {
    return {
      availabilityItem: availabilityItem,
      lowStockWarning: lowStockWarning,
      isAvailable: Boolean(inventoryItem && availableQuantity >= requiredQuantity),
    };
  }

  if (item.kind === 'tool') {
    return {
      availabilityItem: availabilityItem,
      lowStockWarning: lowStockWarning,
      isAvailable: Boolean(inventoryItem && availableQuantity >= 1),
    };
  }

  return {
    availabilityItem: availabilityItem,
    lowStockWarning: lowStockWarning,
    isAvailable: Boolean(inventoryItem && availableQuantity >= requiredQuantity),
  };
}

function resolveAvailabilityState(result) {
  if (result.dataErrors.length > 0) {
    return 'unavailable';
  }

  if (result.missingTools.length > 0) {
    return 'blocked';
  }

  const missingBlockingCount = result.missingRequiredItems.length
    + result.missingBaseItems.length
    + result.missingAlternativeGroups.length;

  if (missingBlockingCount === 0 && result.missingOptionalItems.length > 0) {
    return 'missing_optional_only';
  }

  if (missingBlockingCount === 0) {
    return 'available';
  }

  if (
    result.missingRequiredItems.length === 1
    && result.missingBaseItems.length === 0
    && result.missingAlternativeGroups.length === 0
  ) {
    return 'missing_few';
  }

  if (
    result.missingRequiredItems.length === 0
    && result.missingBaseItems.length === 1
    && result.missingAlternativeGroups.length === 0
  ) {
    return 'missing_base_only';
  }

  if (
    result.missingRequiredItems.length === 0
    && result.missingBaseItems.length === 0
    && result.missingAlternativeGroups.length === 1
  ) {
    return 'missing_few';
  }

  return 'blocked';
}

function createUnavailableRecipe(recipe, code, message) {
  return {
    recipe: recipe,
    availabilityState: 'unavailable',
    missingRequiredItems: [],
    missingOptionalItems: [],
    missingBaseItems: [],
    missingTools: [],
    supplyWarnings: [],
    lowStockWarnings: [],
    alternativeGroups: [],
    missingAlternativeGroups: [],
    dataErrors: [createIssue({
      severity: 'error',
      code: code,
      message: message,
    })],
  };
}

function buildShoppingListCandidates(model, availableRecipes) {
  const itemById = indexBy(model.items, 'id');
  const candidatesById = {};

  model.inventory.forEach(function (inventoryItem) {
    const item = itemById[inventoryItem.itemId];
    if (
      !item ||
      !item.active ||
      !inventoryItem.active ||
      !isLowStockApplicableItem(item)
    ) return;

    if (inventoryItem.quantity <= item.low) {
      candidatesById[item.id] = {
        itemId: item.id,
        name: item.name,
        reason: inventoryItem.quantity === 0 ? 'missing' : 'low_stock',
        quantity: inventoryItem.quantity,
        unit: item.unit,
      };
    }
  });

  availableRecipes.forEach(function (availableRecipe) {
    []
      .concat(availableRecipe.missingRequiredItems)
      .concat(availableRecipe.missingBaseItems)
      .concat(availableRecipe.supplyWarnings)
      .concat(flattenAlternativeGroupOptions(availableRecipe.missingAlternativeGroups))
      .forEach(function (missingItem) {
        if (!candidatesById[missingItem.itemId]) {
          candidatesById[missingItem.itemId] = {
            itemId: missingItem.itemId,
            name: missingItem.name,
            reason: 'recipe_missing',
            quantity: 0,
            unit: missingItem.unit,
          };
        }
      });
  });

  return Object.keys(candidatesById).map(function (itemId) {
    return candidatesById[itemId];
  });
}

function flattenAlternativeGroupOptions(groups) {
  let options = [];

  (groups || []).forEach(function (group) {
    options = options.concat(group.missingOptions || []);
  });

  return options;
}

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
    return jsonResponse(false, { recipeId: recipeId, inventory: [], lowStockWarnings: [] }, errors, { action });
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

function indexActiveInventoryRows(sheet, headerMap) {
  const rowByItemId = {};
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) return rowByItemId;

  sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getValues().forEach(function (row, index) {
    const itemId = parseString(row[headerMap.itemId - 1]);
    const active = parseBoolean(row[headerMap.active - 1], true, INVENTORY_SHEET_NAME, index + 2, 'active', []);

    if (itemId && active && !rowByItemId[itemId]) {
      rowByItemId[itemId] = index + 2;
    }
  });

  return rowByItemId;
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
  };
  requireFields(item, ['id', 'name', 'kind', 'cat', 'unit'], ITEMS_SHEET_NAME, null, errors);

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

function addRecipe(spreadsheet, payload, action) {
  const errors = [];
  const recipe = {
    id: parseString(payload.id),
    name: parseString(payload.name),
    description: parseString(payload.description),
    servings: parseOptionalNumber(payload.servings, RECIPES_SHEET_NAME, 'servings', errors),
    time: parseOptionalNumber(payload.time, RECIPES_SHEET_NAME, 'time', errors),
    difficulty: parseString(payload.difficulty),
    meal: parseList(payload.meal),
    occasion: parseString(payload.occasion),
    instructions: parseString(payload.instructions),
    img: parseString(payload.img),
    notes: parseString(payload.notes),
    active: typeof payload.active === 'boolean' ? payload.active : true,
  };
  requireFields(recipe, ['id', 'name'], RECIPES_SHEET_NAME, null, errors);

  const existing = indexBy(readRecipes(spreadsheet).rows, 'id');
  if (existing[recipe.id]) {
    errors.push(createIssue({
      tab: RECIPES_SHEET_NAME,
      id: recipe.id,
      severity: 'error',
      code: 'duplicate_id',
      message: 'Ya existe una receta con id ' + recipe.id + '.',
    }));
  }

  if (hasBlockingErrors(errors)) return jsonResponse(false, { recipe: null }, errors, { action });

  const context = getSheetContext(spreadsheet, RECIPES_SHEET_NAME, RECIPES_HEADERS);
  appendObjectRow(context.sheet, context.headerMap, recipe);

  return jsonResponse(true, { recipe: recipe }, [], { action });
}

function addRecipeItem(spreadsheet, payload, action) {
  const errors = [];
  const recipeItem = {
    recipeId: parseString(payload.recipeId),
    itemId: parseString(payload.itemId),
    quantity: parseOptionalNumber(payload.quantity, RECIPE_ITEMS_SHEET_NAME, 'quantity', errors),
    unit: parseString(payload.unit),
    requirement: parseString(payload.requirement) || 'required',
    groupId: parseString(payload.groupId),
    groupRule: parseString(payload.groupRule),
    notes: parseString(payload.notes),
  };

  if (recipeItem.groupId && !recipeItem.groupRule) {
    recipeItem.groupRule = 'one_of';
  }

  requireFields(recipeItem, ['recipeId', 'itemId'], RECIPE_ITEMS_SHEET_NAME, null, errors);

  if (typeof recipeItem.quantity === 'number' && recipeItem.quantity < 0) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeItem.recipeId + ':' + recipeItem.itemId,
      field: 'quantity',
      severity: 'error',
      code: 'invalid_number',
      message: 'quantity no puede ser negativo.',
    }));
  }

  if (REQUIREMENTS.indexOf(recipeItem.requirement) === -1) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeItem.recipeId + ':' + recipeItem.itemId,
      field: 'requirement',
      severity: 'error',
      code: 'invalid_enum',
      message: 'requirement debe ser required, optional o base.',
    }));
  }

  if (recipeItem.groupRule && GROUP_RULES.indexOf(recipeItem.groupRule) === -1) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeItem.recipeId + ':' + recipeItem.itemId,
      field: 'groupRule',
      severity: 'error',
      code: 'invalid_enum',
      message: 'groupRule debe ser one_of.',
    }));
  }

  if (!recipeItem.groupId && recipeItem.groupRule) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeItem.recipeId + ':' + recipeItem.itemId,
      field: 'groupId',
      severity: 'error',
      code: 'missing_required_field',
      message: 'groupId es requerido cuando groupRule tiene valor.',
    }));
  }

  if (recipeItem.groupId && recipeItem.requirement !== 'required') {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeItem.recipeId + ':' + recipeItem.itemId,
      field: 'requirement',
      severity: 'error',
      code: 'invalid_group_requirement',
      message: 'Para el MVP, los grupos alternativos solo aceptan requirement=required.',
    }));
  }

  const model = readModel(spreadsheet);
  const itemById = indexBy(model.items, 'id');
  const recipeById = indexBy(model.recipes, 'id');

  if (!recipeById[recipeItem.recipeId]) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      field: 'recipeId',
      severity: 'error',
      code: 'broken_reference',
      message: 'recipeId no existe: ' + recipeItem.recipeId + '.',
    }));
  }

  if (!itemById[recipeItem.itemId]) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      field: 'itemId',
      severity: 'error',
      code: 'broken_reference',
      message: 'itemId no existe: ' + recipeItem.itemId + '.',
    }));
  }

  const item = itemById[recipeItem.itemId];

  if (item && !recipeItem.unit) {
    recipeItem.unit = item.unit;
  }

  if (item && (item.kind === 'ingredient' || item.kind === 'prep') && recipeItem.unit !== item.unit) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeItem.recipeId + ':' + recipeItem.itemId,
      field: 'unit',
      severity: 'error',
      code: 'unit_mismatch',
      message: 'La unidad tiene que ser la del alimento (' + item.unit + ').',
    }));
  }

  const alreadyThere = model.recipeItems.some(function (row) {
    return row.recipeId === recipeItem.recipeId && row.itemId === recipeItem.itemId;
  });

  if (alreadyThere) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeItem.recipeId + ':' + recipeItem.itemId,
      severity: 'error',
      code: 'duplicate_relation',
      message: 'La receta ya tiene ' + recipeItem.itemId + '.',
    }));
  }

  if (hasBlockingErrors(errors)) return jsonResponse(false, { recipeItem: null }, errors, { action });

  const context = getSheetContext(spreadsheet, RECIPE_ITEMS_SHEET_NAME, RECIPE_ITEMS_HEADERS);
  appendObjectRow(context.sheet, context.headerMap, recipeItem);

  return jsonResponse(true, { recipeItem: recipeItem }, [], { action });
}

function findInventoryRows(sheet, headerMap, itemId, activeOnly) {
  const rows = [];
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();

  if (lastRow < 2) return rows;

  const values = sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();

  values.forEach(function (row, index) {
    const currentItemId = parseString(row[headerMap.itemId - 1]);
    const active = parseBoolean(row[headerMap.active - 1], true, INVENTORY_SHEET_NAME, index + 2, 'active', []);

    if (currentItemId === itemId && (!activeOnly || active)) {
      rows.push(index + 2);
    }
  });

  return rows;
}

function findItemRows(sheet, headerMap, itemId) {
  const rows = [];
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();

  if (lastRow < 2) return rows;

  const values = sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();

  values.forEach(function (row, index) {
    const currentItemId = parseString(row[headerMap.id - 1]);

    if (currentItemId === itemId) {
      rows.push(index + 2);
    }
  });

  return rows;
}

function replaceItemIdReferences(spreadsheet, previousItemId, nextItemId) {
  replaceSheetFieldValue(spreadsheet, INVENTORY_SHEET_NAME, INVENTORY_HEADERS, 'itemId', previousItemId, nextItemId);
  replaceSheetFieldValue(spreadsheet, ITEM_PRICES_SHEET_NAME, ITEM_PRICES_HEADERS, 'itemId', previousItemId, nextItemId);
  replaceSheetFieldValue(spreadsheet, RECIPE_ITEMS_SHEET_NAME, RECIPE_ITEMS_HEADERS, 'itemId', previousItemId, nextItemId);
}

function replaceSheetFieldValue(spreadsheet, sheetName, headers, field, previousValue, nextValue) {
  const context = getSheetContext(spreadsheet, sheetName, headers);

  if (!context.sheet || !context.headerMap[field]) {
    return;
  }

  const lastRow = context.sheet.getLastRow();

  if (lastRow < 2) {
    return;
  }

  const columnRange = context.sheet.getRange(2, context.headerMap[field], lastRow - 1, 1);
  const values = columnRange.getValues();
  let changed = false;

  values.forEach(function (row) {
    if (parseString(row[0]) === previousValue) {
      row[0] = nextValue;
      changed = true;
    }
  });

  if (changed) {
    columnRange.setValues(values);
  }
}

function findItemPriceRows(sheet, headerMap, itemId, market, activeOnly) {
  const rows = [];
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  const targetKey = createItemPriceLookupKey(itemId, market);

  if (lastRow < 2) return rows;

  const values = sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();

  values.forEach(function (row, index) {
    const currentItemId = parseString(row[headerMap.itemId - 1]);
    const currentMarket = parseString(row[headerMap.market - 1]);
    const active = parseBoolean(row[headerMap.active - 1], true, ITEM_PRICES_SHEET_NAME, index + 2, 'active', []);
    const currentKey = createItemPriceLookupKey(currentItemId, currentMarket);

    if (currentKey === targetKey && (!activeOnly || active)) {
      rows.push(index + 2);
    }
  });

  return rows;
}

function createItemPriceLookupKey(itemId, market) {
  return parseString(itemId).toLowerCase() + '::' + parseString(market).toLowerCase();
}

// Reads the row once, changes only the given fields and writes it back in one call. The data tabs hold no
// formulas, so writing the untouched cells back keeps them as they were (dates stay dates).
function writeObjectToRow(sheet, headerMap, rowNumber, objectValue) {
  const range = sheet.getRange(rowNumber, 1, 1, sheet.getLastColumn());
  const row = range.getValues()[0];

  Object.keys(objectValue).forEach(function (field) {
    if (!headerMap[field]) return;
    row[headerMap[field] - 1] = formatCellValue(objectValue[field]);
  });

  range.setValues([row]);
  return rowToObject(row, headerMap);
}

function readRowObject(sheet, headerMap, rowNumber) {
  return rowToObject(sheet.getRange(rowNumber, 1, 1, sheet.getLastColumn()).getValues()[0], headerMap);
}

function rowToObject(row, headerMap) {
  const object = {};

  Object.keys(headerMap).forEach(function (field) {
    object[field] = row[headerMap[field] - 1];
  });

  return object;
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object || {}, key);
}

function roundQuantity(value) {
  return Math.round(value * 1000) / 1000;
}

function appendObjectRow(sheet, headerMap, objectValue) {
  const lastColumn = sheet.getLastColumn();
  const row = new Array(lastColumn).fill('');

  Object.keys(objectValue).forEach(function (field) {
    if (!headerMap[field]) return;
    row[headerMap[field] - 1] = formatCellValue(objectValue[field]);
  });

  sheet.appendRow(row);
}

function formatCellValue(value) {
  if (Array.isArray(value)) return value.join(', ');
  if (value === null || typeof value === 'undefined') return '';
  return value;
}

function requireFields(row, fields, tab, rowNumber, errors) {
  fields.forEach(function (field) {
    if (!parseString(row[field])) {
      errors.push(createIssue({
        tab: tab,
        row: rowNumber,
        id: row.id || row.itemId || row.recipeId,
        field: field,
        severity: 'error',
        code: 'missing_required_field',
        message: 'Falta el campo requerido ' + field + '.',
      }));
    }
  });
}

function parseString(value) {
  if (value === null || typeof value === 'undefined') return '';
  return String(value).trim();
}

function parseList(value) {
  if (Array.isArray(value)) {
    return value.map(parseString).filter(Boolean);
  }

  return parseString(value)
    .split(',')
    .map(function (part) {
      return part.trim();
    })
    .filter(Boolean);
}

function parseBoolean(value, defaultValue, tab, rowNumber, field, errors) {
  if (value === null || typeof value === 'undefined' || value === '') {
    return defaultValue;
  }

  if (typeof value === 'boolean') {
    return value;
  }

  const normalized = parseString(value).toLowerCase();

  if (['true', '1', 'yes', 'si', 'sí', 'x'].indexOf(normalized) !== -1) {
    return true;
  }

  if (['false', '0', 'no'].indexOf(normalized) !== -1) {
    return false;
  }

  errors.push(createIssue({
    tab: tab,
    row: rowNumber,
    field: field,
    severity: 'error',
    code: 'invalid_boolean',
    message: 'El campo ' + field + ' debe ser true/false o equivalente válido.',
  }));

  return defaultValue;
}

function parseOptionalNumber(value, tab, field, errors) {
  if (value === null || typeof value === 'undefined' || parseString(value) === '') {
    return null;
  }

  return parseNumber(value, null, tab, null, field, errors);
}

function parseNumber(value, defaultValue, tab, rowNumber, field, errors) {
  if (value === null || typeof value === 'undefined' || value === '') {
    return defaultValue;
  }

  if (typeof value === 'number' && !isNaN(value)) {
    return value;
  }

  // «1.234,5» and «1,5» as typed in Argentina; without a comma, «1.5» keeps the dot as decimal point.
  const text = parseString(value);
  const normalized = text.indexOf(',') === -1 ? text : text.replace(/\./g, '').replace(',', '.');
  const parsed = Number(normalized);

  if (!isNaN(parsed)) {
    return parsed;
  }

  errors.push(createIssue({
    tab: tab,
    row: rowNumber,
    field: field,
    severity: 'error',
    code: 'invalid_number',
    message: 'El campo ' + field + ' debe ser numérico.',
  }));

  return defaultValue;
}

function parseDateString(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return parseString(value);
}

function isLowStockApplicableItem(item) {
  return NON_PURCHASABLE_ITEM_KINDS.indexOf(item.kind) === -1;
}

function defaultQuantityForItem(item) {
  return 1;
}

function isNonDeductibleBaseItem(item, recipeItem) {
  return Boolean(item && item.base) || recipeItem.requirement === 'base';
}

function shouldDeductRecipeItem(item, recipeItem) {
  if (item.kind !== 'ingredient' && item.kind !== 'prep') {
    return false;
  }

  return !isNonDeductibleBaseItem(item, recipeItem);
}

function isEmptyRow(row) {
  return row.every(function (cell) {
    return parseString(cell) === '';
  });
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function indexBy(rows, key) {
  const indexed = {};

  rows.forEach(function (row) {
    indexed[row[key]] = row;
  });

  return indexed;
}

function groupBy(rows, key) {
  const grouped = {};

  rows.forEach(function (row) {
    const groupKey = row[key];
    if (!grouped[groupKey]) grouped[groupKey] = [];
    grouped[groupKey].push(row);
  });

  return grouped;
}

function indexActiveInventory(inventory) {
  const indexed = {};

  inventory.forEach(function (inventoryItem) {
    if (inventoryItem.active) {
      indexed[inventoryItem.itemId] = inventoryItem;
    }
  });

  return indexed;
}
