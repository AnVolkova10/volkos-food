import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { navigate, openPanel, previousScreen, useRoute } from '@/app/router';
import { Icon } from '@/components/Icon';
import { RecipePlate, usePlateItems } from '@/components/RecipePlate';
import ui from '@/components/ui.module.css';
import { RECIPE_GROUP_LABELS } from '@/consts';
import type { RecipeGroup } from '@/consts';
import { recipeDiet } from '@/domain/diet';
import { countFilters, mealAt, passesFilters, sortRecipes } from '@/domain/recipeFinder';
import { useRecipeBook } from '@/store/useRecipeBook';
import { useStore } from '@/store/useStore';
import type { AvailableRecipe, Item } from '@/types';
import { displayLabel } from '@/utils/foodPresentation';
import { normalizeText } from '@/utils/text';
import { useHour } from '@/utils/useHour';
import { isFilterKey, RecipeFilterBar } from './RecipeFilterBar';
import { getMissingText, getStockNote, groupOf, isAlmost, isReady } from './recipesModel';
import book from './book.module.css';
import page from './page.module.css';
import styles from './RecipesScreen.module.css';

const GROUP_ORDER: RecipeGroup[] = ['ready', 'greengrocer', 'almost', 'later'];

export function RecipesScreen({ ingredientId }: { ingredientId: string | null }) {
  const availableRecipes = useStore(state => state.availableRecipes);
  const recipeItems = useStore(state => state.recipeItems);
  const items = useStore(state => state.items);
  const status = useStore(state => state.status.availableRecipes);
  const load = useStore(state => state.load);
  const plateItems = usePlateItems();
  const { search, group: filter, filters, orders, change, showAll } = useRecipeBook();
  // The book opens as Recetas comes in (Ángela, 26/11), but not when coming back from a recipe: it was open already.
  const [opening, setOpening] = useState(() => !previousScreen().startsWith('/receta/'));
  const meal = mealAt(useHour());
  // The filter whose panel is open lives in the address, like the other panels.
  const route = useRoute();
  const filterId = route.params.id;
  const openFilter = route.params.panel === 'filtro' && isFilterKey(filterId) ? filterId : null;

  const ingredient = ingredientId ? items.find(item => item.id === ingredientId) : undefined;
  const recipes = useMemo(() => {
    const withIngredient = ingredientId ? new Set(recipeItems.filter(row => row.itemId === ingredientId).map(row => row.recipeId)) : null;
    return availableRecipes.filter(entry => entry.recipe.active && (!withIngredient || withIngredient.has(entry.recipe.id)));
  }, [availableRecipes, recipeItems, ingredientId]);
  const diets = useMemo(() => {
    const itemById = new Map(items.map(item => [item.id, item]));
    return new Map(recipes.map(entry => [entry.recipe.id, recipeDiet(entry.recipe.id, recipeItems, itemById).diet]));
  }, [recipes, recipeItems, items]);

  const needle = normalizeText(search);
  const filterCount = countFilters(filters);
  const found = sortRecipes(recipes.filter(entry =>
    (!needle || normalizeText(`${entry.recipe.name} ${entry.recipe.description} ${entry.recipe.meal.map(displayLabel).join(' ')}`).includes(needle))
    && passesFilters(entry.recipe, diets.get(entry.recipe.id) ?? null, filters)), orders, meal);
  const groups: { key: RecipeGroup; label: string; entries: AvailableRecipe[] }[] = GROUP_ORDER.map(key => ({
    key, label: RECIPE_GROUP_LABELS[key], entries: found.filter(entry => groupOf(entry) === key),
  }));
  const visible = groups.filter(group => (filter === 'all' || filter === group.key) && group.entries.length > 0);
  const shown = visible.reduce((sum, group) => sum + group.entries.length, 0);
  let order = 0;

  const hasRecipes = status.loaded && recipes.length > 0;
  return (
    <div className={page.page}>
      {/* The filters lie on the floor, above the book, as the table's search does (Ángela, 25/11). */}
      {hasRecipes ? (
        <RecipeFilterBar filters={filters} orders={orders} meal={meal} shown={shown} open={openFilter}
          onFilters={next => change({ filters: next })} onOrders={next => change({ orders: next })}
          extra={ingredient ? (
            <button type="button" className={`${ui.chip} ${styles.withChip}`} aria-pressed="true" onClick={() => navigate('/recetas', {}, { replace: true })} aria-label={`Quitar filtro: con ${ingredient.name}`}>
              Con {ingredient.name} <Icon name="close" size={14} />
            </button>
          ) : null} />
      ) : null}
      <div className={`${book.holder} ${opening ? book.holderOpening : ""}`} data-rising={opening || undefined}>
        {/* The groups as bookmarks on the top edge, each in its colour (Ángela, 25/11). */}
        {hasRecipes ? (
          <div className={book.tabs} role="radiogroup" aria-label="Qué recetas ver">
            <button type="button" role="radio" className={book.tab} data-group="all" aria-checked={filter === 'all'} onClick={() => change({ group: 'all' })}>Todas <span>{found.length}</span></button>
            {groups.map(group => (
              <button key={group.key} type="button" role="radio" className={book.tab} data-group={group.key} aria-checked={filter === group.key} onClick={() => change({ group: group.key })}>
                {group.label} <span>{group.entries.length}</span>
              </button>
            ))}
          </div>
        ) : null}
        <article className={`${book.book} ${book.twoPages} ${opening ? book.opening : ''}`}>
          <header className={`${book.spread} ${styles.head}`}>
            <div className={styles.titleRow}>
              <h1 className={page.title}>Recetario</h1>
              <button type="button" className={`${ui.button} ${ui.small} ${styles.add}`} onClick={() => openPanel('receta')} aria-label="Nueva receta">
                <Icon name="plus" size={18} /><span className={styles.addText}>Nueva receta</span>
              </button>
            </div>
            <input className={`${ui.input} ${styles.search}`} type="search" value={search} onChange={event => change({ search: event.target.value })} placeholder="Buscar una receta" aria-label="Buscar una receta" />
          </header>

          {status.error && !status.loading ? (
            <div className={page.stack}>
              <div className={ui.warning} role="status">
                {status.loaded ? 'No pudimos actualizar qué se puede cocinar: esto es lo último que se guardó.' : status.error.message}
                <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => void load('availableRecipes', true)}>Reintentar</button>
              </div>
            </div>
          ) : null}

          {!status.loaded ? (status.loading ? <div className={page.loading} role="status"><span className={ui.spinner} /> Abriendo el recetario…</div> : null)
            : recipes.length === 0 ? (
              <div className={page.empty}>
                <RecipePlate className={page.emptyArt} items={ingredient ? [ingredient] : []} />
                <h2>{ingredient ? `Ninguna receta lleva ${ingredient.name}` : 'El recetario está vacío'}</h2>
                {ingredient ? <button type="button" className={ui.quiet} onClick={() => navigate('/recetas', {}, { replace: true })}>Ver todas</button> : null}
                <button type="button" className={ui.button} onClick={() => openPanel('receta')}><Icon name="plus" size={18} /> Nueva receta</button>
              </div>
            ) : visible.length === 0 ? (
              <div className={page.empty}>
                <h2>{needle ? `Nada con «${search.trim()}»` : filterCount ? 'Nada con estos filtros' : 'Nada por acá'}</h2>
                <button type="button" className={ui.quiet} onClick={showAll}>Ver todas</button>
              </div>
            ) : (
              // The index: chapter after chapter, from the left page on to the right one.
              <div className={styles.index}>
                {visible.map(group => (
                  <section key={group.key} className={styles.chapter} data-group={group.key}>
                    <h2 className={styles.chapterTitle}>{group.label} <span>{group.entries.length}</span></h2>
                    {group.entries.map(entry => <IndexEntry key={entry.recipe.id} entry={entry} items={plateItems(entry.recipe.id)} order={order++} />)}
                  </section>
                ))}
              </div>
            )}
        </article>
        {/* Outside the book, so the clip that hides the left page while it opens never cuts it. */}
        {opening ? (
          <div className={book.cover} aria-hidden="true" onAnimationEnd={event => { if (event.target === event.currentTarget) setOpening(false); }}>
            <span className={book.coverFront}><span>Recetario</span></span>
            <span className={book.coverBack} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

// One line of the index: the plate, the name with its minutes at the end of the dots, and under it what is missing
// or running low, and for how many and when.
function IndexEntry({ entry, items, order }: { entry: AvailableRecipe; items: Item[]; order: number }) {
  const { recipe } = entry;
  const ready = isReady(entry);
  const almost = isAlmost(entry);
  const note = getMissingText(entry) || getStockNote(entry);
  const meta = [
    recipe.servings ? `${recipe.servings} ${recipe.servings === 1 ? 'porción' : 'porciones'}` : '',
    recipe.meal.slice(0, 2).map(displayLabel).join(' · '),
  ].filter(Boolean).join(' · ');
  return (
    <button type="button" className={styles.entry} style={{ '--i': Math.min(order, 14) } as CSSProperties} onClick={() => navigate(`/receta/${encodeURIComponent(recipe.id)}`)}>
      <RecipePlate className={styles.plate} items={items} muted={!ready && !almost} />
      <span className={styles.entryText}>
        <span className={styles.line}>
          <strong className={styles.name}>{recipe.name}</strong>
          <span className={styles.leader} aria-hidden="true" />
          {recipe.time ? <span className={styles.time}>{recipe.time} min</span> : null}
        </span>
        {note ? <span className={styles.note}>{note}</span> : null}
        {meta ? <span className={styles.meta}>{meta}</span> : null}
      </span>
    </button>
  );
}
