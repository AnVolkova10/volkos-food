import { useEffect, useId, useRef, useState } from 'react';
import { navigate } from '@/app/router';
import { lookedFor, pickRecipe, randomCandidates } from '@/domain/randomRecipe';
import { mealAt } from '@/domain/recipeFinder';
import { useRandomSettings } from '@/store/useRandomSettings';
import { useStore } from '@/store/useStore';
import styles from './RandomButton.module.css';

// A twenty-sided die, bright orange and pearly (Ángela, 25/11), as it looks with one face to the front: that face, the
// three around it and six more out to the hexagon's edge. On a 100 × 100 box, lit from the top left.
type Point = readonly [number, number];
const EDGE = { top: [50, 3], upRight: [90.7, 26.5], downRight: [90.7, 73.5], bottom: [50, 97], downLeft: [9.3, 73.5], upLeft: [9.3, 26.5] } as const satisfies Record<string, Point>;
const FRONT = { top: [50, 24], right: [74.2, 66], left: [25.8, 66] } as const satisfies Record<string, Point>;
const points = (...corners: Point[]) => corners.map(corner => corner.join(',')).join(' ');
const FACES: [string, string][] = [
  [points(EDGE.top, EDGE.upLeft, FRONT.top), '#ffb84f'],
  [points(EDGE.top, FRONT.top, EDGE.upRight), '#ff9d24'],
  [points(EDGE.upLeft, FRONT.left, FRONT.top), '#ff8c17'],
  [points(FRONT.top, EDGE.upRight, FRONT.right), '#ff7600'],
  [points(EDGE.upLeft, EDGE.downLeft, FRONT.left), '#fa7308'],
  [points(EDGE.downLeft, EDGE.bottom, FRONT.left), '#dc5400'],
  [points(FRONT.left, FRONT.right, EDGE.bottom), '#e86000'],
  [points(EDGE.upRight, EDGE.downRight, FRONT.right), '#e05c00'],
  [points(EDGE.downRight, EDGE.bottom, FRONT.right), '#bf4600'],
  // The front face goes last, so its edges sit on top.
  [points(FRONT.top, FRONT.right, FRONT.left), '#ff962a'],
];
const OUTLINE = points(EDGE.top, EDGE.upRight, EDGE.downRight, EDGE.bottom, EDGE.downLeft, EDGE.upLeft);

const ROLL_MS = 700;
const otherNumber = (number: number) => 1 + ((number + Math.floor(Math.random() * 19)) % 20);

// The button that gives a recipe at random (src/domain/randomRecipe.ts). It floats on every screen; its look lives
// here and in RandomButton.module.css, apart from what it does. While a panel is open it steps aside, so it never
// leaves a form half done.
export function RandomButton({ hidden, currentRecipeId }: { hidden: boolean; currentRecipeId: string | null }) {
  const availableRecipes = useStore(state => state.availableRecipes);
  const loaded = useStore(state => state.status.availableRecipes.loaded);
  const notify = useStore(state => state.notify);
  const withGreengrocer = useRandomSettings(state => state.withGreengrocer);
  const lunchOrDinner = useRandomSettings(state => state.lunchOrDinner);
  const quick = useRandomSettings(state => state.quick);
  const [number, setNumber] = useState(20);
  const [rolling, setRolling] = useState(false);
  const seen = useRef<string[]>([]);
  const timers = useRef<number[]>([]);
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);

  if (hidden) return null;

  const roll = () => {
    if (rolling) return;
    const settings = { withGreengrocer, lunchOrDinner, quick };
    const meal = mealAt(new Date().getHours());
    const candidates = randomCandidates(availableRecipes, meal, settings).map(entry => entry.recipe.id);
    const pick = pickRecipe(candidates, seen.current, currentRecipeId, Math.random);
    if (!pick.id) {
      notify('error', `No hay nada listo ${lookedFor(meal, settings)}.`);
      return;
    }
    if (pick.id === currentRecipeId) {
      notify('ok', `Es la única lista ${lookedFor(meal, settings)}.`);
      return;
    }
    seen.current = pick.seen;
    const open = () => navigate(`/receta/${encodeURIComponent(pick.id!)}`, {}, { replace: Boolean(currentRecipeId) });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { open(); return; }
    // The die tumbles through its numbers and lands on one; then the recipe opens.
    setRolling(true);
    let last = number;
    for (let step = 1; step <= 8; step += 1) {
      timers.current.push(window.setTimeout(() => { last = otherNumber(last); setNumber(last); }, step * 75));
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
      <svg className={styles.die} viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <clipPath id={`${id}-shape`}><polygon points={OUTLINE} /></clipPath>
          <linearGradient id={`${id}-pearl`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffd3ef" />
            <stop offset=".35" stopColor="#fff1bf" />
            <stop offset=".7" stopColor="#d8cbff" />
            <stop offset="1" stopColor="#ffd9b8" />
          </linearGradient>
          <radialGradient id={`${id}-light`} cx="34%" cy="22%" r="62%">
            <stop offset="0" stopColor="#fff" stopOpacity=".55" />
            <stop offset=".4" stopColor="#fff" stopOpacity=".1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".8" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {FACES.map(([corners, fill]) => <polygon key={corners} className={styles.facet} points={corners} fill={fill} />)}
        <g clipPath={`url(#${id}-shape)`}>
          <rect className={styles.pearl} width="100" height="100" fill={`url(#${id}-pearl)`} />
          <rect width="100" height="100" fill={`url(#${id}-light)`} />
          <g className={styles.shine}><rect x="-48" y="-10" width="22" height="120" transform="skewX(-18)" fill={`url(#${id}-shine)`} /></g>
        </g>
        <polygon className={styles.outline} points={OUTLINE} />
        <text className={styles.number} x="50" y="58.5" textAnchor="middle">{number}</text>
        <path className={styles.sparkle} d="M82 4l1.9 5.1 5.1 1.9-5.1 1.9L82 18l-1.9-5.1L75 11l5.1-1.9Z" />
      </svg>
    </button>
  );
}
