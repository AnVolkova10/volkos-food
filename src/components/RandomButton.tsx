import { useEffect, useRef, useState } from 'react';
import { navigate } from '@/app/router';
import { mealWords, pickRecipe, randomCandidates } from '@/domain/randomRecipe';
import { mealAt } from '@/domain/recipeFinder';
import { useRandomSettings } from '@/store/useRandomSettings';
import { useStore } from '@/store/useStore';
import styles from './RandomButton.module.css';

// Where the pips of each face sit, on a die 24 wide.
const PIPS: Record<number, [number, number][]> = {
  1: [[12, 12]],
  2: [[7.6, 7.6], [16.4, 16.4]],
  3: [[7.6, 7.6], [12, 12], [16.4, 16.4]],
  4: [[7.6, 7.6], [16.4, 7.6], [7.6, 16.4], [16.4, 16.4]],
  5: [[7.6, 7.6], [16.4, 7.6], [12, 12], [7.6, 16.4], [16.4, 16.4]],
  6: [[7.6, 7.6], [16.4, 7.6], [7.6, 12], [16.4, 12], [7.6, 16.4], [16.4, 16.4]],
};
const ROLL_MS = 650;
const otherFace = (face: number) => 1 + ((face + Math.floor(Math.random() * 5)) % 6);

// The button that gives a recipe at random (src/domain/randomRecipe.ts). It floats on every screen; its look lives in
// RandomButton.module.css alone. While a panel is open it steps aside, so it never leaves a form half done.
export function RandomButton({ hidden, currentRecipeId }: { hidden: boolean; currentRecipeId: string | null }) {
  const availableRecipes = useStore(state => state.availableRecipes);
  const loaded = useStore(state => state.status.availableRecipes.loaded);
  const notify = useStore(state => state.notify);
  const withGreengrocer = useRandomSettings(state => state.withGreengrocer);
  const lunchOrDinner = useRandomSettings(state => state.lunchOrDinner);
  const [face, setFace] = useState(5);
  const [rolling, setRolling] = useState(false);
  const seen = useRef<string[]>([]);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);

  if (hidden) return null;

  const roll = () => {
    if (rolling) return;
    const settings = { withGreengrocer, lunchOrDinner };
    const meal = mealAt(new Date().getHours());
    const candidates = randomCandidates(availableRecipes, meal, settings).map(entry => entry.recipe.id);
    const pick = pickRecipe(candidates, seen.current, currentRecipeId, Math.random);
    if (!pick.id) {
      notify('error', `No hay nada listo para ${mealWords(meal, settings)}.`);
      return;
    }
    if (pick.id === currentRecipeId) {
      notify('ok', `Es la única lista para ${mealWords(meal, settings)}.`);
      return;
    }
    seen.current = pick.seen;
    const open = () => navigate(`/receta/${encodeURIComponent(pick.id!)}`, {}, { replace: Boolean(currentRecipeId) });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { open(); return; }
    // The die tumbles through a few faces and lands; then the recipe opens.
    setRolling(true);
    let last = face;
    for (let step = 1; step <= 6; step += 1) {
      timers.current.push(window.setTimeout(() => { last = otherFace(last); setFace(last); }, step * 90));
    }
    timers.current.push(window.setTimeout(() => { setRolling(false); open(); }, ROLL_MS));
  };

  return (
    <button
      type="button"
      className={styles.button}
      data-rolling={rolling || undefined}
      disabled={!loaded}
      onClick={roll}
      aria-label="Una receta al azar"
      title="Una receta al azar"
    >
      <span className={styles.ring} aria-hidden="true" />
      <svg className={styles.die} viewBox="0 0 24 24" aria-hidden="true">
        <rect className={styles.face} x="2.5" y="2.5" width="19" height="19" rx="5.5" />
        {PIPS[face].map(([x, y]) => <circle key={`${x}:${y}`} className={styles.pip} cx={x} cy={y} r="1.95" />)}
      </svg>
    </button>
  );
}
