import { useEffect, useState } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { ALMOST_COOKABLE_AVAILABILITY_STATES, COOKABLE_AVAILABILITY_STATES, NON_PURCHASABLE_ITEM_KINDS } from '@/consts';
import { useStore } from '@/store/useStore';
import { displayLabel, formatQuantity } from '@/utils/foodPresentation';
import styles from './HomeScreen.module.css';

type HomeScreenProps = {
  onOpenInventory: (category?: string) => void;
  onOpenRecipes: (filter?: 'all' | 'ready' | 'almost') => void;
  onOpenRecipe: (id: string) => void;
  onOpenItem: (id: string) => void;
  onAddItem: () => void;
  onAddRecipe: () => void;
  onOpenShopping: () => void;
};

export function HomeScreen({ onOpenInventory, onOpenRecipes, onOpenRecipe, onOpenItem, onAddItem, onAddRecipe, onOpenShopping }: HomeScreenProps) {
  const items = useStore(state => state.items);
  const inventory = useStore(state => state.inventory);
  const availableRecipes = useStore(state => state.availableRecipes);
  const hasLoadedItems = useStore(state => state.hasLoadedItems);
  const hasLoadedInventory = useStore(state => state.hasLoadedInventory);
  const hasLoadedAvailableRecipes = useStore(state => state.hasLoadedAvailableRecipes);
  const isLoadingItems = useStore(state => state.isLoadingItems);
  const isLoadingInventory = useStore(state => state.isLoadingInventory);
  const isLoadingAvailableRecipes = useStore(state => state.isLoadingAvailableRecipes);
  const loadItems = useStore(state => state.loadItems);
  const loadInventory = useStore(state => state.loadInventory);
  const loadAvailableRecipes = useStore(state => state.loadAvailableRecipes);
  const error = useStore(state => state.error);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);

  useEffect(() => {
    const unsubscribe = useStore.subscribe(state => {
      const issue = state.error;
      if (issue) setLoadErrors(current => current.includes(issue.code) ? current : [...current, issue.code]);
    });
    const state = useStore.getState();
    if (!state.hasLoadedItems) void loadItems();
    if (!state.hasLoadedInventory) void loadInventory();
    if (!state.hasLoadedAvailableRecipes) void loadAvailableRecipes();
    return unsubscribe;
  }, [loadItems, loadInventory, loadAvailableRecipes]);

  const activeItems = items.filter(item => item.active);
  const inventoryById = new Map(inventory.filter(row => row.active).map(row => [row.itemId, row]));
  const inKitchen = activeItems.filter(item => (inventoryById.get(item.id)?.quantity ?? 0) > 0);
  const foodCount = inKitchen.filter(item => item.kind === 'ingredient' || item.kind === 'prep').length;
  const lowStock = activeItems.filter(item => { const row = inventoryById.get(item.id); return row && !NON_PURCHASABLE_ITEM_KINDS.includes(item.kind) && row.quantity <= item.low; });
  const ready = availableRecipes.filter(row => row.recipe.active && COOKABLE_AVAILABILITY_STATES.includes(row.availabilityState));
  const almost = availableRecipes.filter(row => row.recipe.active && ALMOST_COOKABLE_AVAILABILITY_STATES.includes(row.availabilityState));
  const categories = [...new Set(inKitchen.map(item => item.cat))];
  const groups = categories.map(category => ({ category, items: inKitchen.filter(item => item.cat === category) })).sort((a, b) => b.items.length - a.items.length).slice(0, 6);
  const isLoading = isLoadingItems || isLoadingInventory || isLoadingAvailableRecipes;
  const pantryLoaded = hasLoadedItems && hasLoadedInventory;
  const hasError = Boolean(error) || loadErrors.length > 0;
  const pantryFailed = hasError && (activeItems.length === 0 || inventory.length === 0);
  const recipesFailed = hasError && availableRecipes.length === 0;
  const refresh = async () => {
    setLoadErrors([]);
    await Promise.all([loadItems(), loadInventory(), loadAvailableRecipes()]);
  };

  return <main className={styles.screen}>
    <header className={styles.intro}>
      <div><p className={styles.eyebrow}><span /> Tu espacio para comer rico</p><h1>Tu cocina, <span>a mano.</span></h1><p className={styles.introCopy}>Lo que tenés. Lo que podés hacer. Todo en un mismo lugar.</p></div>
      <div className={styles.introActions}><button className={styles.primary} onClick={onAddItem}><Icon name="plus" size={18} /> Agregar alimento</button><button className={styles.secondary} onClick={onAddRecipe}><Icon name="book" size={18} /> Nueva receta</button></div>
    </header>

    <div className={styles.overview} aria-label="Tu cocina de un vistazo">
      <button onClick={() => onOpenInventory()}><Icon name="leaf" /><strong>{pantryLoaded && !pantryFailed ? foodCount : '—'}</strong><span>alimentos en casa</span><Icon name="arrow-right" size={16} /></button>
      <button onClick={() => onOpenRecipes('ready')}><Icon name="book" /><strong>{hasLoadedAvailableRecipes && !recipesFailed ? ready.length : '—'}</strong><span>recetas para hoy</span><Icon name="arrow-right" size={16} /></button>
      <button onClick={onOpenShopping}><Icon name="bag" /><strong>{pantryLoaded && !pantryFailed ? lowStock.length : '—'}</strong><span>para reponer</span><Icon name="arrow-right" size={16} /></button>
    </div>

    {hasError ? <div className={styles.error} role="alert"><div><strong>No pudimos actualizar toda tu cocina.</strong><p>Podés seguir viendo lo que ya cargó o volver a intentar.</p></div><button onClick={() => void refresh()} disabled={isLoading}>Reintentar <Icon name="refresh" size={16} /></button></div> : null}

    <div className={styles.workspace}>
      <section className={styles.pantry} aria-labelledby="pantry-title" aria-busy={isLoadingItems || isLoadingInventory}>
        <div className={styles.sectionHead}><div><p className={styles.sectionNote}>Una mirada a lo que hay</p><h2 id="pantry-title">Sobre la mesa</h2></div><button className={styles.textButton} onClick={() => onOpenInventory()}>Ver todo <Icon name="arrow-right" size={16} /></button></div>
        {pantryFailed ? <div className={styles.emptyPantry}><h3>Tu cocina está esperando.</h3><p>No pudimos cargar el inventario. Volvé a intentar para ver tus alimentos.</p><button className={styles.primary} onClick={() => void refresh()} disabled={isLoading}>Volver a intentar</button></div> : !pantryLoaded ? <div className={styles.loading} role="status"><div className={styles.skeletonGrid}>{Array.from({ length: 6 }, (_, index) => <div key={index} className={styles.skeleton} />)}</div><p>Abriendo tu cocina…</p></div> : groups.length === 0 ? <div className={styles.emptyPantry}><div className={styles.emptyVisual} aria-hidden="true"><span>🥬</span><span>🍊</span><span>🍞</span></div><h3>{activeItems.length ? 'Tu catálogo está listo. Sumemos stock.' : 'Las cosas ricas empiezan acá.'}</h3><p>{activeItems.length ? 'Actualizá las cantidades de tus alimentos para ver qué hay en casa.' : 'Agregá tus primeros alimentos y tu cocina va a empezar a tomar forma.'}</p><button className={styles.primary} onClick={activeItems.length ? () => onOpenInventory() : onAddItem}>{activeItems.length ? 'Actualizar mis alimentos' : 'Agregar mi primer alimento'}<Icon name="arrow-right" size={17} /></button></div> : <div className={styles.pantryGrid}>
          {groups.map((group, index) => <section key={group.category} className={`${styles.foodGroup} ${styles[`group${index % 3}`]}`}>
            <button className={styles.groupHeading} onClick={() => onOpenInventory(group.category)}><span>{displayLabel(group.category) || 'Otros'}</span><span>{group.items.length}<Icon name="arrow-right" size={13} /></span></button>
            <div className={styles.foodItems}>{group.items.slice(0, 4).map(item => { const quantity = inventoryById.get(item.id)?.quantity ?? 0; return <button key={item.id} className={styles.foodItem} onClick={() => onOpenItem(item.id)} title={`${item.name}: ${formatQuantity(quantity, item.unit)}. Editar alimento`}><FoodVisual value={item.img} category={item.cat} kind={item.kind} className={styles.foodVisual} /><span className={styles.foodName}>{item.name}</span><small>{formatQuantity(quantity, item.unit)}</small></button>; })}</div>
            {group.items.length > 4 ? <button className={styles.groupMore} onClick={() => onOpenInventory(group.category)}>+{group.items.length - 4} más en tu cocina</button> : null}
          </section>)}
        </div>}
        <div className={styles.pantryFoot}><span><Icon name="grid" size={16} /> {groups.length ? 'Tocá un alimento para actualizarlo.' : 'Tu inventario, siempre a mano.'}</span><button onClick={onAddItem}><Icon name="plus" size={16} /> Sumar algo</button></div>
      </section>

      <aside className={styles.menu} aria-labelledby="menu-title" aria-busy={isLoadingAvailableRecipes}>
        <div className={styles.menuHeader}><span className={styles.menuIcon}><Icon name="book" size={24} /></span><p className={styles.sectionNote}>Con lo que ya tenés</p><h2 id="menu-title">¿Qué sale hoy?</h2><p>Una buena comida puede estar más cerca de lo que pensás.</p></div>
        {recipesFailed ? <div className={styles.menuEmpty}><h3>No pudimos abrir tu recetario.</h3><p>Volvé a intentar para ver qué podés cocinar.</p></div> : !hasLoadedAvailableRecipes ? <p role="status" className={styles.menuStatus}>Buscando posibilidades…</p> : ready.length ? <div className={styles.recipeList}>{ready.slice(0, 3).map(({ recipe }) => <button key={recipe.id} className={styles.recipe} onClick={() => onOpenRecipe(recipe.id)}><FoodVisual value={recipe.img} category="recipe" className={styles.recipeVisual} /><span><strong>{recipe.name}</strong><small><span className={styles.readyDot} /> Lista para cocinar{recipe.time ? <><span> · </span><Icon name="clock" size={12} /> {recipe.time} min</> : null}</small></span><Icon name="arrow-right" size={17} /></button>)}</div> : <div className={styles.menuEmpty}><h3>{availableRecipes.length ? 'Hoy podemos armar algo.' : 'Tus favoritas, en tu cocina.'}</h3><p>{availableRecipes.length ? 'Revisá las recetas y lo que te falta para poder cocinarlas.' : 'Guardá una receta y te contamos cuándo tenés todo para prepararla.'}</p><button className={styles.textButton} onClick={availableRecipes.length ? () => onOpenRecipes() : onAddRecipe}>{availableRecipes.length ? 'Explorar mis recetas' : 'Agregar una receta'}<Icon name="arrow-right" size={16} /></button></div>}
        {almost.length ? <button className={styles.almost} onClick={() => onOpenRecipes('almost')}><span aria-hidden="true">👌</span><span><strong>Te falta muy poquito</strong><small>{almost.length} receta{almost.length === 1 ? '' : 's'} a un ingrediente de distancia</small></span><Icon name="arrow-right" size={16} /></button> : null}
        <button className={styles.allRecipes} onClick={() => onOpenRecipes()}>Abrir mi recetario <Icon name="arrow-right" size={17} /></button>
      </aside>
    </div>

    <section className={styles.replenish} aria-labelledby="replenish-title"><div className={styles.replenishHeading}><span className={styles.bagIcon}><Icon name="bag" size={23} /></span><div><h2 id="replenish-title">Para la próxima compra</h2><p>{pantryFailed ? 'Vamos a revisar tu inventario cuando vuelva la conexión.' : !pantryLoaded ? 'Revisando tu inventario…' : lowStock.length ? 'Lo que está quedando corto, sin tener que buscarlo.' : 'Cuando algo esté por terminarse, lo vas a ver acá.'}</p></div><button className={styles.textButton} onClick={onOpenShopping}>Ver lista <Icon name="arrow-right" size={16} /></button></div>{lowStock.length ? <div className={styles.lowItems}>{lowStock.slice(0, 6).map(item => <button key={item.id} onClick={() => onOpenItem(item.id)}><FoodVisual value={item.img} category={item.cat} kind={item.kind} className={styles.lowVisual} /><span>{item.name}<small>{(inventoryById.get(item.id)?.quantity ?? 0) === 0 ? 'Sin stock' : formatQuantity(inventoryById.get(item.id)?.quantity ?? 0, item.unit)}</small></span></button>)}</div> : null}</section>
    <div className={styles.bottomLine}><p>Tu cocina cambia. Tus ideas también.</p><button className={styles.textButton} onClick={() => void refresh()} disabled={isLoading}><Icon name="refresh" size={15} />{isLoading ? 'Actualizando…' : 'Actualizar mi cocina'}</button></div>
  </main>;
}
