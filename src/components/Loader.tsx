import orange from '@/assets/loader-orange.webp';
import styles from './Loader.module.css';

// The app's loader (Sprint 14, Ángela, 26/11): the orange of the icon bounces on the floor while the sheet comes. One
// for everything that waits for the sheet; buttons keep their small spinner. Its whole look is here and in
// Loader.module.css, apart from where it is used, so it can be redrawn (by Fable) without touching the screens. The
// orange is a small copy of the table's (docs/ilustraciones/dibujos/orange.webp), small enough to travel inside the
// app, so it shows at once even before the drawings of the table arrive.
export function Loader({ label, inline = false }: { label: string; inline?: boolean }) {
  return (
    <div className={`${styles.loader} ${inline ? styles.inline : ''}`} role="status">
      <span className={styles.ball} aria-hidden="true">
        <span className={styles.shadow} />
        <img className={styles.orange} src={orange} alt="" draggable={false} />
      </span>
      <p>{label}</p>
    </div>
  );
}
