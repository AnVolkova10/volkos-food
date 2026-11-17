import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { navigate, openPanel } from '@/app/router';
import { Icon } from '@/components/Icon';
import { RecipePlate, usePlateItems } from '@/components/RecipePlate';
import ui from '@/components/ui.module.css';
import { AVAILABILITY_STATE_LABELS } from '@/consts';
import { useStore } from '@/store/useStore';
import type { AvailableRecipe, Item } from '@/types';
import { displayLabel } from '@/utils/foodPresentation';
import { normalizeText } from '@/utils/text';
import { filterAlreadyExplainedItems, formatItems, getMissingText, isAlmost, isReady } from './recipesModel';
import page from './page.module.css';
import styles from './RecipesScreen.module.css';

type Filter = 'all' | 'ready' | 'almost' | 'later';

export function RecipesScreen({ ingredientId }: { ingredientId: string | null }) {
  const availableRecipes = useStore(state => state.availableRecipes);
  const recipeItems = useStore(state => state.recipeItems);
  const items = useStore(state => state.items);
  const status = useStore(state => state.status.availableRecipes);
  const load = useStore(state => state.load);
  const plateItems = usePlateItems();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const ingredient = ingredientId ? items.find(item => item.id === ingredientId) : undefined;
  const recipes = useMemo(() => {
    const withIngredient = ingredientId ? new Set(recipeItems.filter(row => row.itemId === ingredientId).map(row => row.recipeId)) : null;
    return availableRecipes.filter(entry => entry.recipe.active && (!withIngredient || withIngredient.has(entry.recipe.id)));
  }, [availableRecipes, recipeItems, ingredientId]);

  const needle = normalizeText(search);
  const found = recipes.filter(entry => !needle || normalizeText(`${entry.recipe.name} ${entry.recipe.description} ${entry.recipe.meal.map(displayLabel).join(' ')}`).includes(needle));
  const groups: { key: Exclude<Filter, 'all'>; label: string; entries: AvailableRecipe[] }[] = [
    { key: 'ready', label: 'Para hoy', entries: found.filter(isReady) },
    { key: 'almost', label: 'Falta poco', entries: found.filter(isAlmost) },
    { key: 'later', label: 'Para después', entries: found.filter(entry => !isReady(entry) && !isAlmost(entry)) },
  ];
  const visible = groups.filter(group => (filter === 'all' || filter === group.key) && group.entries.length > 0);
  let order = 0;

  return (
    <div className={page.page}>
      <div className={page.cloth}>
        <header className={page.head}>
          <h1 className={page.title}>Recetas</h1>
          <div className={page.headTools}>
            <input className={`${ui.input} ${page.search}`} type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar una receta" aria-label="Buscar una receta" />
            <button type="button" className={ui.button} onClick={() => openPanel('receta')}><Icon name="plus" size={18} /> Nueva receta</button>
          </div>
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
          ) : <>
            <div className={ui.chips} role="radiogroup" aria-label="Qué recetas ver">
              <button type="button" role="radio" className={ui.chip} aria-checked={filter === 'all'} onClick={() => setFilter('all')}>Todas <span className={ui.count}>{found.length}</span></button>
              {groups.map(group => (
                <button key={group.key} type="button" role="radio" className={ui.chip} aria-checked={filter === group.key} onClick={() => setFilter(group.key)}>{group.label} <span className={ui.count}>{group.entries.length}</span></button>
              ))}
              {ingredient ? (
                <button type="button" className={`${ui.chip} ${styles.withChip}`} aria-pressed="true" onClick={() => navigate('/recetas', {}, { replace: true })} aria-label={`Quitar filtro: con ${ingredient.name}`}>
                  Con {ingredient.name} <Icon name="close" size={14} />
                </button>
              ) : null}
            </div>

            {visible.length === 0 ? (
              <div className={page.empty}>
                <h2>{needle ? `Nada con «${search.trim()}»` : 'Nada por acá'}</h2>
                <button type="button" className={ui.quiet} onClick={() => { setFilter('all'); setSearch(''); }}>Ver todas</button>
              </div>
            ) : visible.map(group => (
              <section key={group.key}>
                <h2 className={page.sectionTitle}>{group.label} <span>{group.entries.length}</span></h2>
                <div className={styles.grid}>
                  {group.entries.map(entry => <RecipeCard key={entry.recipe.id} entry={entry} items={plateItems(entry.recipe.id)} order={order++} />)}
                </div>
              </section>
            ))}
          </>}
      </div>
    </div>
  );
}

function RecipeCard({ entry, items, order }: { entry: AvailableRecipe; items: Item[]; order: number }) {
  const { recipe } = entry;
  const ready = isReady(entry);
  const almost = isAlmost(entry);
  const missing = getMissingText(entry);
  const warnings = filterAlreadyExplainedItems(entry, [...entry.supplyWarnings, ...entry.lowStockWarnings]);
  return (
    <button type="button" className={styles.card} style={{ '--i': Math.min(order, 14) } as CSSProperties} onClick={() => navigate(`/receta/${encodeURIComponent(recipe.id)}`)}>
      <RecipePlate className={styles.plate} items={items} img={recipe.img} muted={!ready && !almost} />
      <span className={styles.body}>
        <span className={`${ui.pill} ${ready ? ui.pillOk : almost ? ui.pillWarn : ''}`}>{ready ? <Icon name="check" size={13} /> : null}{AVAILABILITY_STATE_LABELS[entry.availabilityState]}</span>
        <strong className={styles.name}>{recipe.name}</strong>
        {missing ? <span className={styles.note}>{missing}</span> : warnings.length ? <span className={styles.note}>Queda poco: {formatItems(warnings)}</span> : null}
        <span className={styles.meta}>
          {recipe.time ? <span><Icon name="clock" size={14} />{recipe.time} min</span> : null}
          {recipe.servings ? <span><Icon name="users" size={14} />{recipe.servings}</span> : null}
          {recipe.meal.length ? <span>{recipe.meal.slice(0, 2).map(displayLabel).join(' · ')}</span> : null}
        </span>
      </span>
    </button>
  );
}
