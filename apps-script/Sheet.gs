// Access to the spreadsheet: opening it, its tabs and headers, and reading or writing rows.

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

// Every cell that names a food by its id. Since version 25 a recipe also names what it leaves to keep.
function replaceItemIdReferences(spreadsheet, previousItemId, nextItemId) {
  replaceSheetFieldValue(spreadsheet, INVENTORY_SHEET_NAME, INVENTORY_HEADERS, 'itemId', previousItemId, nextItemId);
  replaceSheetFieldValue(spreadsheet, ITEM_PRICES_SHEET_NAME, ITEM_PRICES_HEADERS, 'itemId', previousItemId, nextItemId);
  replaceSheetFieldValue(spreadsheet, RECIPE_ITEMS_SHEET_NAME, RECIPE_ITEMS_HEADERS, 'itemId', previousItemId, nextItemId);
  replaceSheetFieldValue(spreadsheet, RECIPES_SHEET_NAME, RECIPES_HEADERS, 'yieldItemId', previousItemId, nextItemId);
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

// The rows whose `field` cell holds `value`, read straight from the sheet: a row the reads skip still counts.
function findRowNumbers(context, field, value) {
  const sheet = context.sheet;
  const lastRow = sheet.getLastRow();
  const rows = [];

  if (!value || lastRow < 2 || !context.headerMap[field]) return rows;

  sheet.getRange(2, context.headerMap[field], lastRow - 1, 1).getValues().forEach(function (cells, index) {
    if (parseString(cells[0]) === value) rows.push(index + 2);
  });

  return rows;
}

// Ascending row numbers grouped in runs of consecutive rows, so each run is written or removed in one call.
function consecutiveRuns(rowNumbers) {
  const runs = [];

  rowNumbers.forEach(function (rowNumber) {
    const last = runs[runs.length - 1];

    if (last && rowNumber === last.start + last.count) {
      last.count += 1;
      last.rows.push(rowNumber);
    } else {
      runs.push({ start: rowNumber, count: 1, rows: [rowNumber] });
    }
  });

  return runs;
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
