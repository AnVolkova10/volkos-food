// The diet of a recipe, from its foods (docs/AUDITORIA_PLANILLA.md): the strictest diet that can eat everything the
// recipe needs. A «one of» group counts its friendliest option, since that one can be chosen. What is optional does
// not decide it, but leaving it out can make the recipe stricter: «vegana sin queso rallado». A food without a diet
// makes the recipe unknown, and nothing is claimed for it. Tools and supplies are not eaten.
import type { Diet, Item, RecipeItem } from '@/types';
import { combineRepeatedRows } from './recipeRows.ts';

const RANK: Record<Diet, number> = { omnivorous: 0, vegetarian: 1, vegan: 2 };
const BY_RANK: Diet[] = ['omnivorous', 'vegetarian', 'vegan'];

export type RecipeDiet = {
  // What everyone the recipe needs allows; null when a food has no diet.
  diet: Diet | null;
  // The optional foods that a stricter diet leaves out, when there are.
  without: Item[];
};

const isEaten = (item: Item) => item.kind === 'ingredient' || item.kind === 'prep';

// A food can list several; the friendliest one counts. Unknown values count as none.
function rankOf(item: Item): number | null {
  const ranks = item.diet.map(diet => RANK[diet as Diet]).filter(rank => rank !== undefined);
  return ranks.length ? Math.max(...ranks) : null;
}

export function recipeDiet(recipeId: string, recipeItems: RecipeItem[], itemById: Map<string, Item>): RecipeDiet {
  const rows = combineRepeatedRows(recipeItems.filter(row => row.recipeId === recipeId))
    .map(row => ({ row, item: itemById.get(row.itemId) }))
    .filter((entry): entry is { row: RecipeItem; item: Item } => Boolean(entry.item && isEaten(entry.item)));
  const needed: (number | null)[] = rows.filter(({ row }) => !row.groupId && row.requirement !== 'optional').map(({ item }) => rankOf(item));
  const groups = new Map<string, (number | null)[]>();
  rows.filter(({ row }) => row.groupId).forEach(({ row, item }) => groups.set(row.groupId, [...(groups.get(row.groupId) ?? []), rankOf(item)]));
  groups.forEach(ranks => {
    const known = ranks.filter((rank): rank is number => rank !== null);
    needed.push(known.length ? Math.max(...known) : null);
  });
  if (needed.some(rank => rank === null)) return { diet: null, without: [] };
  const rank = needed.length ? Math.min(...(needed as number[])) : RANK.vegan;
  const without = rows
    .filter(({ row }) => !row.groupId && row.requirement === 'optional')
    .filter(({ item }) => { const own = rankOf(item); return own !== null && own < rank; })
    .map(({ item }) => item);
  return { diet: BY_RANK[rank], without };
}

const LABELS: Partial<Record<Diet, string>> = { vegan: 'Vegana', vegetarian: 'Vegetariana' };

// «Vegana», «Vegetariana sin pollo»; nothing for an omnivorous or unknown recipe.
export function dietLabel({ diet, without }: RecipeDiet): string {
  const label = diet ? LABELS[diet] : undefined;
  if (!label) return '';
  if (!without.length) return label;
  const names = without.map(item => item.name.toLocaleLowerCase('es'));
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0];
  return `${label} sin ${list}`;
}
