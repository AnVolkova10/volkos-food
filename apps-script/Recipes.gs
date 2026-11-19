// Recipes and their ingredients.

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
  // A food followed by state carries no amount, so no unit either.
  const byState = Boolean(item && item.track === 'state');

  if (item && !recipeItem.unit && !byState) {
    recipeItem.unit = item.unit;
  }

  if (item && !byState && (item.kind === 'ingredient' || item.kind === 'prep') && recipeItem.unit !== item.unit) {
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

  const rows = creating || hasOwn(payload, 'recipeItems')
    ? checkRecipeRows(recipeId, payload.recipeItems, indexBy(readItems(spreadsheet).rows, 'id'), errors)
    : null;

  if (hasBlockingErrors(errors)) return refuse(errors);

  if (rows) replaceRecipeRows(recipeItems, recipeId, rows);

  if (creating) {
    appendObjectRow(recipes.sheet, recipes.headerMap, changes);
  } else if (Object.keys(changes).length > 0) {
    writeObjectToRow(recipes.sheet, recipes.headerMap, recipeRows[0], changes);
  }

  // An edit answers with the recipe as the reads will give it: the columns sent and the ones it already had.
  const saved = creating ? changes : indexBy(readRecipes(spreadsheet).rows, 'id')[recipeId] || null;
  return jsonResponse(true, { recipe: saved, recipeItems: rows }, [], { action });
}

// The recipe columns a save writes: creating, all of them with their defaults; editing, only the ones sent. The id
// is never among an edit's changes.
function readRecipeChanges(fields, creating, errors) {
  const changes = {};
  const sent = function (field) {
    return creating || hasOwn(fields, field);
  };

  if (creating) changes.id = parseString(fields.id);

  ['name', 'description', 'difficulty', 'occasion', 'instructions', 'img', 'notes'].forEach(function (field) {
    if (sent(field)) changes[field] = parseString(fields[field]);
  });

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

  if (creating) {
    requireFields(changes, ['id', 'name'], RECIPES_SHEET_NAME, null, errors);
  } else if (hasOwn(changes, 'name') && !changes.name) {
    requireFields(changes, ['name'], RECIPES_SHEET_NAME, null, errors);
  }

  return changes;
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

  return list.map(function (entry) {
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
      unit: parseString(raw.unit),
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
    if (row.groupRule && GROUP_RULES.indexOf(row.groupRule) === -1) reject('groupRule', 'invalid_enum', 'groupRule debe ser one_of.');
    if (!row.groupId && row.groupRule) reject('groupId', 'missing_required_field', 'groupId es requerido cuando groupRule tiene valor.');
    if (row.groupId && row.requirement !== 'required') reject('requirement', 'invalid_group_requirement', 'Un grupo «uno de» va siempre como obligatorio.');
    if (typeof row.quantity === 'number' && row.quantity < 0) reject('quantity', 'invalid_number', 'La cantidad de ' + name + ' no puede ser negativa.');

    if (!item) return row;

    // A tool is there or not, and what goes by state is not counted: neither carries an amount.
    if (item.kind === 'tool' || item.track === 'state') {
      row.quantity = null;
      row.unit = '';
      return row;
    }

    if (!row.unit) row.unit = item.unit;

    if (item.kind === 'ingredient' || item.kind === 'prep') {
      if (row.unit !== item.unit) reject('unit', 'unit_mismatch', 'La unidad de ' + name + ' tiene que ser la del alimento (' + item.unit + ').');
      if (row.quantity === null && quantityIssues.length === 0) reject('quantity', 'missing_required_field', 'Falta cuánto lleva de ' + name + '.');
      else if (row.quantity === 0) reject('quantity', 'invalid_number', 'La cantidad de ' + name + ' tiene que ser mayor a 0.');
    }

    return row;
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
