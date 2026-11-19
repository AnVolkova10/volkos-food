import { useMemo } from 'react';
import { isByState } from '@/domain/measures';
import { useStore } from '@/store/useStore';
import type { Item, RecipeItem } from '@/types';
import { isImageSource, resolveArtwork } from '@/utils/foodArtwork';
import { FoodVisual } from './FoodVisual';
import styles from './RecipePlate.module.css';

type RecipePlateProps = { items: Item[]; img?: string; muted?: boolean; className?: string };

// A recipe has no photo: its picture is a plate with what goes in it.
export function RecipePlate({ items, img = '', muted = false, className = '' }: RecipePlateProps) {
  const shown = items.slice(0, 4);
  return (
    <span className={`${styles.plate} ${muted ? styles.muted : ''} ${className}`} data-count={shown.length} aria-hidden="true">
      {isImageSource(img)
        ? <FoodVisual className={styles.photo} img={img} category="recipe" />
        : shown.length
          ? shown.map(item => <FoodVisual key={item.id} className={styles.piece} name={item.name} img={item.img} category={item.cat} kind={item.kind} />)
          : <FoodVisual className={styles.photo} category="recipe" />}
    </span>
  );
}

// The ingredients that best picture a recipe: real food first, what goes by state and tools last.
export function pickPlateItems(recipeItems: RecipeItem[], itemById: Map<string, Item>) {
  const score = (recipeItem: RecipeItem, item: Item) =>
    (item.kind === 'ingredient' || item.kind === 'prep' ? 0 : 8)
    + (resolveArtwork(item.name, item.img) ? 0 : 4)
    + (isByState(item) ? 2 : 0)
    + (recipeItem.requirement === 'optional' ? 1 : 0);
  return recipeItems
    .map((recipeItem, index) => ({ recipeItem, item: itemById.get(recipeItem.itemId), index }))
    .filter((entry): entry is { recipeItem: RecipeItem; item: Item; index: number } => Boolean(entry.item))
    .sort((a, b) => score(a.recipeItem, a.item) - score(b.recipeItem, b.item) || a.index - b.index)
    .map(entry => entry.item)
    .filter((item, index, list) => list.findIndex(other => other.id === item.id) === index)
    .slice(0, 4);
}

export function usePlateItems() {
  const items = useStore(state => state.items);
  const recipeItems = useStore(state => state.recipeItems);
  return useMemo(() => {
    const itemById = new Map(items.map(item => [item.id, item]));
    const byRecipe = new Map<string, RecipeItem[]>();
    for (const recipeItem of recipeItems) byRecipe.set(recipeItem.recipeId, [...(byRecipe.get(recipeItem.recipeId) ?? []), recipeItem]);
    return (recipeId: string) => pickPlateItems(byRecipe.get(recipeId) ?? [], itemById);
  }, [items, recipeItems]);
}
