import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/Icon';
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

type ActiveScreen = 'home' | 'cookable' | 'shoppingList' | 'inventory' | 'editItem' | 'addItem' | 'addRecipe' | 'debug' | 'recipeDetail' | 'cookRecipe';
type RecipeFilter = 'all' | 'ready' | 'almost';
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
  const [recipeFilter, setRecipeFilter] = useState<RecipeFilter>('all');
  const [inventoryCategory, setInventoryCategory] = useState('');
  const [visitedForms, setVisitedForms] = useState({ item: false, recipe: false });
  const addMenu = useRef<HTMLDetailsElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const currentScreen = useRef<ActiveScreen>('home');

  const navigate = (screen: ActiveScreen) => {
    currentScreen.current = screen;
    if (addMenu.current) addMenu.current.open = false;
    if (screen === 'addItem') setVisitedForms(current => ({ ...current, item: true }));
    if (screen === 'addRecipe') setVisitedForms(current => ({ ...current, recipe: true }));
    setActiveScreen(screen);
  };
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    content.current?.focus({ preventScroll: true });
  }, [activeScreen]);

  const openInventory = (category = '') => { setInventoryCategory(category); navigate('inventory'); };
  const openRecipes = (filter: RecipeFilter = 'all') => { setRecipeFilter(filter); navigate('cookable'); };
  const openRecipeDetail = (recipeId: string) => { setSelectedRecipeId(recipeId); navigate('recipeDetail'); };
  const activeDestination = activeScreen === 'editItem' || activeScreen === 'addItem' ? 'inventory' : ['recipeDetail', 'cookRecipe', 'addRecipe'].includes(activeScreen) ? 'cookable' : activeScreen;

  return (
    <div className={styles.app}>
      <a href="#main-content" className={styles.skipLink}>Ir al contenido</a>
      <header className={styles.header}>
        <div className={styles.navInner}>
          <button className={styles.brand} onClick={() => navigate('home')} aria-label="Volkos Food, ir a mi cocina"><span className={styles.brandMark}><Icon name="leaf" size={25} /></span><span>volkos<span className={styles.brandFood}>food</span><span className={styles.brandDot}>.</span></span></button>
          <nav className={styles.nav} aria-label="Navegación principal">
            {destinations.map(destination => <button key={destination.screen} className={`${styles.navLink} ${activeDestination === destination.screen ? styles.navActive : ''}`} aria-current={activeDestination === destination.screen ? 'page' : undefined} onClick={() => destination.screen === 'inventory' ? openInventory() : destination.screen === 'cookable' ? openRecipes() : navigate(destination.screen)}><Icon name={destination.icon} size={17} /><span>{destination.label}</span></button>)}
          </nav>
          <details ref={addMenu} className={styles.addMenu} onKeyDown={event => { if (event.key === 'Escape' && addMenu.current) { addMenu.current.open = false; addMenu.current.querySelector('summary')?.focus(); } }}>
            <summary className={styles.addButton}><Icon name="plus" size={19} /> Agregar <Icon name="chevron-down" size={14} /></summary>
            <div className={styles.addPopover}><button onClick={() => navigate('addItem')}><Icon name="leaf" /><span>Alimento<small>Sumá algo a tu cocina</small></span></button><button onClick={() => navigate('addRecipe')}><Icon name="book" /><span>Receta<small>Guardá una nueva idea</small></span></button></div>
          </details>
        </div>
      </header>

      <div id="main-content" ref={content} tabIndex={-1} className={styles.content}>
        {activeScreen === 'home' ? <HomeScreen onOpenInventory={openInventory} onOpenRecipes={openRecipes} onOpenRecipe={openRecipeDetail} onOpenItem={itemId => { setSelectedItemId(itemId); navigate('editItem'); }} onAddItem={() => navigate('addItem')} onAddRecipe={() => navigate('addRecipe')} onOpenShopping={() => navigate('shoppingList')} /> : null}
        {activeScreen === 'inventory' ? <InventoryScreen key={inventoryCategory} initialCategory={inventoryCategory} onAddItem={() => navigate('addItem')} onOpenItem={itemId => { setSelectedItemId(itemId); navigate('editItem'); }} /> : null}
        {activeScreen === 'cookable' ? <CookableRecipesScreen key={recipeFilter} initialFilter={recipeFilter} onOpenRecipe={openRecipeDetail} onAddRecipe={() => navigate('addRecipe')} /> : null}
        {activeScreen === 'shoppingList' ? <ShoppingListScreen /> : null}
        {visitedForms.item ? <div hidden={activeScreen !== 'addItem'}><AddItemScreen onBack={() => navigate('home')} onSaved={() => { if (currentScreen.current === 'addItem') openInventory(); }} /></div> : null}
        {visitedForms.recipe ? <div hidden={activeScreen !== 'addRecipe'}><AddRecipeScreen onBack={() => navigate('home')} onSaved={recipeId => { if (currentScreen.current === 'addRecipe') openRecipeDetail(recipeId); }} /></div> : null}
        {activeScreen === 'editItem' && selectedItemId ? <AddItemScreen key={selectedItemId} itemId={selectedItemId} onBack={() => openInventory(inventoryCategory)} onSaved={setSelectedItemId} /> : null}
        {activeScreen === 'recipeDetail' && selectedRecipeId ? <RecipeDetailScreen recipeId={selectedRecipeId} onBack={() => openRecipes(recipeFilter)} onCookRecipe={recipeId => { setSelectedRecipeId(recipeId); navigate('cookRecipe'); }} /> : null}
        {activeScreen === 'cookRecipe' && selectedRecipeId ? <CookRecipeScreen recipeId={selectedRecipeId} onBack={() => openRecipeDetail(selectedRecipeId)} /> : null}
        {activeScreen === 'debug' ? <DebugScreen /> : null}
      </div>

      <footer className={styles.footer}><div><span className={styles.footerBrand}>volkos food.</span><p>Menos vueltas. Más cosas ricas.</p></div><div className={styles.footerLinks}><button onClick={() => navigate('home')}>Mi cocina</button><button onClick={() => openRecipes()}>Mis recetas</button><button onClick={() => navigate('debug')}>Diagnóstico</button><span>Hecho para tu día a día · {new Date().getFullYear()}</span></div></footer>
    </div>
  );
}
