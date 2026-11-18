// Entry points: which action runs, under which lock, and how a request body is read.

function doGet(e) {
  return routeRequest('GET', e);
}

function doPost(e) {
  return routeRequest('POST', e);
}

function routeRequest(method, e) {
  let action = '';
  let payload = {};
  let key = '';

  try {
    if (method === 'POST') {
      const parsedBody = parsePostBody(e);
      if (parsedBody.error) {
        return jsonResponse(false, null, [parsedBody.error], { action: '' });
      }

      action = parsedBody.action;
      payload = parsedBody.payload || {};
      key = parsedBody.key;
    } else {
      action = parseString((e && e.parameter && e.parameter.action) || '');
      key = parseString((e && e.parameter && e.parameter.key) || '');
    }

    if (!action) {
      return jsonResponse(false, null, [createIssue({
        severity: 'error',
        code: 'missing_action',
        message: 'Falta el parámetro action.',
      })], { action });
    }

    return handleAction(method, action, payload, key);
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

function handleAction(method, action, payload, key) {
  const readActions = [
    'migrateSchema',
    'getItems',
    'getInventory',
    'getItemPrices',
    'getRecipes',
    'getRecipeItems',
    'getAvailableRecipes',
    'getShoppingListCandidates',
    'getBootstrap',
  ];

  const writeActions = [
    'updateInventoryItem',
    'cookRecipe',
    'addItem',
    'updateItem',
    'upsertItemPrice',
    'addRecipe',
    'addRecipeItem',
    'consumeInventory',
  ];

  if (method === 'GET' && readActions.indexOf(action) === -1) {
    return unknownAction(action);
  }

  if (method === 'POST' && writeActions.indexOf(action) === -1) {
    return unknownAction(action);
  }

  const writes = method === 'POST' || action === 'migrateSchema';

  if (writes && !isWriteKeyAccepted(key)) {
    return jsonResponse(false, null, [createIssue({
      severity: 'error',
      code: 'unauthorized',
      message: 'Falta la clave para guardar: cargala en Ajustes.',
    })], { action });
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

  if (action === 'consumeInventory') {
    return consumeInventory(spreadsheet, payload, action);
  }

  return unknownAction(action);
}

function handleReadAction(spreadsheet, action) {
  if (action === 'getBootstrap') {
    return getBootstrap(spreadsheet, action);
  }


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
    key: parseString(body.key),
  };
}

// No key stored: saves are open, as before. A stored key must match exactly.
function isWriteKeyAccepted(key) {
  const expected = String(PropertiesService.getScriptProperties().getProperty(WRITE_KEY_PROPERTY) || '');
  return !expected || parseString(key) === expected;
}
