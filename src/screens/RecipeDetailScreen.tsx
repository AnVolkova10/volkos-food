import { useState } from 'react';
import { closePanel, goBack, openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { RecipePlate, usePlateItems } from '@/components/RecipePlate';
import { RecipeStatePill } from '@/components/RecipeStatePill';
import { Sheet } from '@/components/Sheet';
import { Loader } from '@/components/Loader';
import ui from '@/components/ui.module.css';
import { DIFFICULTY_LABELS, RECIPE_FLAVOR_OPTIONS } from '@/consts';
import { buildAvailableRecipes } from '@/domain/availability';
import { dietLabel, recipeDiet } from '@/domain/diet';
import { readInstructions } from '@/domain/instructions';
import { formatStock, isByState } from '@/domain/measures';
import { startingYield, yieldFood, yieldView } from '@/domain/yield';
import { useStore } from '@/store/useStore';
import type { AvailableRecipe } from '@/types';
import { displayLabel } from '@/utils/foodPresentation';
import { formatQuantity, roundQuantity } from '@/utils/quantity';
import { useScreenOn } from '@/utils/screenOn';
import { CookPanel } from './CookPanel';
import book from './book.module.css';
import { buildNotices, buildRecipeDetailRows, describeGroup, getRowState, groupRowsByAlternative, isFoodRow } from './recipeDetailModel';
import type { RecipeDetailRow } from './recipeDetailModel';
import { getMissingText, isAlmost, isReady } from './recipesModel';
import page from './page.module.css';
import styles from './RecipeDetailScreen.module.css';

// The card already says what is missing; the notices keep only what it does not.
const SHOWN_ELSEWHERE = /^(Falta requerido|Opcional faltante|Herramienta faltante|Se terminó|Queda poco|Faltan? (una opción|\S+ opciones) de)/;
const FLAVOR_LABELS = new Map(RECIPE_FLAVOR_OPTIONS.map(option => [option.value, option.label]));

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
  // For how many: null is the recipe's own portions.
  const [portions, setPortions] = useState<number | null>(null);
  // With the recipe on screen, a phone does not let its screen go dark, to cook following it (Ángela, 26/11).
  useScreenOn(Boolean(entry));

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
        <div className={book.book}>
          {availability.loading && !availability.fresh
            ? <Loader label="Abriendo la receta…" />
            : <div className={page.empty}><h2>No encontramos esa receta</h2><p>Puede que se haya archivado o que su identificador haya cambiado.</p></div>}
        </div>
      </div>
    );
  }

  const { recipe } = entry;
  const archived = !recipe.active;
  // Other portions multiply every amount, and whether there is enough is worked out again with them.
  const base = recipe.servings && recipe.servings > 0 ? recipe.servings : 1;
  const servings = portions ?? base;
  const factor = servings / base;
  const view = factor === 1 ? entry : buildAvailableRecipes({ items, inventory, recipes: [recipe], recipeItems }, () => factor)[0];
  const ready = isReady(view);
  const almost = isAlmost(view);
  const itemById = new Map(items.map(item => [item.id, item]));
  const diet = dietLabel(recipeDiet(recipeId, recipeItems, itemById));
  // What cooking it leaves to keep, as the hummus to its jar, for the portions chosen.
  const keeps = yieldFood(recipe, itemById);
  const keepsAmount = keeps && !isByState(keeps) ? formatQuantity(startingYield(keeps, recipe.yieldQuantity, factor), yieldView(keeps).unit) : '';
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
  const notices = archived ? [] : buildNotices(view, [...availability.issues, ...recipeItemsStatus.issues], rows.filter(row => !row.item))
    .filter(notice => !SHOWN_ELSEWHERE.test(notice));
  const { byline, steps } = readInstructions(recipe.instructions);
  const missing = archived ? '' : getMissingText(view);

  return (
    <div className={page.page}>
      {back}
      {/* The recipe as an open book (Ángela, 25/11): the plate, what it is and what it takes on the left page; how it
          is made on the right one. On a phone, one page. */}
      <article className={`${book.book} ${book.twoPages}`}>
        <div className={book.spread}>
          <div className={book.page}>
            {archived ? (
              <div className={`${ui.notice} ${styles.archived}`} role="status">
                <span><strong>Archivada.</strong> No aparece en Recetas ni se puede cocinar.</span>
                <button type="button" className={`${ui.quiet} ${ui.small}`} disabled={restoring} onClick={() => void restore()}>
                  {restoring ? <span className={ui.spinner} /> : null} Recuperar
                </button>
              </div>
            ) : null}
            <header className={styles.hero}>
              <RecipePlate className={styles.plate} items={plateItems(recipeId)} muted={archived || (!ready && !almost)} />
              <div className={styles.heroText}>
                {archived ? <span className={ui.pill}>Archivada</span> : <RecipeStatePill entry={view} />}
                <h1 className={`${page.title} ${styles.title}`}>{recipe.name}</h1>
              </div>
            </header>
            {recipe.description ? <p className={styles.description}>{recipe.description}</p> : null}
            <ul className={styles.meta}>
              {recipe.time ? <li><Icon name="clock" size={16} />{recipe.time} min</li> : null}
              <li className={styles.portions}>
                <button type="button" aria-label="Una porción menos" disabled={servings <= 1} onClick={() => setPortions(Math.max(1, servings - 1))}><Icon name="minus" size={14} /></button>
                <span aria-live="polite"><Icon name="users" size={16} />{servings} {servings === 1 ? 'porción' : 'porciones'}</span>
                <button type="button" aria-label="Una porción más" onClick={() => setPortions(servings + 1)}><Icon name="plus" size={14} /></button>
              </li>
              {recipe.difficulty ? <li>{DIFFICULTY_LABELS[recipe.difficulty]}</li> : null}
              {recipe.meal.map(meal => <li key={meal}>{displayLabel(meal)}</li>)}
              {recipe.occasion.map(occasion => <li key={`occasion:${occasion}`}>{displayLabel(occasion)}</li>)}
              {recipe.flavor.map(flavor => <li key={`flavor:${flavor}`}>{FLAVOR_LABELS.get(flavor) ?? flavor}</li>)}
              {diet ? <li>{diet}</li> : null}
            </ul>
            <div className={styles.cta}>
              <button type="button" className={ui.button} disabled={!ready} onClick={() => openPanel('cocinar')}><Icon name="pot" size={19} /> Cocinar</button>
              <button type="button" className={`${ui.quiet} ${styles.edit}`} onClick={() => openPanel('receta', recipe.id)}><Icon name="pencil" size={17} /> Editar</button>
              <button type="button" className={`${ui.quiet} ${styles.edit}`} onClick={() => openPanel('copia', recipe.id)}><Icon name="copy" size={17} /> Duplicar</button>
              {!ready && missing ? <span className={styles.missing}>{missing}</span> : null}
            </div>

            {notices.length > 0 ? <div className={ui.warning}><ul>{notices.map(notice => <li key={notice}>{notice}</li>)}</ul></div> : null}

            <div className={styles.ingredients}>
              {!recipeItemsStatus.loaded ? <Loader label="Trayendo los ingredientes…" /> : null}
              {main.length > 0 ? <RowsSection title={factor === 1 ? 'Ingredientes' : `Ingredientes para ${servings} ${servings === 1 ? 'porción' : 'porciones'}`} rows={main} entry={view} factor={factor} /> : null}
              {[...grouped.entries()].map(([groupId, groupRows]) => {
                const group = describeGroup(groupId, groupRows, view);
                return (
                  <section key={groupId} className={styles.section}>
                    <h2 className={page.sectionTitle}>{group.heading}{group.lack ? <span>{group.lack}</span> : null}</h2>
                    <ul className={`${styles.rows} ${styles.alternatives}`}>{groupRows.map(row => <Row key={row.recipeItem.itemId} row={row} entry={view} factor={factor} />)}</ul>
                  </section>
                );
              })}
              {others.map(section => <RowsSection key={section.title} title={section.title} rows={section.rows} entry={view} factor={factor} />)}
              {keeps ? (
                <section className={styles.section}>
                  <h2 className={page.sectionTitle}>Deja para guardar</h2>
                  <ul className={styles.rows}>
                    <li className={styles.row}>
                      <FoodVisual className={styles.art} id={keeps.id} category={keeps.cat} kind={keeps.kind} />
                      <div className={styles.rowText}><strong>{keeps.name}</strong><span>{keepsAmount || 'Queda en «hay»'}</span></div>
                      <span className={styles.state}><Icon name="plus" size={15} /> Se suma al cocinar</span>
                    </li>
                  </ul>
                </section>
              ) : null}
            </div>
          </div>

          <div className={`${book.page} ${styles.method}`}>
            {steps.length > 0 ? <section>
              <h2 className={`${page.sectionTitle} ${styles.methodTitle}`}>Preparación{byline ? <span className={styles.byline}>{byline}</span> : null}</h2>
              <ol className={styles.steps}>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
            </section> : null}
            {recipe.notes ? <section>
              <h2 className={page.sectionTitle}>Notas</h2>
              <p className={styles.notes}>{recipe.notes}</p>
            </section> : null}
            {steps.length === 0 && !recipe.notes ? <p className={styles.blank}>Todavía sin preparación: se escribe en «Editar».</p> : null}
          </div>
        </div>
      </article>

      <Sheet open={cooking} title={`Cocinar ${recipe.name}`} busy={busy} onClose={() => { if (!busy) closePanel(); }}>
        {session > 0 ? <CookPanel key={session} recipeId={recipeId} factor={factor} onBusyChange={setBusy} onClose={closePanel} /> : null}
      </Sheet>
    </div>
  );
}

function RowsSection({ title, rows, entry, factor }: { title: string; rows: RecipeDetailRow[]; entry: AvailableRecipe; factor: number }) {
  return (
    <section className={styles.section}>
      <h2 className={page.sectionTitle}>{title}</h2>
      <ul className={styles.rows}>{rows.map((row, index) => <Row key={`${row.recipeItem.itemId}:${index}`} row={row} entry={entry} factor={factor} />)}</ul>
    </section>
  );
}

function Row({ row, entry, factor }: { row: RecipeDetailRow; entry: AvailableRecipe; factor: number }) {
  const state = getRowState(row, entry);
  const isTool = row.item?.kind === 'tool';
  const byState = Boolean(row.item && isByState(row.item));
  // Tools and what goes by state carry no amount: the recipe just takes them.
  const amount = isTool || byState ? '' : formatQuantity(roundQuantity((row.recipeItem.quantity ?? 1) * factor), row.item?.unit ?? '');
  const stock = row.inventoryItem && row.item && !isTool && !byState ? formatStock(row.item, row.inventoryItem) : '';
  return (
    <li className={styles.row} data-tone={state.tone}>
      <FoodVisual className={styles.art} id={row.item?.id} category={row.item?.cat} kind={row.item?.kind} ghost={state.tone === 'missing'} />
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
