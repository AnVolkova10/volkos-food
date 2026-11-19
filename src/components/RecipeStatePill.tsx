import { AVAILABILITY_STATE_LABELS, RECIPE_GROUP_BY_STATE } from '@/consts';
import type { AvailableRecipe } from '@/types';
import { Icon } from './Icon';
import ui from './ui.module.css';

// What a recipe can be today, in one pill: ready and «A la verdulería» in green, «Falta poco» in yellow.
export function RecipeStatePill({ entry }: { entry: AvailableRecipe }) {
  const group = RECIPE_GROUP_BY_STATE[entry.availabilityState];
  const tone = group === 'ready' || group === 'greengrocer' ? ui.pillOk : group === 'almost' ? ui.pillWarn : '';
  return (
    <span className={`${ui.pill} ${tone}`}>
      {group === 'ready' ? <Icon name="check" size={13} /> : group === 'greengrocer' ? <Icon name="bag" size={13} /> : null}
      {AVAILABILITY_STATE_LABELS[entry.availabilityState]}
    </span>
  );
}
