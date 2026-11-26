// Recipes and their ingredients.

// A recipe with all its ingredients in one request (version 18). Without originalId it creates the recipe; with it,
// it edits that one: of `recipe` only the columns sent change, and `recipeItems`, when sent, is the whole list of its
// ingredients and replaces the rows the sheet has. Archiving is an edit of `active` alone. Everything is checked
// before the first write, so a refusal leaves the sheet as it was. The rows go first and the recipe row last: if a
// create is cut in the middle, sending it again replaces the rows it left instead of adding them twice.
function saveRecipe(spreadsheet, payload, action) {
  const originalId = parseString(payload.originalId);
  const creating = !originalId;
  const fields = isObject(payload.recipe) ? payload.recipe : {};
  const errors = [];
  const refuse = function (issues) {
    return jsonResponse(false, { recipe: null, recipeItems: null }, issues, { action });
  };

  const recipes = getSheetContext(spreadsheet, RECIPES_SHEET_NAME, RECIPES_HEADERS);
  const recipeItems = getSheetContext(spreadsheet, RECIPE_ITEMS_SHEET_NAME, RECIPE_ITEMS_HEADERS);
  const sheetErrors = recipes.errors.concat(recipeItems.errors);
  if (hasBlockingErrors(sheetErrors)) return refuse(sheetErrors);

  const changes = readRecipeChanges(fields, creating, errors);
  const recipeId = creating ? changes.id : originalId;
  const recipeRows = findRowNumbers(recipes, 'id', recipeId);

  if (creating && recipeRows.length > 0) {
    errors.push(createIssue({
      tab: RECIPES_SHEET_NAME,
      id: recipeId,
      severity: 'error',
      code: 'duplicate_id',
      message: 'Ya existe una receta con id ' + recipeId + '.',
    }));
  }

  if (!creating && recipeRows.length !== 1) {
    errors.push(createIssue({
      tab: RECIPES_SHEET_NAME,
      id: originalId,
      severity: 'error',
      code: recipeRows.length === 0 ? 'missing_recipe' : 'duplicate_id',
      message: recipeRows.length === 0
        ? 'No existe la receta ' + originalId + '.'
        : 'Hay más de una fila de Recipes para ' + originalId + '.',
    }));
  }

  if (!creating && hasOwn(fields, 'id') && parseString(fields.id) !== originalId) {
    errors.push(createIssue({
      tab: RECIPES_SHEET_NAME,
      id: originalId,
      field: 'id',
      severity: 'error',
      code: 'id_change_unsupported',
      message: 'El identificador de una receta no cambia al editarla.',
    }));
  }

  // The foods are read once, and only when the save names some.
  let itemById = null;
  const items = function () {
    itemById = itemById || indexBy(readItems(spreadsheet).rows, 'id');
    return itemById;
  };
  const rows = creating || hasOwn(payload, 'recipeItems')
    ? checkRecipeRows(recipeId, payload.recipeItems, items(), errors)
    : null;
  if (changes.yieldItemId) checkYieldItem(changes, items(), errors);

  if (hasBlockingErrors(errors)) return refuse(errors);

  if (rows) replaceRecipeRows(recipeItems, recipeId, rows);

  if (creating) {
    appendObjectRow(recipes.sheet, recipes.headerMap, changes);
  } else if (Object.keys(changes).length > 0) {
    writeObjectToRow(recipes.sheet, recipes.headerMap, recipeRows[0], changes);
  }

  // The answer is the recipe as the reads give it: the columns sent and the ones it already had.
  const saved = indexBy(readRecipes(spreadsheet).rows, 'id')[recipeId] || null;
  return jsonResponse(true, { recipe: saved, recipeItems: rows && rows.map(withOldRecipeRowFields) }, [], { action });
}

// The recipe columns a save writes: creating, all of them with their defaults; editing, only the ones sent. The id
// is never among an edit's changes.
function readRecipeChanges(fields, creating, errors) {
  const changes = {};
  const sent = function (field) {
    return creating || hasOwn(fields, field);
  };

  if (creating) changes.id = parseString(fields.id);

  ['name', 'description', 'instructions', 'notes'].forEach(function (field) {
    if (sent(field)) changes[field] = parseString(fields[field]);
  });

  if (sent('difficulty')) changes.difficulty = readDifficulty(fields.difficulty, errors);

  // Occasions and flavours come as lists. An occasion of before version 20 («quick») is dropped; an unknown flavour
  // is refused, since nothing older ever sent one.
  if (sent('occasion')) {
    changes.occasion = parseList(fields.occasion).filter(function (occasion) {
      return RECIPE_OCCASIONS.indexOf(occasion) !== -1;
    });
  }

  if (sent('flavor')) {
    changes.flavor = parseList(fields.flavor);
    changes.flavor.forEach(function (flavor) {
      if (RECIPE_FLAVORS.indexOf(flavor) === -1) {
        errors.push(createIssue({
          tab: RECIPES_SHEET_NAME,
          field: 'flavor',
          severity: 'error',
          code: 'invalid_enum',
          message: 'flavor debe ser salty, sweet, sour, spicy, umami o bitter.',
        }));
      }
    });
  }

  ['servings', 'time'].forEach(function (field) {
    if (!sent(field)) return;
    changes[field] = parseOptionalNumber(fields[field], RECIPES_SHEET_NAME, field, errors);

    if (typeof changes[field] === 'number' && changes[field] < 0) {
      errors.push(createIssue({
        tab: RECIPES_SHEET_NAME,
        field: field,
        severity: 'error',
        code: 'invalid_number',
        message: field + ' no puede ser negativo.',
      }));
    }
  });

  if (sent('meal')) changes.meal = parseList(fields.meal);
  if (sent('active')) changes.active = parseBoolean(fields.active, true, RECIPES_SHEET_NAME, null, 'active', errors);

  // What it leaves to keep (version 25): a food, checked by checkYieldItem, and how much of it in its own unit.
  // Taking the food away takes the amount too.
  if (sent('yieldItemId')) changes.yieldItemId = parseString(fields.yieldItemId);
  if (sent('yieldQuantity')) {
    changes.yieldQuantity = parseOptionalNumber(fields.yieldQuantity, RECIPES_SHEET_NAME, 'yieldQuantity', errors);
    if (typeof changes.yieldQuantity === 'number' && changes.yieldQuantity <= 0) {
      errors.push(createIssue({
        tab: RECIPES_SHEET_NAME,
        field: 'yieldQuantity',
        severity: 'error',
        code: 'invalid_number',
        message: 'yieldQuantity tiene que ser mayor a 0.',
      }));
    }
  }
  if (hasOwn(changes, 'yieldItemId') && !changes.yieldItemId) changes.yieldQuantity = null;

  if (creating) {
    requireFields(changes, ['id', 'name'], RECIPES_SHEET_NAME, null, errors);
  } else if (hasOwn(changes, 'name') && !changes.name) {
    requireFields(changes, ['name'], RECIPES_SHEET_NAME, null, errors);
  }

  return changes;
}

// What a recipe leaves to keep is a food of the kitchen that cooking can add to: an active ingredient or preparation
// (version 25). One that goes by state takes no amount: cooking marks it «hay».
function checkYieldItem(changes, itemById, errors) {
  const item = itemById[changes.yieldItemId];

  if (!item || !item.active) {
    errors.push(createIssue({
      tab: RECIPES_SHEET_NAME,
      id: changes.yieldItemId,
      field: 'yieldItemId',
      severity: 'error',
      code: 'broken_reference',
      message: 'yieldItemId no existe o está inactivo: ' + changes.yieldItemId + '.',
    }));
    return;
  }

  if (item.kind !== 'ingredient' && item.kind !== 'prep') {
    errors.push(createIssue({
      tab: RECIPES_SHEET_NAME,
      id: changes.yieldItemId,
      field: 'yieldItemId',
      severity: 'error',
      code: 'not_producible',
      message: item.name + ' no se suma al cocinar: tiene que ser un ingrediente o una preparación.',
    }));
    return;
  }

  if (item.track === 'state') changes.yieldQuantity = null;
}

// A level from 1 to 5, empty for none. A word of before version 20 is read as its level.
function readDifficulty(value, errors) {
  const text = parseString(value);
  if (!text) return '';
  if (hasOwn(OLD_DIFFICULTIES, text)) return OLD_DIFFICULTIES[text];
  const level = Number(text);
  if (DIFFICULTY_LEVELS.indexOf(level) === -1) {
    errors.push(createIssue({
      tab: RECIPES_SHEET_NAME,
      field: 'difficulty',
      severity: 'error',
      code: 'invalid_number',
      message: 'difficulty debe ser un número del 1 al 5.',
    }));
    return '';
  }
  return level;
}

// The ingredients of a save, checked and shaped the way the reads give them back: each food once, its amount in
// its own unit (the amount is what cooking deducts). What goes by state and the tools carry no amount.
function checkRecipeRows(recipeId, list, itemById, errors) {
  if (!Array.isArray(list) || list.length === 0) {
    errors.push(createIssue({
      tab: RECIPE_ITEMS_SHEET_NAME,
      id: recipeId,
      field: 'recipeItems',
      severity: 'error',
      code: 'missing_required_field',
      message: 'La receta necesita al menos un ingrediente.',
    }));
    return [];
  }

  const seen = {};

  const rows = list.map(function (entry) {
    const raw = isObject(entry) ? entry : {};
    const itemId = parseString(raw.itemId);
    const item = itemById[itemId];
    const name = item ? item.name : itemId;
    const key = recipeId + ':' + itemId;
    const quantityIssues = [];
    const reject = function (field, code, message) {
      errors.push(createIssue({ tab: RECIPE_ITEMS_SHEET_NAME, id: key, field: field, severity: 'error', code: code, message: message }));
    };
    const row = {
      recipeId: recipeId,
      itemId: itemId,
      quantity: parseOptionalNumber(raw.quantity, RECIPE_ITEMS_SHEET_NAME, 'quantity', quantityIssues),
      requirement: parseString(raw.requirement) || 'required',
      groupId: parseString(raw.groupId),
      groupRule: parseString(raw.groupRule),
      notes: parseString(raw.notes),
    };

    if (row.groupId && !row.groupRule) row.groupRule = 'one_of';

    quantityIssues.forEach(function (found) {
      found.id = key;
      errors.push(found);
    });

    if (!itemId) reject('itemId', 'missing_required_field', 'Falta qué alimento lleva la receta.');
    else if (!item) reject('itemId', 'broken_reference', 'No existe el alimento ' + itemId + '.');

    if (itemId && seen[itemId]) reject('itemId', 'duplicate_relation', name + ' está dos veces: va una sola, con la cantidad total.');
    seen[itemId] = true;

    // «base» is an old value: the reads take it as required, a save no longer writes it.
    if (['required', 'optional'].indexOf(row.requirement) === -1) reject('requirement', 'invalid_enum', 'requirement debe ser required u optional.');
    if (row.groupRule && GROUP_RULES.indexOf(row.groupRule) === -1) reject('groupRule', 'invalid_enum', 'groupRule debe ser one_of, one_or_more, two_of o three_of.');
    if (!row.groupId && row.groupRule) reject('groupId', 'missing_required_field', 'groupId es requerido cuando groupRule tiene valor.');
    if (typeof row.quantity === 'number' && row.quantity < 0) reject('quantity', 'invalid_number', 'La cantidad de ' + name + ' no puede ser negativa.');

    if (!item) return row;

    // A tool is there or not, and what goes by state is not counted: neither carries an amount.
    if (item.kind === 'tool' || item.track === 'state') {
      row.quantity = null;
      return row;
    }

    // The amount is in the food's unit: there is no other. A tab opened before version 20 still sends the unit, and
    // it has to be the food's.
    const sentUnit = parseString(raw.unit);

    if (item.kind === 'ingredient' || item.kind === 'prep') {
      if (sentUnit && sentUnit !== item.unit) reject('unit', 'unit_mismatch', 'La unidad de ' + name + ' tiene que ser la del alimento (' + item.unit + ').');
      if (row.quantity === null && quantityIssues.length === 0) reject('quantity', 'missing_required_field', 'Falta cuánto lleva de ' + name + '.');
      else if (row.quantity === 0) reject('quantity', 'invalid_number', 'La cantidad de ' + name + ' tiene que ser mayor a 0.');
    }

    return row;
  });

  checkRecipeGroups(recipeId, rows, itemById, errors);
  return rows;
}

// A group takes N of its options (GROUP_RULE_COUNTS; one_or_more, N or more): all its rows say the same rule and the
// same requirement, and it has at least N options. With exactly N there is nothing to choose, but the recipe can be
// cooked: the reads warn.
function checkRecipeGroups(recipeId, rows, itemById, errors) {
  const groups = {};
  const order = [];
  rows.forEach(function (row) {
    if (!row.groupId) return;
    if (!groups[row.groupId]) {
      groups[row.groupId] = [];
      order.push(row.groupId);
    }
    groups[row.groupId].push(row);
  });
  order.forEach(function (groupId) {
    const members = groups[groupId];
    const names = members.map(function (row) { return itemById[row.itemId] ? itemById[row.itemId].name : row.itemId; }).join(', ');
    const reject = function (field, code, message) {
      errors.push(createIssue({ tab: RECIPE_ITEMS_SHEET_NAME, id: recipeId + '::' + groupId, field: field, severity: 'error', code: code, message: message }));
    };
    const differ = function (field) {
      return members.some(function (row) { return row[field] !== members[0][field]; });
    };
    if (differ('groupRule')) reject('groupRule', 'invalid_group_rule', 'Las opciones de un grupo van con la misma regla: ' + names + '.');
    if (differ('requirement')) reject('requirement', 'invalid_group_requirement', 'Las opciones de un grupo van todas obligatorias o todas opcionales: ' + names + '.');
    const count = GROUP_RULE_COUNTS[members[0].groupRule];
    if (count && members.length < count) reject('groupId', 'group_too_few_options', 'El grupo de ' + names + ' pide ' + count + ' opciones y tiene ' + members.length + '.');
  });
}

// Puts `rows` in place of a recipe's rows: the ones it has are rewritten where they are, the new ones go at the end
// in one write, and the ones left over are removed from the bottom up. Rows are found by their recipeId cell, so a
// row the reads skip (a broken number) is replaced too; no other recipe's row is written.
function replaceRecipeRows(context, recipeId, rows) {
  const sheet = context.sheet;
  const headerMap = context.headerMap;
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  const values = lastRow < 2 ? [] : sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();
  const current = [];
  const fill = function (cells, row) {
    const filled = cells.slice();
    Object.keys(headerMap).forEach(function (field) {
      filled[headerMap[field] - 1] = formatCellValue(row[field]);
    });
    return filled;
  };

  values.forEach(function (cells, index) {
    if (parseString(cells[headerMap.recipeId - 1]) === recipeId) current.push(index + 2);
  });

  const rewritten = current.slice(0, rows.length);
  consecutiveRuns(rewritten).forEach(function (run) {
    sheet.getRange(run.start, 1, run.count, lastColumn).setValues(run.rows.map(function (rowNumber) {
      return fill(values[rowNumber - 2], rows[rewritten.indexOf(rowNumber)]);
    }));
  });

  const added = rows.slice(rewritten.length).map(function (row) {
    return fill(new Array(lastColumn).fill(''), row);
  });
  if (added.length > 0) sheet.getRange(lastRow + 1, 1, added.length, lastColumn).setValues(added);

  consecutiveRuns(current.slice(rows.length)).reverse().forEach(function (run) {
    sheet.deleteRows(run.start, run.count);
  });
}
