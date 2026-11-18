// What can be cooked with the current stock. The app computes this itself since Sprint 3; these actions stay
// for app versions still open in a tab and go away afterwards (see TODO.md).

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
