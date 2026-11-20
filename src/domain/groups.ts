// Groups of a recipe's rows: the recipe takes one, two or three of the options in a group (version 21), or one or
// more of them (version 22). A required group takes exactly that many, and «uno o más» from one up to all of them; an
// optional one («uno de estos, o ninguno») up to that many or none, and never holds the recipe back. Every row of a
// group says the same rule and requirement: the app saves them so, and when a sheet typed by hand disagrees, the
// group's first row decides (the backend warns about it).
import type { RecipeItem, RecipeItemGroupRule } from '@/types';

// The fewest options each rule takes: what is missing, the diet and the checks go by it.
export const GROUP_RULE_COUNT: Record<RecipeItemGroupRule, number> = { one_of: 1, one_or_more: 1, two_of: 2, three_of: 3 };

const WORDS = ['ninguno', 'uno', 'dos', 'tres'];

// `orMore`: the group can also take more than its count, up to every option.
export type GroupSettings = { rule: RecipeItemGroupRule; count: number; orMore: boolean; optional: boolean };

export function isGroupRule(value: string): value is RecipeItemGroupRule {
  return Object.hasOwn(GROUP_RULE_COUNT, value);
}

// «Uno o más de estos»: the only rule with no top but the options themselves.
export const takesMore = (rule: RecipeItemGroupRule | '') => rule === 'one_or_more';

// What the group's first row says; an empty or unknown rule reads as «uno de estos», as in the sheet.
export function groupSettings(rows: Pick<RecipeItem, 'groupRule' | 'requirement'>[]): GroupSettings {
  const first = rows[0];
  const rule = first && isGroupRule(first.groupRule) ? first.groupRule : 'one_of';
  return { rule, count: GROUP_RULE_COUNT[rule], orMore: takesMore(rule), optional: first?.requirement === 'optional' };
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

// «Uno de estos», «Uno o más de estos», «Dos de estos», «Opcional: uno de estos», «Opcional: uno o más de estos»,
// «Opcional: hasta dos de estos».
export function groupHeading({ count, optional, orMore = false }: Pick<GroupSettings, 'count' | 'optional'> & { orMore?: boolean }) {
  const word = countWord(count);
  const amount = orMore ? `${word} o más` : word;
  if (!optional) return `${amount.charAt(0).toLocaleUpperCase('es')}${amount.slice(1)} de estos`;
  return count === 1 || orMore ? `Opcional: ${amount} de estos` : `Opcional: hasta ${word} de estos`;
}
