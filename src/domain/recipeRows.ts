// A recipe takes each food once. Rows that repeat a food (typed by hand in the sheet: the app never saves them, E8)
// read as one, so nothing is counted or deducted twice: the amounts add up (a row without an amount counts as one,
// as everywhere), the food is optional only if every row was, and it stays in a «one of» group only if all its rows
// are in that same group. What reads the recipe (what can be cooked, the cook panel, the detail, the editor) goes
// through here.
import type { RecipeItem } from '@/types';
import { roundQuantity } from '../utils/quantity.ts';

export function combineRepeatedRows(rows: RecipeItem[]): RecipeItem[] {
  const byFood = new Map<string, RecipeItem[]>();
  for (const row of rows) {
    const key = `${row.recipeId}\u0000${row.itemId}`;
    byFood.set(key, [...(byFood.get(key) ?? []), row]);
  }
  return [...byFood.values()].map(group => (group.length === 1 ? group[0] : combine(group)));
}

function combine(rows: RecipeItem[]): RecipeItem {
  const [first] = rows;
  const groupId = rows.every(row => row.groupId === first.groupId) ? first.groupId : '';
  const amounts = rows.map(row => row.quantity);
  return {
    ...first,
    quantity: amounts.every(amount => amount === null) ? null : roundQuantity(amounts.reduce<number>((sum, amount) => sum + (amount ?? 1), 0)),
    unit: rows.find(row => row.unit)?.unit ?? '',
    requirement: rows.every(row => row.requirement === 'optional') ? 'optional' : 'required',
    groupId,
    groupRule: groupId ? 'one_of' : '',
    notes: [...new Set(rows.map(row => row.notes.trim()).filter(Boolean))].join(' · '),
  };
}
