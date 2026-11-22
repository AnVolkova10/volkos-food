import type { CSSProperties, ReactNode } from 'react';
import atlasUrl from '@/assets/food-atlas.webp';
import householdUrl from '@/assets/household-atlas.webp';
import packagingUrl from '@/assets/packaging-atlas.webp';
import { artworkByKey, artworkFor, ATLAS_COLUMNS, ATLAS_ROWS, HOUSEHOLD_COLUMNS, HOUSEHOLD_ROWS, PACKAGING_ROWS, fallbackSymbol } from '@/utils/foodArtwork';
import type { FallbackSymbol } from '@/utils/foodArtwork';
import styles from './FoodVisual.module.css';

type FoodVisualProps = {
  // The food: its drawing comes from its id. Without one, or before it is drawn, its category's symbol.
  id?: string;
  // A drawing of the atlas by name, for what is not a food (the icons of the menu).
  art?: string;
  category?: string;
  kind?: string;
  // Share of the object that is left (0–1). A started one keeps its whole shape, in grey.
  fill?: number;
  ghost?: boolean;
  className?: string;
};

export function FoodVisual({ id = '', art = '', category = '', kind = 'ingredient', fill = 1, ghost = false, className }: FoodVisualProps) {
  const artwork = art ? artworkByKey(art) : artworkFor(id);
  const height = artwork ? artwork.height : 84;

  const content: ReactNode = artwork
    ? <span className={styles.sprite} style={spriteStyle(artwork)} />
    : <Symbol name={fallbackSymbol(category, kind)} />;

  const partial = !ghost && fill < 1;
  // 'grey' draws a started object whole and grey. 'level' keeps colour up to what is left.
  const level = (100 - height) / 2 + Math.max(0, Math.min(1, fill)) * height;
  const mask = `linear-gradient(to top, #000 ${level - 1.5}%, transparent ${level + 1.5}%)`;
  const coloured = !ghost && (!partial || FRACTION_STYLE === 'level');

  return (
    <span className={`${styles.root} ${className ?? ''}`} aria-hidden="true">
      {partial || ghost ? <span className={`${styles.layer} ${ghost ? styles.ghost : styles.drained}`}>{content}</span> : null}
      {coloured ? <span className={styles.layer} style={partial ? { maskImage: mask, WebkitMaskImage: mask } : undefined}>{content}</span> : null}
    </span>
  );
}

const FRACTION_STYLE: 'grey' | 'level' = 'level';

function spriteStyle(artwork: NonNullable<ReturnType<typeof artworkFor>>): CSSProperties {
  const atlas = 'household' in artwork ? artwork.household : 'classic';
  const { url, columns, rows } = spriteSheets[atlas];
  const column = artwork.index % columns;
  const row = Math.floor(artwork.index / columns);
  return {
    backgroundImage: `url("${url}")`,
    backgroundSize: `${columns * 100}% ${rows * 100}%`,
    backgroundPosition: `${(column / (columns - 1)) * 100}% ${(row / (rows - 1)) * 100}%`,
  };
}

const spriteSheets = {
  classic: { url: atlasUrl, columns: ATLAS_COLUMNS, rows: ATLAS_ROWS },
  original: { url: householdUrl, columns: HOUSEHOLD_COLUMNS, rows: HOUSEHOLD_ROWS },
  packaging: { url: packagingUrl, columns: HOUSEHOLD_COLUMNS, rows: PACKAGING_ROWS },
};

// Fetch the atlas while the data is still on its way.
new Image().src = atlasUrl;

// Own drawings for anything without an illustration yet.
function Symbol({ name }: { name: FallbackSymbol }) {
  return <svg className={styles.image} viewBox="0 0 80 80">{SYMBOLS[name]}</svg>;
}

const SYMBOLS: Record<FallbackSymbol, ReactNode> = {
  jar: <>
    <path d="M25 16h30v8c6 4 8 8 8 16v23c0 7-6 10-23 10s-23-3-23-10V40c0-8 2-12 8-16Z" fill="#c99c62" stroke="#865f3b" strokeWidth="2" />
    <path d="M22 39h36v22c-8 5-28 5-36 0Z" fill="#e3c592" />
    <rect x="22" y="9" width="36" height="12" rx="4" fill="#aa7d45" />
    <path d="M28 28v31" fill="none" stroke="#f8e3bc" strokeWidth="4" strokeLinecap="round" />
  </>,
  bottle: <>
    <path d="M31 9h18v17l9 13v28q-18 9-36 0V39l9-13Z" fill="#bdb162" stroke="#827942" strokeWidth="2" />
    <rect x="30" y="6" width="20" height="9" rx="3" fill="#a77d48" />
    <path d="M29 40v22" stroke="#f1e7b4" strokeWidth="4" strokeLinecap="round" />
    <rect x="24" y="45" width="32" height="14" rx="2" fill="#f3dfb6" />
  </>,
  produce: <>
    <path d="M39 27C20 13 9 35 15 54c6 21 22 15 25 15s20 7 26-15C73 34 59 14 42 27Z" fill="#d77840" stroke="#a8502b" strokeWidth="2" />
    <path d="M40 29c-3-10 0-17 4-21" stroke="#76634a" strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M42 20c0-15 17-17 21-11-1 13-15 17-21 11" fill="#a4b57a" />
    <path d="M23 34q-5 10-2 17" stroke="#eaaa74" strokeWidth="5" fill="none" strokeLinecap="round" />
  </>,
  tool: <>
    <path d="m50 49 20 20" stroke="#715f53" strokeWidth="12" strokeLinecap="round" />
    <circle cx="32" cy="32" r="26" fill="#82776a" stroke="#5d5047" strokeWidth="3" />
    <circle cx="32" cy="32" r="20" fill="#a39787" />
    <path d="M18 31c0-8 6-14 14-14" stroke="#c5b9a4" strokeWidth="3" fill="none" strokeLinecap="round" />
  </>,
  paper: <>
    <path d="m16 12 47 5-5 52-48-7Z" fill="#efe6d8" stroke="#b5a695" strokeWidth="2" />
    <path d="m22 17 42 9-9 44-41-9Z" fill="#fff4e6" stroke="#cbbdaf" strokeWidth="1.5" />
    <path d="m26 29 26 5m-28 5 26 5m-28 5 26 5" stroke="#dfd0bd" strokeWidth="1.2" />
  </>,
  dish: <>
    <circle cx="40" cy="40" r="34" fill="#efd0a8" stroke="#be9266" strokeWidth="2" />
    <circle cx="40" cy="40" r="26" fill="#f9e4c7" stroke="#dec098" strokeWidth="2" />
    <path d="M21 43c5-22 26-27 36-12 8 15-4 30-21 27-10-2-16-7-15-15" fill="#b5bf86" />
    <path d="m27 37 10-6 7 10-10 8Z" fill="#e6b45e" />
    <circle cx="49" cy="46" r="7" fill="#d47044" />
  </>,
};
