// Kitchens built to walk through every branch of «what can be cooked». tests/fixtures/availability.json holds what
// the backend answered for each one (version 14), recorded before the rule moved to the app.
import { kitchen, table } from './harness.mjs';

const setStock = (tabs, itemId, quantity) => { tabs.Inventory.find(row => row[0] === itemId)[1] = quantity; };

export const AVAILABILITY_KITCHENS = {
  asIs: () => kitchen(),

  // Groups, tools, base and optional rows running out.
  runningOut: () => {
    const tabs = kitchen();
    setStock(tabs, 'red_onion', 0); // no onion of either kind: a missing group
    setStock(tabs, 'egg', 5); // at its minimum: a low stock warning
    tabs.RecipeItems.push(['creamy_pasta', 'egg', 50, 'unit', 'optional', '', '', '']); // optional and missing
    tabs.RecipeItems.push(['butter_pasta', 'onion', 1, 'unit', 'base', '', '', '']); // base and missing
    tabs.Recipes.push(...table('Recipes', [{ id: 'fried', name: 'Frito', active: true }, { id: 'clean', name: 'Limpiar', active: true }]).slice(1));
    tabs.RecipeItems.push(['fried', 'egg', 1, 'unit', 'required', '', '', '']);
    tabs.RecipeItems.push(['fried', 'pan', '', 'unit', 'required', '', '', '']);
    tabs.RecipeItems.push(['clean', 'tissues', 10, 'unit', 'required', '', '', '']); // a supply short of stock
    setStock(tabs, 'pan', 0); // the tool is gone
    return tabs;
  },

  // Inactive recipes and foods, empty recipes, units, empty amounts.
  dataProblems: () => {
    const tabs = kitchen();
    tabs.Recipes.push(...table('Recipes', [
      { id: 'old', name: 'Vieja', active: false },
      { id: 'empty', name: 'Sin ingredientes', active: true },
      { id: 'soup', name: 'Sopa de lentejas', active: true },
      { id: 'weird', name: 'Unidad rara', active: true },
    ]).slice(1));
    tabs.RecipeItems.push(['old', 'egg', 1, 'unit', 'required', '', '', '']);
    tabs.RecipeItems.push(['soup', 'cooked_lentils', 2, 'unit', 'required', '', '', '']); // a preparation with no stock row
    tabs.RecipeItems.push(['weird', 'butter', 1, 'unit', 'required', '', '', '']); // butter is in grams
    tabs.RecipeItems[8][2] = ''; // egg_twice: an amount left empty counts as one
    tabs.Items.find(row => row[0] === 'cream')[13] = false; // an inactive food in creamy_pasta
    return tabs;
  },

  // Several missing things at once.
  severalMissing: () => {
    const tabs = kitchen();
    setStock(tabs, 'pasta', 0);
    setStock(tabs, 'cream', 0);
    return tabs;
  },
};
