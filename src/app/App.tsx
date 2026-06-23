import { useState } from 'react';
import { AddItemScreen } from '@/screens/AddItemScreen';
import { AddRecipeScreen } from '@/screens/AddRecipeScreen';
import { CookRecipeScreen } from '@/screens/CookRecipeScreen';
import { CookableRecipesScreen } from '@/screens/CookableRecipesScreen';
import { DebugScreen } from '@/screens/DebugScreen';
import { InventoryScreen } from '@/screens/InventoryScreen';
import { RecipeDetailScreen } from '@/screens/RecipeDetailScreen';
import { ShoppingListScreen } from '@/screens/ShoppingListScreen';

type ActiveScreen =
  | 'cookable'
  | 'shoppingList'
  | 'inventory'
  | 'editItem'
  | 'addItem'
  | 'addRecipe'
  | 'debug'
  | 'recipeDetail'
  | 'cookRecipe';

export function App() {
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('cookable');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const openCookableRecipes = () => {
    setActiveScreen('cookable');
  };

  const openRecipeDetail = (recipeId: string) => {
    setSelectedRecipeId(recipeId);
    setActiveScreen('recipeDetail');
  };

  const openCookRecipe = (recipeId: string) => {
    setSelectedRecipeId(recipeId);
    setActiveScreen('cookRecipe');
  };

  const openInventory = () => {
    setActiveScreen('inventory');
  };

  const openItemEdit = (itemId: string) => {
    setSelectedItemId(itemId);
    setActiveScreen('editItem');
  };

  return (
    <div className="min-h-dvh bg-slate-50">
      <nav className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap gap-2">
          <button
            className={getNavButtonClass(activeScreen === 'cookable')}
            type="button"
            onClick={openCookableRecipes}
          >
            Qué puedo cocinar
          </button>
          <button
            className={getNavButtonClass(activeScreen === 'shoppingList')}
            type="button"
            onClick={() => setActiveScreen('shoppingList')}
          >
            Faltantes
          </button>
          <button
            className={getNavButtonClass(
              activeScreen === 'inventory' || activeScreen === 'editItem',
            )}
            type="button"
            onClick={openInventory}
          >
            Inventario
          </button>
          <button
            className={getNavButtonClass(activeScreen === 'addItem')}
            type="button"
            onClick={() => setActiveScreen('addItem')}
          >
            Agregar item
          </button>
          <button
            className={getNavButtonClass(activeScreen === 'addRecipe')}
            type="button"
            onClick={() => setActiveScreen('addRecipe')}
          >
            Agregar receta
          </button>
          <button
            className={getNavButtonClass(activeScreen === 'debug')}
            type="button"
            onClick={() => setActiveScreen('debug')}
          >
            Debug
          </button>
        </div>
      </nav>

      {activeScreen === 'debug' ? <DebugScreen /> : null}
      {activeScreen === 'cookable' ? (
        <CookableRecipesScreen onOpenRecipe={openRecipeDetail} />
      ) : null}
      {activeScreen === 'shoppingList' ? <ShoppingListScreen /> : null}
      {activeScreen === 'inventory' ? (
        <InventoryScreen onOpenItem={openItemEdit} />
      ) : null}
      {activeScreen === 'addItem' ? <AddItemScreen /> : null}
      {activeScreen === 'addRecipe' ? (
        <AddRecipeScreen onSaved={openRecipeDetail} />
      ) : null}
      {activeScreen === 'editItem' && selectedItemId ? (
        <AddItemScreen
          itemId={selectedItemId}
          onBack={openInventory}
          onSaved={setSelectedItemId}
        />
      ) : null}
      {activeScreen === 'recipeDetail' && selectedRecipeId ? (
        <RecipeDetailScreen
          recipeId={selectedRecipeId}
          onBack={openCookableRecipes}
          onCookRecipe={openCookRecipe}
        />
      ) : null}
      {activeScreen === 'cookRecipe' && selectedRecipeId ? (
        <CookRecipeScreen
          recipeId={selectedRecipeId}
          onBack={() => openRecipeDetail(selectedRecipeId)}
        />
      ) : null}
    </div>
  );
}

function getNavButtonClass(isActive: boolean) {
  const baseClass = 'cursor-pointer rounded-md px-3 py-2 text-sm font-semibold';

  return isActive
    ? `${baseClass} bg-slate-900 text-white`
    : `${baseClass} text-slate-600`;
}
