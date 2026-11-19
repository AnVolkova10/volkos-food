import { useState } from 'react';
import { closePanel, goBack, openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { RecipePlate, usePlateItems } from '@/components/RecipePlate';
import { RecipeStatePill } from '@/components/RecipeStatePill';
import { Sheet } from '@/components/Sheet';
import ui from '@/components/ui.module.css';
import { formatStock, isByState } from '@/domain/measures';
import { useStore } from '@/store/useStore';
import type { AvailableRecipe } from '@/types';
import { displayLabel } from '@/utils/foodPresentation';
import { formatQuantity } from '@/utils/quantity';
import { CookPanel } from './CookPanel';
import { buildNotices, buildRecipeDetailRows, getAlternativeGroupLabel, getRowState, groupRowsByAlternative, isFoodRow } from './recipeDetailModel';
import type { RecipeDetailRow } from './recipeDetailModel';
import { getMissingText, isAlmost, isReady } from './recipesModel';
import page from './page.module.css';
import styles from './RecipeDetailScreen.module.css';

// The card already says what is missing; the notices keep only what it does not.
const SHOWN_ELSEWHERE = /^(Falta requerido|Opcional faltante|Herramienta faltante|Se terminó|Queda poco|Falta una opción)/;

export function RecipeDetailScreen({ recipeId, cooking }: { recipeId: string; cooking: boolean }) {
  const items = useStore(state => state.items);
  const inventory = useStore(state => state.inventory);
  const recipeItems = useStore(state => state.recipeItems);
  const entry = useStore(state => state.availableRecipes.find(candidate => candidate.recipe.id === recipeId));
  const availability = useStore(state => state.status.availableRecipes);
  const recipeItemsStatus = useStore(state => state.status.recipeItems);
  const saveRecipe = useStore(state => state.saveRecipe);
  const notify = useStore(state => state.notify);
  const plateItems = usePlateItems();
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState(0);
  const [wasCooking, setWasCooking] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // Each time the panel opens it starts clean.
  if (cooking !== wasCooking) {
    setWasCooking(cooking);
    if (cooking) setSession(current => current + 1);
  }

  const back = (
    <button type="button" className={`${ui.ghost} ${ui.small} ${page.back}`} onClick={() => goBack('/recetas')}>
      <Icon name="arrow-left" size={17} /> Recetas
    </button>
  );

  if (!entry) {
    return (
      <div className={`${page.page} ${page.narrow}`}>
        {back}
        <div className={page.cloth}>
          {availability.loading && !availability.fresh
            ? <div className={page.loading} role="status"><span className={ui.spinner} /> Abriendo la receta…</div>
            : <div className={page.empty}><h2>No encontramos esa receta</h2><p>Puede que se haya archivado o que su identificador haya cambiado.</p></div>}
        </div>
      </div>
    );
  }

  const { recipe } = entry;
  const archived = !recipe.active;
  const ready = isReady(entry);
  const almost = isAlmost(entry);
  const restore = async () => {
    setRestoring(true);
    const result = await saveRecipe({ originalId: recipe.id, recipe: { active: true } });
    setRestoring(false);
    notify(result.ok ? 'ok' : 'error', result.ok ? `${recipe.name} volvió al recetario` : result.error.message);
  };
  const rows = buildRecipeDetailRows(recipeId, recipeItems, items, inventory);
  const visibleRows = rows.filter(row => row.item?.active ?? true);
  const grouped = groupRowsByAlternative(visibleRows);
  const single = visibleRows.filter(row => !row.recipeItem.groupId);
  // What goes by state sits with the rest of the ingredients: it is needed the same, only without an amount.
  const main = single.filter(row => isFoodRow(row) && row.recipeItem.requirement !== 'optional');
  const others: { title: string; rows: RecipeDetailRow[] }[] = [
    { title: 'Opcionales', rows: single.filter(row => isFoodRow(row) && row.recipeItem.requirement === 'optional') },
    { title: 'Utensilios', rows: single.filter(row => row.item?.kind === 'tool') },
    { title: 'Insumos', rows: single.filter(row => row.item?.kind === 'supply') },
  ].filter(section => section.rows.length > 0);
  // An archived recipe says so once, with a way back, instead of listing it as a data problem.
  const notices = archived ? [] : buildNotices(entry, [...availability.issues, ...recipeItemsStatus.issues], rows.filter(row => !row.item))
    .filter(notice => !SHOWN_ELSEWHERE.test(notice));
  const steps = recipe.instructions.split('\n').map(line => line.replace(/^\s*\d+[.)-]\s*/, '').trim()).filter(Boolean);
  const missing = archived ? '' : getMissingText(entry);

  return (
    <div className={`${page.page} ${page.narrow}`}>
      {back}
      <article className={page.cloth}>
        {archived ? (
          <div className={`${ui.notice} ${styles.archived}`} role="status">
            <span><strong>Archivada.</strong> No aparece en Recetas ni se puede cocinar.</span>
            <button type="button" className={`${ui.quiet} ${ui.small}`} disabled={restoring} onClick={() => void restore()}>
              {restoring ? <span className={ui.spinner} /> : null} Recuperar
            </button>
          </div>
        ) : null}
        <header className={styles.hero}>
          <RecipePlate className={styles.plate} items={plateItems(recipeId)} img={recipe.img} muted={archived || (!ready && !almost)} />
          <div className={styles.heroText}>
            {archived ? <span className={ui.pill}>Archivada</span> : <RecipeStatePill entry={entry} />}
            <h1 className={page.title}>{recipe.name}</h1>
            {recipe.description ? <p className={styles.description}>{recipe.description}</p> : null}
            <ul className={styles.meta}>
              {recipe.time ? <li><Icon name="clock" size={16} />{recipe.time} min</li> : null}
              {recipe.servings ? <li><Icon name="users" size={16} />{recipe.servings} {recipe.servings === 1 ? 'porción' : 'porciones'}</li> : null}
              {recipe.difficulty ? <li>{displayLabel(recipe.difficulty)}</li> : null}
              {recipe.meal.map(meal => <li key={meal}>{displayLabel(meal)}</li>)}
            </ul>
            <div className={styles.cta}>
              <button type="button" className={ui.button} disabled={!ready} onClick={() => openPanel('cocinar')}><Icon name="pot" size={19} /> Cocinar</button>
              <button type="button" className={`${ui.quiet} ${styles.edit}`} onClick={() => openPanel('receta', recipe.id)}><Icon name="pencil" size={17} /> Editar</button>
              {!ready && missing ? <span className={styles.missing}>{missing}</span> : null}
            </div>
          </div>
        </header>

        {notices.length > 0 ? <div className={`${ui.warning} ${styles.notices}`}><ul>{notices.map(notice => <li key={notice}>{notice}</li>)}</ul></div> : null}

        <div className={styles.columns}>
          <div>
            {!recipeItemsStatus.loaded ? <div className={page.loading} role="status"><span className={ui.spinner} /> Trayendo los ingredientes…</div> : null}
            {main.length > 0 ? <RowsSection title="Ingredientes" rows={main} entry={entry} /> : null}
            {[...grouped.entries()].map(([groupId, groupRows]) => (
              <section key={groupId} className={styles.section}>
                <h2 className={page.sectionTitle}>
                  Uno de estos{getAlternativeGroupLabel(groupId, entry) === 'Sin opciones disponibles' ? <span>no hay ninguno</span> : null}
                </h2>
                <ul className={`${styles.rows} ${styles.alternatives}`}>{groupRows.map(row => <Row key={row.recipeItem.itemId} row={row} entry={entry} />)}</ul>
              </section>
            ))}
            {others.map(section => <RowsSection key={section.title} title={section.title} rows={section.rows} entry={entry} />)}
          </div>
          {steps.length > 0 || recipe.notes ? (
            <div>
              {steps.length > 0 ? <>
                <h2 className={page.sectionTitle}>Preparación</h2>
                <ol className={styles.steps}>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
              </> : null}
              {recipe.notes ? <>
                <h2 className={page.sectionTitle}>Notas</h2>
                <p className={styles.notes}>{recipe.notes}</p>
              </> : null}
            </div>
          ) : null}
        </div>
      </article>

      <Sheet open={cooking} title={`Cocinar ${recipe.name}`} busy={busy} onClose={() => { if (!busy) closePanel(); }}>
        {session > 0 ? <CookPanel key={session} recipeId={recipeId} onBusyChange={setBusy} onClose={closePanel} /> : null}
      </Sheet>
    </div>
  );
}

function RowsSection({ title, rows, entry }: { title: string; rows: RecipeDetailRow[]; entry: AvailableRecipe }) {
  return (
    <section className={styles.section}>
      <h2 className={page.sectionTitle}>{title}</h2>
      <ul className={styles.rows}>{rows.map((row, index) => <Row key={`${row.recipeItem.itemId}:${index}`} row={row} entry={entry} />)}</ul>
    </section>
  );
}

function Row({ row, entry }: { row: RecipeDetailRow; entry: AvailableRecipe }) {
  const state = getRowState(row, entry);
  const isTool = row.item?.kind === 'tool';
  const byState = Boolean(row.item && isByState(row.item));
  // Tools and what goes by state carry no amount: the recipe just takes them.
  const amount = isTool || byState ? '' : formatQuantity(row.recipeItem.quantity ?? 1, row.recipeItem.unit || row.item?.unit || '');
  const stock = row.inventoryItem && row.item && !isTool && !byState ? formatStock(row.item, row.inventoryItem) : '';
  return (
    <li className={styles.row} data-tone={state.tone}>
      <FoodVisual className={styles.art} name={row.item?.name} img={row.item?.img} category={row.item?.cat} kind={row.item?.kind} ghost={state.tone === 'missing'} />
      <div className={styles.rowText}>
        <strong>{row.item?.name ?? row.recipeItem.itemId}</strong>
        <span>{[amount, row.recipeItem.notes].filter(Boolean).join(' · ')}</span>
      </div>
      <span className={styles.state}>
        {state.tone === 'ok' ? <Icon name="check" size={15} /> : state.tone === 'error' ? <Icon name="alert" size={15} /> : null}
        {state.tone === 'ok' && stock ? `Hay ${stock}` : state.label}
      </span>
    </li>
  );
}
