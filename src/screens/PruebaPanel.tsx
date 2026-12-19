import { useEffect, useState } from 'react';
import { openPanel } from '@/app/router';
import { Icon } from '@/components/Icon';
import ui from '@/components/ui.module.css';
import { forgetPrueba, reloadAtTheTable } from '@/services/mode';
import styles from './PruebaPanel.module.css';

// The prueba (Ángela, 19/12): what it is, and its two ways out, the key or starting again. In its own panel, from the
// «Prueba» chip by the brand, and at the end of Ajustes.
export function PruebaPanel() {
  const [copiedAt, setCopiedAt] = useState('');
  const [confirming, setConfirming] = useState(false);
  // The copy's date travels with the prueba's piece of the app, already downloaded by the time this opens.
  useEffect(() => { void import('@/demo/browser').then(module => setCopiedAt(module.copiedAt)).catch(() => {}); }, []);
  const day = copiedAt ? new Date(copiedAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' }) : '';
  return (
    <div className={styles.panel}>
      <p>Es una copia de mi cocina{day ? ` del ${day}` : ''}: podés agregar alimentos y recetas, cocinar y comprar, como en la app de verdad.</p>
      <p>Lo que cambies queda solo en este navegador. A mi cocina de verdad no le llega nada.</p>
      <div className={styles.actions}>
        <button type="button" className={ui.button} onClick={() => openPanel('clave')}>Entrar con la clave</button>
        {confirming ? null : <button type="button" className={ui.quiet} onClick={() => setConfirming(true)}>Empezar de nuevo</button>}
      </div>
      {confirming ? (
        <div className={styles.confirm} role="group" aria-label="Empezar de nuevo">
          <p>Se borra lo que cambiaste y vuelve la copia de mi cocina.</p>
          <button type="button" className={`${ui.button} ${ui.small}`} onClick={() => { forgetPrueba(); reloadAtTheTable(); }}>Sí, empezar de nuevo</button>
          <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => setConfirming(false)}>No</button>
        </div>
      ) : null}
    </div>
  );
}

const NOTE_KEY = 'volkos-food:prueba-aviso';

// The notice a visitor finds on arriving (Ángela, 19/12), floating under the header, so the table keeps all its room.
// Once closed, it does not come back in that browser: the «Prueba» chip stays.
export function PruebaNote() {
  const [shown, setShown] = useState(() => { try { return localStorage.getItem(NOTE_KEY) !== 'visto'; } catch { return true; } });
  if (!shown) return null;
  const hide = () => {
    setShown(false);
    try { localStorage.setItem(NOTE_KEY, 'visto'); } catch { /* storage unavailable: it comes back next time */ }
  };
  return (
    <div className={styles.note} role="status">
      <p>Estás probando volkosfood con una copia de mi cocina: lo que cambies queda solo en este navegador.</p>
      <button type="button" className={`${ui.button} ${ui.small}`} onClick={() => openPanel('clave')}>Entrar con la clave</button>
      <button type="button" className={`${ui.icon} ${styles.noteClose}`} onClick={hide} aria-label="Entendido"><Icon name="close" size={18} /></button>
    </div>
  );
}
