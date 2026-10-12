import { FoodVisual } from './FoodVisual';
import type { Item } from '@/types';

export function TableFoodVisual({ item }: { item: Item }) {
  const sheet = item.kind === 'supply' && item.unit === 'slice';
  return <FoodVisual name={item.name} value={item.img} category={item.cat} kind={item.kind} symbol={sheet ? 'paper' : undefined} />;
}
