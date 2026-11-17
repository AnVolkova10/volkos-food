import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './Icon';
import ui from './ui.module.css';
import styles from './Sheet.module.css';

type SheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
  wide?: boolean;
};

const CLOSE_MS = 240;

// A panel that slides in from the side (from below on a phone). Its content
// stays mounted while closed, so an unfinished form is still there on return.
export function Sheet({ open, title, onClose, children, busy = false, wide = false }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open) {
      if (!element.open) {
        element.showModal();
        // Start typing right away where the panel asks for it; otherwise rest on the panel, not on "close".
        (element.querySelector<HTMLElement>('[data-autofocus]:not(:disabled)') ?? panel.current)?.focus({ preventScroll: true });
      }
      return;
    }
    if (!element.open) return;
    setClosing(true);
    const timer = window.setTimeout(() => { element.close(); setClosing(false); }, CLOSE_MS);
    return () => { window.clearTimeout(timer); setClosing(false); };
  }, [open]);

  const requestClose = () => { if (!busy) onClose(); };

  return (
    <dialog
      ref={dialog}
      className={`${styles.dialog} ${wide ? styles.wide : ''} ${closing ? styles.closing : ''}`}
      aria-label={title}
      onCancel={event => { event.preventDefault(); requestClose(); }}
      onClick={event => { if (event.target === dialog.current) requestClose(); }}
    >
      <div ref={panel} className={styles.panel} tabIndex={-1}>
        <header className={styles.header}>
          <h2>{title}</h2>
          <button type="button" className={ui.icon} onClick={requestClose} disabled={busy} aria-label="Cerrar"><Icon name="close" /></button>
        </header>
        <div className={styles.body}>{children}</div>
      </div>
    </dialog>
  );
}
