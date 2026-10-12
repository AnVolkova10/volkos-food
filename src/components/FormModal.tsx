import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import styles from './FormModal.module.css';

type FormModalProps = { open: boolean; title: string; busy: boolean; onClose: () => void; children: ReactNode };

export function FormModal({ open, title, busy, onClose, children }: FormModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  return <dialog ref={dialog} className={styles.dialog} aria-label={title} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className={styles.header}><h2>{title}</h2><button type="button" onClick={onClose} disabled={busy} aria-label="Cerrar formulario">×</button></div>
    <div className={styles.body}>{children}</div>
  </dialog>;
}
