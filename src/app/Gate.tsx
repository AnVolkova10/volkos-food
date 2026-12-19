import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import ui from '@/components/ui.module.css';
import page from '@/screens/page.module.css';
import { DEMO } from '@/services/mode';
import { useStore } from '@/store/useStore';
import styles from './Gate.module.css';

type Answer = 'none' | 'waiting' | 'wrong' | 'unreachable' | 'unsaved';

// Only screen readers hear what happened; on screen the door says it.
const SPOKEN: Record<Answer, string> = {
  none: '',
  waiting: '',
  wrong: 'Esa no es la clave.',
  unreachable: 'No hubo respuesta. Probá otra vez.',
  unsaved: 'La clave está bien, pero este navegador no deja guardarla.',
};

// The kitchen door. No words: it knocks while it waits for an answer, shakes at a wrong key, knocks twice and stops
// when nobody answers, and swings open for the right one.
// - On Ángela's devices it stands in for the app while the sheet has not let the device in, as always.
// - In the prueba (since 19/12) a visitor opens it from «Entrar con la clave», over the copy of the kitchen. The real
//   sheet checks the key; when it opens, the page reloads into the app, and «Volver a la prueba» closes it.
export function Gate({ onGone, onClose }: { onGone: () => void; onClose?: () => void }) {
  const access = useStore(state => state.access);
  const unlock = useStore(state => state.unlock);
  const [key, setKey] = useState('');
  const [answer, setAnswer] = useState<Answer>('none');
  const [attempts, setAttempts] = useState(0);
  const [admitted, setAdmitted] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const open = DEMO ? admitted : access === 'open';
  // The form keeps its place from the start and comes in once the door asks for the key; it stays while the door
  // opens for a key that was right. A visitor came for it: it is there at once.
  const showForm = DEMO || access === 'locked' || answer !== 'none';
  const door = open ? 'open'
    : (!DEMO && access === 'asking') || answer === 'waiting' ? 'knocking'
    : answer === 'wrong' ? 'wrong'
    : 'closed';

  useEffect(() => { if (DEMO || access === 'locked') input.current?.focus(); }, [access]);
  useEffect(() => {
    if (!onClose || open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = key.trim();
    if (!typed || answer === 'waiting') return;
    setAnswer('waiting');
    const result = await unlock(typed);
    if (result === 'open') {
      if (DEMO) setAdmitted(true);
      return;
    }
    setAnswer(result);
    setAttempts(count => count + 1);
    if (result === 'wrong') setKey('');
    input.current?.focus();
  };

  return (
    <div
      className={styles.gate}
      data-door={door}
      inert={open}
      role={DEMO ? 'dialog' : undefined}
      aria-modal={DEMO || undefined}
      aria-label={DEMO ? 'Entrar con la clave' : undefined}
      onAnimationEnd={event => { if (open && event.target === event.currentTarget) onGone(); }}
    >
      {onClose && !open ? (
        <button type="button" className={`${ui.quiet} ${ui.small} ${styles.back}`} onClick={onClose}>
          <Icon name="arrow-left" size={17} /> Volver a la prueba
        </button>
      ) : null}
      <div className={`${page.cloth} ${styles.card}`}>
        <p className={styles.brand}>volkos<span>food</span><i>.</i></p>
        {/* Remounting on each answer plays the shake, or the two knocks, again. */}
        <div key={attempts} className={styles.doorway} aria-hidden="true">
          <span className={styles.light} />
          <span className={styles.leaf}>
            <span className={styles.panelTop} />
            <span className={styles.panelBottom} />
            <span className={styles.knocker} />
            <span className={styles.knob} />
          </span>
        </div>
        <h1 className={styles.title}>Knock, knock</h1>
        <p className={ui.visuallyHidden} role="status">{SPOKEN[answer]}</p>
        <form className={styles.form} data-shown={showForm || undefined} onSubmit={submit}>
          <input
            ref={input}
            className={ui.input}
            type="password"
            autoComplete="current-password"
            aria-label="Clave"
            placeholder="****"
            value={key}
            readOnly={answer === 'waiting' || open}
            onChange={event => setKey(event.target.value)}
          />
          <button type="submit" className={ui.button} disabled={!key.trim() || answer === 'waiting' || open}>
            {answer === 'waiting' && !open ? <span className={ui.spinner} /> : null} Entrar
          </button>
        </form>
      </div>
    </div>
  );
}
