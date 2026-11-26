import { useState } from 'react';
import { navigate, openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { RecipePlate, usePlateItems } from '@/components/RecipePlate';
import ui from '@/components/ui.module.css';
import { readWriteKey, saveWriteKey } from '@/services/writeKey';
import { QUICK_MINUTES } from '@/domain/randomRecipe';
import { useMatSettings } from '@/store/useMatSettings';
import { useRandomSettings } from '@/store/useRandomSettings';
import { useRecipeStaples } from '@/store/useRecipeStaples';
import { RESOURCE_KEYS, selectSyncing, useStore } from '@/store/useStore';
import type { ResourceKey } from '@/store/useStore';
import type { DataIssue, Item } from '@/types';
import { timeAgo } from '@/utils/dates';
import styles from './SettingsPanel.module.css';

const LABELS: Record<ResourceKey, string> = {
  items: 'Alimentos y objetos',
  inventory: 'Cantidades',
  availableRecipes: 'Qué se puede cocinar',
  recipeItems: 'Ingredientes de recetas',
  recipes: 'Recetas',
  itemPrices: 'Precios',
};

// The key this device sends with every save. It only matters once WRITE_KEY is set in Apps Script.
// The key that opens the kitchen on this device. Changing or removing it asks the backend again right away: if it
// no longer lets the device in, the door takes the place of the app.
function WriteKeySection({ notify, reload }: { notify: (tone: 'ok' | 'error', message: string) => void; reload: () => void }) {
  const [saved, setSaved] = useState(() => readWriteKey());
  const [draft, setDraft] = useState('');
  const store = (value: string, message: string) => {
    if (!saveWriteKey(value)) { notify('error', 'Este navegador no deja guardar la clave.'); return; }
    setSaved(readWriteKey());
    setDraft('');
    notify('ok', message);
    reload();
  };
  return (
    <section>
      <div className={styles.heading}><h3>Clave</h3></div>
      <p className={ui.hint}>
        {saved
          ? 'Este dispositivo tiene la clave: puede ver la cocina y guardar. Si la borrás o la cambiás por una que no es, la app vuelve a pedirla.'
          : 'Este dispositivo no tiene clave y hoy la cocina no la pide. Si cargás la propiedad WRITE_KEY en Apps Script, va a hacer falta para ver y para guardar.'}
      </p>
      <form className={styles.keyForm} onSubmit={event => { event.preventDefault(); if (draft.trim()) store(draft, 'Clave guardada en este dispositivo'); }}>
        <input className={ui.input} type="password" autoComplete="off" value={draft} onChange={event => setDraft(event.target.value)} placeholder={saved ? 'Cambiar la clave' : 'Escribí la clave'} aria-label="Clave" />
        <button type="submit" className={`${ui.quiet} ${ui.small}`} disabled={!draft.trim()}>Guardar</button>
        {saved ? <button type="button" className={`${ui.ghost} ${ui.small}`} onClick={() => store('', 'Clave borrada de este dispositivo')}>Borrar</button> : null}
      </form>
    </section>
  );
}

// Where the table puts what ran out (Ángela, 26/11): at the end of its own tray, or all together, as before.
function MatSection() {
  const { outTray, setOutTray } = useMatSettings();
  return (
    <section>
      <div className={styles.heading}><h3>La mesa</h3></div>
      <p className={ui.hint}>Lo que se terminó va al final de su bandeja, más chico, en el hueco que deja. Esta casilla vale para este dispositivo.</p>
      <label className={ui.check}>
        <input type="checkbox" checked={outTray} onChange={event => setOutTray(event.target.checked)} />
        Todo junto en la bandeja «Se terminó», como antes
      </label>
    </section>
  );
}

// The checks of the recipe at random (Ángela, 25/11), off to begin with.
function RandomSection() {
  const { withGreengrocer, lunchOrDinner, quick, change } = useRandomSettings();
  return (
    <section>
      <div className={styles.heading}><h3>Receta al azar</h3></div>
      <p className={ui.hint}>El botón del dado abre una receta lista para la comida de esta hora. Estas casillas valen para este dispositivo.</p>
      <label className={ui.check}>
        <input type="checkbox" checked={withGreengrocer} onChange={event => change({ withGreengrocer: event.target.checked })} />
        También las de «A la verdulería»
      </label>
      <label className={ui.check}>
        <input type="checkbox" checked={lunchOrDinner} onChange={event => change({ lunchOrDinner: event.target.checked })} />
        Almuerzo o cena, a cualquier hora
      </label>
      <label className={ui.check}>
        <input type="checkbox" checked={quick} onChange={event => change({ quick: event.target.checked })} />
        Rápidas: {QUICK_MINUTES} minutos o menos
      </label>
    </section>
  );
}

// What the recipe form keeps at hand above its finder (Ángela, 25/11: salt, oil and garlic). Like the dice's checks,
// for this device.
function AtHandSection({ items }: { items: Item[] }) {
  const { ids, change } = useRecipeStaples();
  const active = items.filter(item => item.active);
  const chosen = ids.map(id => active.find(item => item.id === id)).filter((item): item is Item => Boolean(item));
  const others = active.filter(item => !ids.includes(item.id)).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return (
    <section>
      <div className={styles.heading}><h3>A mano en las recetas</h3></div>
      <p className={ui.hint}>Van arriba del buscador de la receta, para sumarlos con un toque. Valen para este dispositivo.</p>
      {chosen.length > 0 ? (
        <ul className={styles.list} style={{ marginTop: 10 }}>
          {chosen.map(item => (
            <li key={item.id}>
              <FoodVisual className={styles.art} id={item.id} category={item.cat} kind={item.kind} />
              <span className={styles.grow}><strong>{item.name}</strong></span>
              <button type="button" className={ui.icon} aria-label={`Sacar ${item.name}`} onClick={() => change(ids.filter(id => id !== item.id))}><Icon name="close" size={18} /></button>
            </li>
          ))}
        </ul>
      ) : null}
      <select className={ui.select} style={{ marginTop: 10 }} value="" aria-label="Sumar algo a mano" onChange={event => { if (event.target.value) change([...ids, event.target.value]); }}>
        <option value="">Sumar otro…</option>
        {others.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </section>
  );
}

// Where the data comes from and whether the sheet has anything to fix.
export function SettingsPanel() {
  const state = useStore();
  const syncing = useStore(selectSyncing);
  const plateItems = usePlateItems();
  const [restoring, setRestoring] = useState<string | null>(null);
  // «Archivados» is a long list by now: it opens with a tap, and starts closed each time Ajustes opens (Ángela, 25/11).
  const [archivedOpen, setArchivedOpen] = useState(false);
  const archived = state.items.filter(item => !item.active);
  const archivedRecipes = state.recipes.filter(recipe => !recipe.active);
  const restore = async (recipeId: string, name: string) => {
    setRestoring(recipeId);
    const result = await state.saveRecipe({ originalId: recipeId, recipe: { active: true } });
    setRestoring(null);
    state.notify(result.ok ? 'ok' : 'error', result.ok ? `${name} volvió al recetario` : result.error.message);
  };
  const issues = new Map<string, DataIssue>();
  for (const key of RESOURCE_KEYS) {
    for (const entry of state.status[key].issues) issues.set(`${entry.tab}:${entry.row}:${entry.code}:${entry.message}`, entry);
  }

  return (
    <div className={styles.panel}>
      <section>
        <div className={styles.heading}>
          <h3>Planilla</h3>
          <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => void state.loadAll(true)} disabled={syncing}>
            {syncing ? <span className={ui.spinner} /> : <Icon name="refresh" size={16} />} Actualizar todo
          </button>
        </div>
        <ul className={styles.list}>
          {RESOURCE_KEYS.map(key => {
            const status = state.status[key];
            return (
              <li key={key}>
                <span className={styles.dot} data-state={status.error ? 'error' : status.fresh ? 'ok' : 'cache'} aria-hidden="true" />
                <span className={styles.grow}>
                  <strong>{LABELS[key]}</strong>
                  <small>
                    {status.error ? status.error.message
                      : status.loading ? 'Leyendo…'
                      : status.fresh ? `Al día · ${timeAgo(status.updatedAt)}`
                      : status.loaded ? `Guardado de la última vez · ${timeAgo(status.updatedAt)}` : 'Todavía sin leer'}
                  </small>
                </span>
                <span className={ui.count}>{state[key].length}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <div className={styles.heading}><h3>Para revisar en la planilla</h3></div>
        {issues.size === 0 ? <p className={ui.hint}>Nada: los datos están en orden.</p> : (
          <ul className={styles.list}>
            {[...issues.values()].map((entry, index) => (
              <li key={index}>
                <span className={styles.dot} data-state={entry.severity === 'error' ? 'error' : 'cache'} aria-hidden="true" />
                <span className={styles.grow}>
                  <strong>{entry.message}</strong>
                  <small>{[entry.tab, entry.row ? `fila ${entry.row}` : '', entry.field].filter(Boolean).join(' · ')}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {archived.length > 0 || archivedRecipes.length > 0 ? (
        <section>
          <div className={styles.heading}>
            <h3>
              <button type="button" className={styles.toggle} aria-expanded={archivedOpen} aria-controls="archived-list" onClick={() => setArchivedOpen(open => !open)}>
                Archivados <span className={ui.count}>{archivedRecipes.length + archived.length}</span><Icon name="chevron-down" size={16} />
              </button>
            </h3>
          </div>
          <ul id="archived-list" className={styles.list} hidden={!archivedOpen}>
            {archivedRecipes.map(recipe => (
              <li key={`recipe:${recipe.id}`}>
                <RecipePlate className={styles.art} items={plateItems(recipe.id)} muted />
                <span className={styles.grow}><strong>{recipe.name}</strong><small>Receta</small></span>
                <button type="button" className={`${ui.ghost} ${ui.small}`} onClick={() => navigate(`/receta/${encodeURIComponent(recipe.id)}`)}>Ver</button>
                <button type="button" className={`${ui.quiet} ${ui.small}`} disabled={restoring !== null} onClick={() => void restore(recipe.id, recipe.name)}>
                  {restoring === recipe.id ? <span className={ui.spinner} /> : null} Recuperar
                </button>
              </li>
            ))}
            {archived.map(item => (
              <li key={item.id}>
                <FoodVisual className={styles.art} id={item.id} category={item.cat} kind={item.kind} ghost />
                <span className={styles.grow}><strong>{item.name}</strong></span>
                <button type="button" className={`${ui.ghost} ${ui.small}`} onClick={() => openPanel('alimento', item.id)}>Editar</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <MatSection />
      <RandomSection />

      <AtHandSection items={state.items} />

      <WriteKeySection notify={state.notify} reload={() => void state.loadAll(true)} />

      <section>
        <div className={styles.heading}><h3>Este dispositivo</h3></div>
        <p className={ui.hint}>La app guarda una copia de la última lectura para abrir al instante. Si ves algo raro, borrala y volvé a leer la planilla.</p>
        <button type="button" className={`${ui.quiet} ${ui.small}`} style={{ marginTop: 10 }} onClick={() => { state.clearCache(); void state.loadAll(true); state.notify('ok', 'Copia borrada: leyendo la planilla'); }}>
          <Icon name="trash" size={16} /> Borrar la copia guardada
        </button>
      </section>
    </div>
  );
}
