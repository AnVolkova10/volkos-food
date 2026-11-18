import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import ui from '@/components/ui.module.css';
import page from '@/screens/page.module.css';
import { useStore } from '@/store/useStore';
import styles from './Gate.module.css';

type Answer = 'none' | 'waiting' | 'wrong' | 'unreachable';

const LINES = {
  asking: '',
  closed: '',
  waiting: 'Preguntando adentro…',
  wrong: 'Esa no es la clave. Probá otra vez.',
  unreachable: 'No hubo respuesta. Revisá la conexión y probá otra vez.',
  open: '¡Pasá!',
};

// The kitchen door: it stands in for the app while the backend has not let this device in, and opens when it does.
export function Gate({ onGone }: { onGone: () => void }) {
  const access = useStore(state => state.access);
  const unlock = useStore(state => state.unlock);
  const [key, setKey] = useState('');
  const [answer, setAnswer] = useState<Answer>('none');
  const [attempts, setAttempts] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const open = access === 'open';
  // The form keeps its place from the start and comes in once the door asks for the key; it stays while the door
  // opens for a key that was right.
  const showForm = access === 'locked' || answer !== 'none';
  const line = open ? 'open' : access === 'asking' ? 'asking' : answer === 'none' ? 'closed' : answer;
  const door = open ? 'open' : line === 'asking' || line === 'waiting' ? 'knocking' : line === 'wrong' ? 'wrong' : 'closed';

  useEffect(() => { if (access === 'locked') input.current?.focus(); }, [access]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = key.trim();
    if (!typed || answer === 'waiting') return;
    setAnswer('waiting');
    const result = await unlock(typed);
    if (result === 'open') return;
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
      onAnimationEnd={event => { if (open && event.target === event.currentTarget) onGone(); }}
    >
      <div className={`${page.cloth} ${styles.card}`}>
        <p className={styles.brand}>volkos<span>food</span><i>.</i></p>
        {/* Remounting on each refusal plays the shake again. */}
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
        <p className={styles.line} role={line === 'wrong' || line === 'unreachable' ? 'alert' : 'status'}>
          {LINES[line] ? <span key={line} className={styles.lineText}>{LINES[line]}</span> : null}
        </p>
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
