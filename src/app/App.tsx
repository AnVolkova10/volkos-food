import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/Icon';
import { FormModal } from '@/components/FormModal';
import { AddItemScreen } from '@/screens/AddItemScreen';
import { AddRecipeScreen } from '@/screens/AddRecipeScreen';
import { CookRecipeScreen } from '@/screens/CookRecipeScreen';
import { CookableRecipesScreen } from '@/screens/CookableRecipesScreen';
import { DebugScreen } from '@/screens/DebugScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { InventoryScreen } from '@/screens/InventoryScreen';
import { RecipeDetailScreen } from '@/screens/RecipeDetailScreen';
import { ShoppingListScreen } from '@/screens/ShoppingListScreen';
import styles from './App.module.css';

type ActiveScreen = 'home' | 'cookable' | 'shoppingList' | 'inventory' | 'debug' | 'recipeDetail' | 'cookRecipe';
type Modal = 'item' | 'recipe' | 'edit' | null;
const destinations: { screen: ActiveScreen; label: string; icon: IconName }[] = [
  { screen: 'home', label: 'Mi cocina', icon: 'home' },
  { screen: 'inventory', label: 'Alimentos', icon: 'leaf' },
  { screen: 'cookable', label: 'Recetas', icon: 'book' },
  { screen: 'shoppingList', label: 'Compras', icon: 'bag' },
];

export function App() {
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('home');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [recipeItemFilter, setRecipeItemFilter] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [busy, setBusy] = useState(false);
  const [visitedForms, setVisitedForms] = useState({ item: false, recipe: false });
  const addMenu = useRef<HTMLDetailsElement>(null);
  const content = useRef<HTMLDivElement>(null);

  const navigate = (screen: ActiveScreen) => {
    if (addMenu.current) addMenu.current.open = false;
    setActiveScreen(screen);
  };
  const openForm = (form: Exclude<Modal, null>) => {
    if (addMenu.current?.open) {
      addMenu.current.querySelector('summary')?.focus();
      addMenu.current.open = false;
    }
    if (form === 'item' || form === 'recipe') setVisitedForms(current => ({ ...current, [form]: true }));
    setModal(form);
  };
  const closeForm = () => { if (!busy) setModal(null); };
  const openItem = (id: string) => { setSelectedItemId(id); openForm('edit'); };
  const openRecipe = (id: string) => { setSelectedRecipeId(id); navigate('recipeDetail'); };
  const openRecipesWithItem = (id: string) => { setRecipeItemFilter(id); navigate('cookable'); };
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    content.current?.focus({ preventScroll: true });
  }, [activeScreen]);
  const activeDestination = ['recipeDetail', 'cookRecipe'].includes(activeScreen) ? 'cookable' : activeScreen;

  return <div className={`${styles.app} ${activeScreen === 'home' ? styles.kitchen : ''}`}>
    <a href="#main-content" className={styles.skipLink}>Ir al contenido</a>
    <header className={styles.header}>
      <div className={styles.navInner}>
        <button className={styles.brand} onClick={() => navigate('home')} aria-label="Volkos Food, ir a mi cocina"><span>volkos<span className={styles.brandFood}>food</span><span className={styles.brandDot}>.</span></span></button>
        <nav className={styles.nav} aria-label="Navegación principal">
          {destinations.map(destination => <button key={destination.screen} className={[styles.navLink, activeDestination === destination.screen ? styles.navActive : ''].join(' ')} aria-current={activeDestination === destination.screen ? 'page' : undefined} onClick={() => { if (destination.screen === 'cookable') setRecipeItemFilter(null); navigate(destination.screen); }}><Icon name={destination.icon} size={17} /><span>{destination.label}</span></button>)}
        </nav>
        <details ref={addMenu} className={styles.addMenu} onKeyDown={event => { if (event.key === 'Escape' && addMenu.current) { addMenu.current.open = false; addMenu.current.querySelector('summary')?.focus(); } }}>
          <summary className={styles.addButton}><Icon name="plus" size={19} /> Agregar</summary>
          <div className={styles.addPopover}><button onClick={() => openForm('item')}><Icon name="leaf" /><span>Alimento u objeto</span></button><button onClick={() => openForm('recipe')}><Icon name="book" /><span>Receta</span></button></div>
        </details>
      </div>
    </header>
    <div id="main-content" ref={content} tabIndex={-1} className={styles.content}>
      {activeScreen === 'home' ? <HomeScreen onOpenItem={openItem} onAddItem={() => openForm('item')} onOpenRecipes={openRecipesWithItem} /> : null}
      {activeScreen === 'inventory' ? <InventoryScreen onAddItem={() => openForm('item')} onOpenItem={openItem} /> : null}
      {activeScreen === 'cookable' ? <CookableRecipesScreen key={recipeItemFilter ?? 'all'} ingredientId={recipeItemFilter} onClearIngredient={() => setRecipeItemFilter(null)} onOpenRecipe={openRecipe} onAddRecipe={() => openForm('recipe')} /> : null}
      {activeScreen === 'shoppingList' ? <ShoppingListScreen /> : null}
      {activeScreen === 'recipeDetail' && selectedRecipeId ? <RecipeDetailScreen recipeId={selectedRecipeId} onBack={() => navigate('cookable')} onCookRecipe={id => { setSelectedRecipeId(id); navigate('cookRecipe'); }} /> : null}
      {activeScreen === 'cookRecipe' && selectedRecipeId ? <CookRecipeScreen recipeId={selectedRecipeId} onBack={() => openRecipe(selectedRecipeId)} /> : null}
      {activeScreen === 'debug' ? <DebugScreen /> : null}
    </div>
    {visitedForms.item ? <FormModal open={modal === 'item'} title="Agregar alimento u objeto" busy={busy} onClose={closeForm}><AddItemScreen embedded onBusyChange={modal === 'item' ? setBusy : undefined} onSaved={() => setModal(null)} /></FormModal> : null}
    {visitedForms.recipe ? <FormModal open={modal === 'recipe'} title="Agregar receta" busy={busy} onClose={closeForm}><AddRecipeScreen embedded onBusyChange={modal === 'recipe' ? setBusy : undefined} onSaved={id => { setModal(null); openRecipe(id); }} /></FormModal> : null}
    {modal === 'edit' && selectedItemId ? <FormModal open title="Editar alimento u objeto" busy={busy} onClose={closeForm}><AddItemScreen key={selectedItemId} embedded itemId={selectedItemId} onBusyChange={setBusy} onSaved={() => setModal(null)} /></FormModal> : null}
    <footer className={styles.footer}><span className={styles.footerBrand}>volkos food.</span><button onClick={() => navigate('debug')}>Diagnóstico</button></footer>
  </div>;
}
