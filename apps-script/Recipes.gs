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
