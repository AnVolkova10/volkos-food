import { useEffect, useState } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { ALMOST_COOKABLE_AVAILABILITY_STATES, AVAILABILITY_STATE_LABELS, COOKABLE_AVAILABILITY_STATES } from '@/consts';
import { useStore } from '@/store/useStore';
import type { AvailabilityItem, AvailableRecipe } from '@/types';
import { displayLabel } from '@/utils/foodPresentation';
import styles from './BrowseScreens.module.css';

type RecipeFilter = 'all' | 'ready' | 'almost' | 'later';
type CookableRecipesScreenProps = {
  onOpenRecipe: (recipeId: string) => void;
  onAddRecipe?: () => void;
  initialFilter?: RecipeFilter;
  ingredientId?: string | null;
  onClearIngredient?: () => void;
};

export function CookableRecipesScreen({ onOpenRecipe, onAddRecipe, initialFilter = 'all', ingredientId, onClearIngredient }: CookableRecipesScreenProps) {
  const recipeItems = useStore(state => state.recipeItems);
  const items = useStore(state => state.items);
  const hasLoadedRecipeItems = useStore(state => state.hasLoadedRecipeItems);
  const isLoadingRecipeItems = useStore(state => state.isLoadingRecipeItems);
  const loadRecipeItems = useStore(state => state.loadRecipeItems);
  const availableRecipes = useStore((state) => state.availableRecipes);
  const isLoading = useStore((state) => state.isLoadingAvailableRecipes);
  const hasLoaded = useStore((state) => state.hasLoadedAvailableRecipes);
  const error = useStore((state) => state.error);
  const dataIssues = useStore((state) => state.dataIssues);
  const loadAvailableRecipes = useStore((state) => state.loadAvailableRecipes);
  const [filter, setFilter] = useState<RecipeFilter>(initialFilter);
  const [search, setSearch] = useState('');
  const [ingredientError, setIngredientError] = useState<string | null>(null);

  useEffect(() => { if (!hasLoaded) void loadAvailableRecipes(); }, [hasLoaded, loadAvailableRecipes]);
  useEffect(() => {
    if (!ingredientId) return;
    const unsubscribe = useStore.subscribe((state, previous) => {
      if (previous.isLoadingRecipeItems && !state.isLoadingRecipeItems) setIngredientError(state.error?.message ?? null);
    });
    if (!useStore.getState().hasLoadedRecipeItems) void loadRecipeItems();
    return unsubscribe;
  }, [ingredientId, loadRecipeItems]);

  const matchingIds = new Set(recipeItems.filter(row => row.itemId === ingredientId).map(row => row.recipeId));
  const recipes = availableRecipes.filter((entry) => entry.recipe.active && (!ingredientId || matchingIds.has(entry.recipe.id)));
  const ingredientLoading = Boolean(ingredientId) && (!hasLoadedRecipeItems || isLoadingRecipeItems);
  const ready = recipes.filter(isReady);
  const almost = recipes.filter(isAlmost);
  const later = recipes.filter((entry) => !isReady(entry) && !isAlmost(entry));
  const query = normalize(search);
  const filtered = recipes.filter((entry) =>
    (filter === 'all' || (filter === 'ready' && isReady(entry)) || (filter === 'almost' && isAlmost(entry)) || (filter === 'later' && !isReady(entry) && !isAlmost(entry)))
    && (!query || normalize(`${entry.recipe.name} ${entry.recipe.description} ${entry.recipe.meal.map(displayLabel).join(' ')}`).includes(query)),
  );
  const filters: { value: RecipeFilter; label: string; count: number }[] = [
    { value: 'all', label: 'Todas', count: recipes.length },
    { value: 'ready', label: 'Para cocinar hoy', count: ready.length },
    { value: 'almost', label: 'Falta poco', count: almost.length },
    { value: 'later', label: 'Para después', count: later.length },
  ];

  return <main className={styles.screen}>
    <header className={styles.header}>
      <div>
        <h1 className={styles.title}>Recetas</h1>
        {ingredientId ? <button className={styles.filter} onClick={onClearIngredient}>Con {items.find(item => item.id === ingredientId)?.name ?? ingredientId} ×</button> : null}
      </div>
      <div className={styles.actions}>
        <button className={styles.secondaryButton} type="button" disabled={isLoading} onClick={() => void loadAvailableRecipes()} aria-label="Actualizar recetas"><Icon name="refresh" size={16} />{isLoading ? 'Actualizando…' : 'Actualizar'}</button>
        {onAddRecipe ? <button className={styles.button} type="button" onClick={onAddRecipe}><Icon name="plus" size={17} /> Agregar receta</button> : null}
      </div>
    </header>
    {error ? <div className={styles.errorNotice} role="alert">{error.message}</div> : null}
    {ingredientError ? <div className={styles.errorNotice} role="alert">{ingredientError} <button className={styles.secondaryButton} onClick={() => void loadRecipeItems()} disabled={isLoadingRecipeItems}>Reintentar</button></div> : null}
    {dataIssues.length > 0 && !error ? <div className={styles.warningNotice}>Hay datos para revisar en el recetario. Revisá los avisos de cada receta antes de cocinar.</div> : null}
    {(isLoading && !hasLoaded) || ingredientLoading ? <div className={styles.notice} role="status">Cargando recetas…</div> : null}
    {recipes.length > 0 ? <>
      <div className={styles.toolbar}>
        <label className={styles.search}><Icon name="search" size={18} /><input aria-label="Buscar recetas" placeholder="¿Qué te dan ganas de cocinar?" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <p className={styles.summary}>{ready.length} receta{ready.length === 1 ? '' : 's'} lista{ready.length === 1 ? '' : 's'} para hoy · {almost.length} casi lista{almost.length === 1 ? '' : 's'}</p>
      </div>
      <div className={styles.filters} aria-label="Disponibilidad de recetas">{filters.map((option) => <button className={styles.filter} type="button" key={option.value} aria-pressed={filter === option.value} onClick={() => setFilter(option.value)}>{option.label}<span className={styles.filterCount}>{option.count}</span></button>)}</div>
      <section className={styles.section}>
        <div className={styles.sectionHeading}><h2>{filters.find((option) => option.value === filter)?.label === 'Todas' ? 'Todas tus recetas' : filters.find((option) => option.value === filter)?.label}</h2><p aria-live="polite">{filtered.length} receta{filtered.length === 1 ? '' : 's'}</p></div>
        {filtered.length ? <div className={styles.recipeGrid}>{filtered.map((entry) => <RecipeCard key={entry.recipe.id} entry={entry} onOpenRecipe={onOpenRecipe} />)}</div> : <div className={styles.empty}>
          <Icon name={query ? 'search' : 'book'} size={30} /><h2>{query ? 'No encontramos esa receta' : filter === 'ready' ? 'Hoy falta un ingrediente' : 'Todavía no hay recetas acá'}</h2>
          <p>{query ? 'Probá otro nombre o buscá entre todas tus recetas.' : filter === 'ready' ? 'Explorá las que necesitan poco o actualizá tu despensa para encontrar nuevas posibilidades.' : 'Podés explorar todo el recetario o sumar una nueva idea.'}</p>
          <button className={styles.secondaryButton} type="button" onClick={() => { setFilter('all'); setSearch(''); }}>Ver todas las recetas</button>
        </div>}
      </section>
    </> : !isLoading && !ingredientLoading && hasLoaded && !error && !ingredientError ? <div className={styles.empty}>
      <FoodVisual category="recipe" /><h2>{ingredientId ? 'No hay recetas con este alimento' : 'Sin recetas'}</h2>
      {onAddRecipe ? <button className={styles.button} type="button" onClick={onAddRecipe}><Icon name="plus" size={17} /> Agregar mi primera receta</button> : null}
    </div> : null}
  </main>;
}

function RecipeCard({ entry, onOpenRecipe }: { entry: AvailableRecipe; onOpenRecipe: (recipeId: string) => void }) {
  const ready = isReady(entry);
  const missing = getMissingText(entry);
  const warnings = filterAlreadyExplainedItems(entry, [...entry.supplyWarnings, ...entry.lowStockWarnings]);
  return <button className={styles.recipeCard} type="button" onClick={() => onOpenRecipe(entry.recipe.id)}>
    <div className={styles.recipeArtwork}>
      <FoodVisual className={styles.recipeVisual} value={entry.recipe.img} category="recipe" />
      <span className={`${styles.status} ${styles.artworkBadge} ${ready ? '' : isAlmost(entry) ? styles.warning : styles.neutral}`}>{ready ? <Icon name="check" size={12} /> : null}{AVAILABILITY_STATE_LABELS[entry.availabilityState]}</span>
    </div>
    <div className={styles.recipeBody}>
      <h3 className={styles.recipeTitle}>{entry.recipe.name}</h3>
      {entry.recipe.description ? <p className={styles.recipeDescription}>{entry.recipe.description}</p> : null}
      {missing ? <p className={styles.recipeNotice}>{missing}</p> : null}
      {warnings.length ? <p className={styles.recipeNotice}>A tener en cuenta: {formatItems(warnings)}</p> : null}
      <div className={styles.recipeMeta}>
        {entry.recipe.time ? <span><Icon name="clock" size={14} />{entry.recipe.time} min</span> : null}
        {entry.recipe.servings ? <span>{entry.recipe.servings} porciones</span> : entry.recipe.meal.length ? <span>{entry.recipe.meal.map(displayLabel).join(' · ')}</span> : <span>Ver receta</span>}
        <Icon name="arrow-right" size={17} />
      </div>
    </div>
  </button>;
}

function isReady(entry: AvailableRecipe) { return COOKABLE_AVAILABILITY_STATES.includes(entry.availabilityState); }
function isAlmost(entry: AvailableRecipe) { return ALMOST_COOKABLE_AVAILABILITY_STATES.includes(entry.availabilityState); }
function normalize(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim(); }
function formatItems(items: AvailabilityItem[]) { return [...new Set(items.map((item) => item.name))].join(', '); }
function getMissingText(entry: AvailableRecipe) {
  if (isReady(entry)) return entry.missingOptionalItems.length ? `Opcional: ${formatItems(entry.missingOptionalItems)}` : '';
  const missing = [...entry.missingRequiredItems, ...entry.missingBaseItems, ...entry.missingTools];
  const parts = missing.length ? [formatItems(missing)] : [];
  entry.missingAlternativeGroups.forEach((group) => { parts.push(`una opción entre ${formatItems(group.missingOptions)}`); });
  if (parts.length) return `Te falta: ${parts.join('; ')}`;
  return entry.dataErrors.length ? 'Revisá los datos de esta receta.' : '';
}
function filterAlreadyExplainedItems(entry: AvailableRecipe, items: AvailabilityItem[]) {
  const explainedIds = new Set([...entry.missingRequiredItems, ...entry.missingOptionalItems, ...entry.missingBaseItems, ...entry.missingTools, ...entry.missingAlternativeGroups.flatMap((group) => group.missingOptions)].map((item) => item.itemId));
  return items.filter((item) => !explainedIds.has(item.itemId));
}
