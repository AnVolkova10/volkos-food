import { useEffect } from 'react';
import { useStore } from '@/store/useStore';
import type { Toast } from '@/store/useStore';
import { Icon } from './Icon';
import styles from './Toasts.module.css';

export function Toasts() {
  const toasts = useStore(state => state.toasts);
  return (
    <div className={styles.stack} role="status" aria-live="polite">
      {toasts.map(toast => <ToastCard key={toast.id} toast={toast} />)}
    </div>
  );
}

function ToastCard({ toast }: { toast: Toast }) {
  const dismiss = useStore(state => state.dismissToast);
  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(toast.id), toast.tone === 'error' ? 7000 : 2600);
    return () => window.clearTimeout(timer);
  }, [dismiss, toast.id, toast.tone]);
  return (
    <div className={`${styles.toast} ${toast.tone === 'error' ? styles.error : ''}`}>
      <Icon name={toast.tone === 'error' ? 'alert' : 'check'} size={18} />
      <span>{toast.message}</span>
      <button type="button" onClick={() => dismiss(toast.id)} aria-label="Cerrar aviso"><Icon name="close" size={16} /></button>
    </div>
  );
}
