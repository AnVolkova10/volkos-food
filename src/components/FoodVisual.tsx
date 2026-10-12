import { useState } from 'react';
import { fallbackArtwork, foodArtwork } from '@/utils/foodArtwork';
import styles from './FoodVisual.module.css';

type FoodVisualProps = { name?: string; value?: string; category?: string; kind?: string; className?: string; symbol?: string };

export function FoodVisual({ name = '', value = '', category = '', kind = 'ingredient', className, symbol }: FoodVisualProps) {
  const [failedSource, setFailedSource] = useState('');
  const isImage = /^(https?:\/\/|\/|\.\/|\.\.\/)/i.test(value) || /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(value);
  const artwork = foodArtwork(name, value);
  return <span className={`${styles.root} ${className ?? styles.defaultSize}`} aria-hidden="true">
    {isImage && failedSource !== value ? <img className={styles.image} src={value} alt="" loading="lazy" onError={() => setFailedSource(value)} />
      : artwork && !symbol ? <span className={styles.art} style={{ backgroundImage: `url("${artwork.sheet}")`, backgroundPosition: `${artwork.index % 6 * 20}% ${Math.floor(artwork.index / 6) * 20}%` }} />
      : <svg className={styles.image} viewBox="0 0 80 80"><use href={`/images/food-symbols.svg#${symbol ?? fallbackArtwork(category, kind)}`} /></svg>}
  </span>;
}
