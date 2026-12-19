import { useEffect, useRef, useState } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/Icon';
import { RandomButton } from '@/components/RandomButton';
import { Sheet } from '@/components/Sheet';
import { Toasts } from '@/components/Toasts';
import ui from '@/components/ui.module.css';
import { ItemForm } from '@/screens/ItemForm';
import { MatScreen } from '@/screens/MatScreen';
import { PruebaNote, PruebaPanel } from '@/screens/PruebaPanel';
import { useNewFood } from '@/screens/newFood';
import { RecipeDetailScreen } from '@/screens/RecipeDetailScreen';
import { RecipeForm } from '@/screens/RecipeForm';
import { RecipesScreen } from '@/screens/RecipesScreen';
import { SettingsPanel } from '@/screens/SettingsPanel';
import { ShoppingScreen } from '@/screens/ShoppingScreen';
import { DEMO, reloadAtTheTable } from '@/services/mode';
import { selectLastSync, selectSyncing, useStore } from '@/store/useStore';
import { timeAgo } from '@/utils/dates';
import { drawnOr } from '@/utils/foodArtwork';
import { Gate } from './Gate';
import { closePanel, closeSubPanel, navigate, openPanel, useRoute } from './router';
import styles from './App.module.css';

const SECTIONS: { path: string; label: string; icon: IconName }[] = [
  { path: '/', label: 'Mesa', icon: 'table' },
  { path: '/recetas', label: 'Recetas', icon: 'book' },
  { path: '/compras', label: 'Compras', icon: 'bag' },
];

const STALE_AFTER = 5 * 60_000;

// The kitchen, or its door while the backend has not let this device in. The door stays a moment over the kitchen
// to swing open.
export function App() {
  const access = useStore(state => state.access);
  const loadAll = useStore(state => state.loadAll);
  const [door, setDoor] = useState(access !== 'open');
  if (access !== 'open' && !door) setDoor(true);

  useEffect(() => { void loadAll(); }, [loadAll]);

  return (
    <>
      {access === 'open' ? <Kitchen /> : null}
      {door ? <Gate onGone={() => setDoor(false)} /> : null}
    </>
  );
}

function Kitchen() {
  const route = useRoute();
  const loadAll = useStore(state => state.loadAll);
  const syncing = useStore(selectSyncing);
  const lastSync = useStore(selectLastSync);
  const [busy, setBusy] = useState(false);
  const [visited, setVisited] = useState({ item: false, recipe: false });
  // Each time a food's editor opens it starts from the food as it is now, not from what was left in it last time
  // (or from what a save the sheet refused left, which the form takes back itself).
  const [itemEdit, setItemEdit] = useState<{ id: string; session: number }>();
  const [editingItemId, setEditingItemId] = useState<string>();
  // Each time a recipe's editor opens it starts from the recipe as it is, not from what was left in it last time.
  const [recipeEdit, setRecipeEdit] = useState<{ id: string; session: number }>();
  const [editingRecipe, setEditingRecipe] = useState(false);
  // «Duplicar» opens a form of its own each time, so a new recipe left half done in «Nueva receta» stays there.
  const [recipeCopy, setRecipeCopy] = useState<{ id: string; session: number }>();
  const [copyingRecipe, setCopyingRecipe] = useState(false);
  // Ajustes starts as new each time it opens: «Archivados» and «Planilla» closed, among others.
  const [settings, setSettings] = useState({ open: false, session: 0 });

  const recipeId = route.path.startsWith('/receta/') ? decodeURIComponent(route.path.slice('/receta/'.length)) : null;
  const section = recipeId || route.path === '/recetas' ? '/recetas' : route.path === '/compras' ? '/compras' : '/';
  const sectionIndex = SECTIONS.findIndex(candidate => candidate.path === section);
  const panel = route.params.panel;
  const openEditId = panel === 'alimento' ? route.params.id : undefined;
  const addingItem = panel === 'alimento' && !openEditId;
  const openRecipeEditId = panel === 'receta' ? route.params.id : undefined;
  const addingRecipe = panel === 'receta' && !openRecipeEditId;
  const openCopyId = panel === 'copia' ? route.params.id : undefined;
  // A new food over the recipe being written, which waits below as it was.
  const newFood = useNewFood(state => state.request);
  const addingFood = Boolean(panel) && route.params.sub === 'alimento';

  // Remember what was opened so a closing panel keeps its content while it slides away.
  if (openEditId !== editingItemId) {
    setEditingItemId(openEditId);
    if (openEditId) setItemEdit(current => ({ id: openEditId, session: (current?.session ?? 0) + 1 }));
  }
  if (addingItem && !visited.item) setVisited(current => ({ ...current, item: true }));
  if (addingRecipe && !visited.recipe) setVisited(current => ({ ...current, recipe: true }));
  if (Boolean(openRecipeEditId) !== editingRecipe) {
    setEditingRecipe(Boolean(openRecipeEditId));
    if (openRecipeEditId) setRecipeEdit(current => ({ id: openRecipeEditId, session: (current?.session ?? 0) + 1 }));
  }
  if ((panel === 'ajustes') !== settings.open) {
    setSettings(current => ({ open: panel === 'ajustes', session: current.session + (panel === 'ajustes' ? 1 : 0) }));
  }
  if (Boolean(openCopyId) !== copyingRecipe) {
    setCopyingRecipe(Boolean(openCopyId));
    if (openCopyId) setRecipeCopy(current => ({ id: openCopyId, session: (current?.session ?? 0) + 1 }));
  }

  useEffect(() => {
    const refreshIfStale = () => {
      const latest = selectLastSync(useStore.getState());
      if (document.visibilityState === 'visible' && (!latest || Date.now() - new Date(latest).getTime() > STALE_AFTER)) void loadAll(true);
    };
    document.addEventListener('visibilitychange', refreshIfStale);
    return () => document.removeEventListener('visibilitychange', refreshIfStale);
  }, [loadAll]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [route.path]);
  // Once the page scrolls, the header takes a band of the floor's orange behind it (App.module.css).
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  // After a reload there is no recipe waiting for the food: the address forgets it.
  useEffect(() => { if (addingFood && !newFood) closeSubPanel(); }, [addingFood, newFood]);

  const close = () => { if (!busy) closePanel(); };

  return (
    <div className={styles.app}>
      <a href="#contenido" className={styles.skip}>Ir al contenido</a>
      <header className={styles.header} data-scrolled={scrolled || undefined}>
        <div className={styles.brandRow}>
          <button type="button" className={styles.brand} onClick={() => navigate('/')} aria-label="volkosfood, ir a la mesa">
            volkos<span>food</span><i>.</i>
          </button>
          {/* A visitor's reminder that this is the prueba, and the way to its panel (Ángela, 19/12). */}
          {DEMO ? <button type="button" className={styles.prueba} onClick={() => openPanel('prueba')} aria-label="Prueba: qué es y cómo entrar con la clave">Prueba</button> : null}
        </div>
        <nav className={styles.nav} aria-label="Secciones" style={{ '--index': sectionIndex } as React.CSSProperties}>
          <span className={styles.navIndicator} aria-hidden="true" />
          {SECTIONS.map(candidate => (
            <button key={candidate.path} type="button" className={styles.navLink} aria-current={candidate.path === section ? 'page' : undefined} onClick={() => navigate(candidate.path)}>
              <Icon name={candidate.icon} size={19} /><span>{candidate.label}</span>
            </button>
          ))}
          <AddMenu className={styles.navAdd} />
          <button type="button" className={`${styles.navLink} ${styles.navSettings}`} onClick={() => openPanel('ajustes')}>
            <Icon name="settings" size={19} /><span>Ajustes</span>
          </button>
        </nav>
        <div className={styles.tools}>
          <button type="button" className={ui.icon} onClick={() => void loadAll(true)} disabled={syncing} data-syncing={syncing || undefined} aria-label="Actualizar" title={lastSync ? `Actualizado ${timeAgo(lastSync)}` : 'Actualizar'}>
            <Icon name="refresh" size={19} className={styles.syncIcon} />
          </button>
          <button type="button" className={`${ui.icon} ${styles.desktopOnly}`} onClick={() => openPanel('ajustes')} aria-label="Ajustes" title="Ajustes"><Icon name="settings" size={19} /></button>
          <AddMenu className={styles.desktopOnly} labelled />
        </div>
      </header>

      <main id="contenido" className={styles.main}>
        {recipeId ? <RecipeDetailScreen key={recipeId} recipeId={recipeId} cooking={panel === 'cocinar'} />
          : section === '/recetas' ? <RecipesScreen ingredientId={route.params.con ?? null} />
          : section === '/compras' ? <ShoppingScreen />
          : <MatScreen />}
      </main>
      <RandomButton hidden={Boolean(panel)} currentRecipeId={recipeId} />

      {visited.item ? (
        <Sheet open={addingItem} title="Nuevo alimento" busy={busy} onClose={close}>
          <ItemForm suggestedName={addingItem ? route.params.nombre : undefined} onBusyChange={addingItem ? setBusy : undefined} onDone={closePanel} />
        </Sheet>
      ) : null}
      <Sheet open={Boolean(openEditId)} title="Editar" busy={busy} onClose={close}>
        {itemEdit ? <ItemForm key={`${itemEdit.id}:${itemEdit.session}`} itemId={itemEdit.id} open={Boolean(openEditId)} onDone={closePanel} /> : null}
      </Sheet>
      {visited.recipe ? (
        <Sheet open={addingRecipe} title="Nueva receta" busy={busy} wide onClose={close}>
          <RecipeForm onBusyChange={addingRecipe ? setBusy : undefined} onSaved={id => navigate(`/receta/${encodeURIComponent(id)}`, {}, { replace: true })} />
        </Sheet>
      ) : null}
      <Sheet open={Boolean(openRecipeEditId)} title="Editar receta" busy={busy} wide onClose={close}>
        {recipeEdit ? <RecipeForm key={`${recipeEdit.id}:${recipeEdit.session}`} recipeId={recipeEdit.id} onBusyChange={openRecipeEditId ? setBusy : undefined} onSaved={() => closePanel()} /> : null}
      </Sheet>
      <Sheet open={Boolean(openCopyId)} title="Duplicar receta" busy={busy} wide onClose={close}>
        {recipeCopy ? (
          <RecipeForm key={`${recipeCopy.id}:${recipeCopy.session}`} copyOf={recipeCopy.id} onBusyChange={openCopyId ? setBusy : undefined}
            onSaved={id => navigate(`/receta/${encodeURIComponent(id)}`, {}, { replace: true })} />
        ) : null}
      </Sheet>
      <Sheet open={addingFood && Boolean(newFood)} title="Nuevo alimento" busy={busy} onClose={closeSubPanel}>
        {newFood ? (
          <ItemForm key={newFood.session} suggestedName={newFood.name} suggestedKind={newFood.kind} onBusyChange={addingFood ? setBusy : undefined}
            onCreated={newFood.onCreated} onDone={closeSubPanel} />
        ) : null}
      </Sheet>
      <Sheet open={panel === 'ajustes'} title="Ajustes" onClose={closePanel}>
        <SettingsPanel key={settings.session} />
      </Sheet>
      {DEMO ? <>
        <Sheet open={panel === 'prueba'} title="Estás probando volkosfood" onClose={closePanel}>
          <PruebaPanel />
        </Sheet>
        <PruebaNote />
        {/* The real sheet checks the key; once the door opens, the page loads again into the app. */}
        {panel === 'clave' ? <Gate onGone={reloadAtTheTable} onClose={closePanel} /> : null}
      </> : null}
      <Toasts />
    </div>
  );
}

function AddMenu({ className = '', labelled = false }: { className?: string; labelled?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); root.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const choose = (panel: string) => { setOpen(false); openPanel(panel); };
  return (
    <div ref={root} className={`${styles.add} ${className}`}>
      <button type="button" className={styles.addButton} aria-haspopup="menu" aria-expanded={open} aria-label={labelled ? undefined : 'Agregar'} onClick={() => setOpen(current => !current)}>
        <Icon name="plus" size={labelled ? 19 : 24} />{labelled ? 'Agregar' : null}
      </button>
      {open ? (
        <div className={styles.addMenu} role="menu">
          <button type="button" role="menuitem" onClick={() => choose('alimento')}>
            <FoodVisual className={styles.addArt} id="orange" />
            <span><strong>Alimento</strong><small>O un utensilio, o un insumo</small></span>
          </button>
          <button type="button" role="menuitem" onClick={() => choose('receta')}>
            {/* A recipe book of its own comes in Astra's next batch (Ángela, 26/11); until then, the pan. */}
            <FoodVisual className={styles.addArt} id={drawnOr('recipe_book', 'frying_pan')} />
            <span><strong>Receta</strong><small>Con lo que ya tenés cargado</small></span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
