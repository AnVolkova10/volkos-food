// Groups of a recipe's rows (version 21): the recipe takes one, two or three of the options in a group. A required
// group takes exactly that many; an optional one («uno de estos, o ninguno») up to that many or none, and never holds
// the recipe back. Every row of a group says the same rule and requirement: the app saves them so, and when a sheet
// typed by hand disagrees, the group's first row decides (the backend warns about it).
import type { RecipeItem, RecipeItemGroupRule } from '@/types';

export const GROUP_RULE_COUNT: Record<RecipeItemGroupRule, number> = { one_of: 1, two_of: 2, three_of: 3 };

const WORDS = ['ninguno', 'uno', 'dos', 'tres'];

export type GroupSettings = { rule: RecipeItemGroupRule; count: number; optional: boolean };

export function isGroupRule(value: string): value is RecipeItemGroupRule {
  return Object.hasOwn(GROUP_RULE_COUNT, value);
}

// What the group's first row says; an empty or unknown rule reads as «uno de estos», as in the sheet.
export function groupSettings(rows: Pick<RecipeItem, 'groupRule' | 'requirement'>[]): GroupSettings {
  const first = rows[0];
  const rule = first && isGroupRule(first.groupRule) ? first.groupRule : 'one_of';
  return { rule, count: GROUP_RULE_COUNT[rule], optional: first?.requirement === 'optional' };
}

// The rows of each group of a recipe, in the order the groups first appear.
export function rowsByGroup<TRow extends Pick<RecipeItem, 'groupId'>>(rows: TRow[]): Map<string, TRow[]> {
  const groups = new Map<string, TRow[]>();
  rows.forEach(row => {
    if (row.groupId) groups.set(row.groupId, [...(groups.get(row.groupId) ?? []), row]);
  });
  return groups;
}

// «uno», «dos», «tres».
export const countWord = (count: number) => WORDS[count] ?? String(count);

// «Uno de estos», «Dos de estos», «Opcional: uno de estos», «Opcional: hasta dos de estos».
export function groupHeading({ count, optional }: Pick<GroupSettings, 'count' | 'optional'>) {
  const word = countWord(count);
  if (!optional) return `${word.charAt(0).toLocaleUpperCase('es')}${word.slice(1)} de estos`;
  return count === 1 ? 'Opcional: uno de estos' : `Opcional: hasta ${word} de estos`;
}
