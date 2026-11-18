// Reading and writing cell values, and small helpers with no access to the sheet.

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object || {}, key);
}

function roundQuantity(value) {
  return Math.round(value * 1000) / 1000;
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
