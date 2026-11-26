import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { StatePicker } from '@/components/StatePicker';
import { Stepper } from '@/components/Stepper';
import ui from '@/components/ui.module.css';
import { COOKABLE_AVAILABILITY_STATES } from '@/consts';
import { buildAvailableRecipes } from '@/domain/availability';
import { formatMeasure, formatStock, isByState, isDeductible, isMeasured, recipeStep, splitRunningOut, stockStatus } from '@/domain/measures';
import { producedPayload, startingYield, yieldFood, yieldView } from '@/domain/yield';
import { useStore } from '@/store/useStore';
import type { CookRecipeResponseData, Item } from '@/types';
import { editableQuantity, formatQuantity, parseQuantity, roundQuantity, unitLabel } from '@/utils/quantity';
import {
  buildConsumptionOverrides, buildCookExtra, buildCookReviewModel, buildInitialAlternativeSelectionState, buildInitialOptionalSelectionState,
  buildInitialQuantityState, cookGroupHeading, stateItemsToMark, toggleGroupOption, validateCookReview,
} from '@/domain/cooking';
import type { CookReviewItem } from '@/domain/cooking';
import { FoodFinder } from './FoodFinder';
import { suggestedQuantity } from './recipeFormModel';
import forms from './forms.module.css';
import styles from './CookPanel.module.css';

// `factor`: the portions chosen over the ones the recipe makes; every amount is multiplied by it.
type CookPanelProps = { recipeId: string; factor?: number; onBusyChange: (busy: boolean) => void; onClose: () => void };

const NOTHING_PICKED: ReadonlySet<string> = new Set();

// Review what a recipe takes from the kitchen before taking it.
export function CookPanel({ recipeId, factor = 1, onBusyChange, onClose }: CookPanelProps) {
  const items = useStore(state => state.items);
  const inventory = useStore(state => state.inventory);
  const recipeItems = useStore(state => state.recipeItems);
  const recipes = useStore(state => state.recipes);
  const availableRecipe = useStore(state => state.availableRecipes.find(candidate => candidate.recipe.id === recipeId));
  const ready = useStore(state => state.status.items.loaded && state.status.recipeItems.loaded && state.status.inventory.fresh);
  const inventoryStatus = useStore(state => state.status.inventory);
  const load = useStore(state => state.load);
  const cookRecipe = useStore(state => state.cookRecipe);

  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [optionals, setOptionals] = useState<Record<string, boolean>>({});
  const [alternatives, setAlternatives] = useState<Record<string, string[]>>({});
  const [signature, setSignature] = useState('');
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [isCooking, setIsCooking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<CookRecipeResponseData | null>(null);
  // How much of what the recipe leaves came out, as typed; null until it is touched. And what was kept, for the end.
  const [made, setMade] = useState<string | null>(null);
  const [kept, setKept] = useState<{ item: Item; shown: number | null } | null>(null);
  // What goes by state and was there when cooking: kept as it was, so a tap on «No hay» does not hide the row.
  const [toMark, setToMark] = useState<CookReviewItem[]>([]);
  // What else went in this time, by food, and whether its finder is open.
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);

  useEffect(() => { onBusyChange(isCooking); return () => onBusyChange(false); }, [isCooking, onBusyChange]);

  const model = useMemo(
    () => buildCookReviewModel(recipeId, availableRecipe?.recipe ?? null, { items, inventory, recipeItems }, factor),
    [availableRecipe?.recipe, factor, inventory, items, recipeId, recipeItems],
  );
  // For other portions than the recipe's, whether there is enough is worked out again with the amounts multiplied.
  const scaled = useMemo(
    () => (availableRecipe && factor !== 1 ? buildAvailableRecipes({ items, inventory, recipes: [availableRecipe.recipe], recipeItems }, () => factor)[0] : availableRecipe),
    [availableRecipe, factor, inventory, items, recipeItems],
  );
  const isCookable = Boolean(scaled && COOKABLE_AVAILABILITY_STATES.includes(scaled.availabilityState));

  // «Agregar algo más»: any food the recipe does not take, deducted with the rest (Ángela, 19/11 and 25/11).
  const itemById = useMemo(() => new Map(items.map(item => [item.id, item])), [items]);
  const extras = useMemo(() => extraIds.flatMap(itemId => {
    const item = itemById.get(itemId);
    return item?.active ? [buildCookExtra(item, inventory, null)] : [];
  }), [extraIds, inventory, itemById]);
  const inRecipe = useMemo(() => new Set(recipeItems.filter(row => row.recipeId === recipeId).map(row => row.itemId)), [recipeId, recipeItems]);
  const candidates = useMemo(
    () => items.filter(item => item.active && (item.kind === 'ingredient' || item.kind === 'prep') && !inRecipe.has(item.id) && !extraIds.includes(item.id)),
    [extraIds, inRecipe, items],
  );
  // It starts like a new ingredient of a recipe (the amount the recipes use, or 1), times the portions cooked.
  const addExtra = (item: Item) => {
    const activeRecipeIds = new Set(recipes.filter(recipe => recipe.active).map(recipe => recipe.id));
    const start = suggestedQuantity(item, recipeItems, activeRecipeIds);
    setQuantities(current => ({ ...current, [item.id]: start === null ? '' : editableQuantity(roundQuantity(start * factor)) }));
    setExtraIds(current => [...current, item.id]);
    setAdding(false);
  };
  const removeExtra = (itemId: string) => setExtraIds(current => current.filter(id => id !== itemId));

  // What the recipe leaves to keep, as the hummus to its jar (Ángela, 25/11): it starts at what the recipe yields
  // times the portions, is corrected to what came out, and is added in the same request as the deductions.
  const yieldItem = useMemo(() => yieldFood(availableRecipe?.recipe, itemById), [availableRecipe?.recipe, itemById]);
  const yieldCounts = Boolean(yieldItem && !isByState(yieldItem));
  const madeText = made ?? (yieldItem && yieldCounts ? editableQuantity(startingYield(yieldItem, availableRecipe?.recipe.yieldQuantity ?? null, factor)) : '');
  const madeAmount = parseQuantity(madeText);

  useEffect(() => {
    if (!model.recipe || !ready || result || signature === model.signature) return;
    // A fresh read starts the recipe's rows again; what else went in keeps its amounts.
    setQuantities(current => ({
      ...Object.fromEntries(Object.entries(current).filter(([itemId]) => extraIds.includes(itemId))),
      ...Object.fromEntries(Object.entries(buildInitialQuantityState(model)).map(([itemId, value]) => [itemId, value.replace('.', ',')])),
    }));
    setOptionals(buildInitialOptionalSelectionState(model));
    setAlternatives(buildInitialAlternativeSelectionState(model));
    setSignature(model.signature);
  }, [extraIds, model, ready, result, signature]);

  const validationErrors = [
    ...validateCookReview({
      reviewModel: model, quantityByItemId: quantities, optionalSelectionByItemId: optionals, alternativeSelectionByGroupId: alternatives, extras, isCookable,
    }),
    ...(yieldItem && yieldCounts && madeAmount === null ? [`${yieldItem.name}: poné cuánto salió, por ejemplo 1.`] : []),
  ];
  const visibleErrors = hasTriedSubmit ? validationErrors : [];
  const setQuantity = (itemId: string, value: string) => setQuantities(current => ({ ...current, [itemId]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isCooking) return;
    setHasTriedSubmit(true);
    setProblem(null);
    if (validationErrors.length > 0) return;
    setIsCooking(true);
    const marks = stateItemsToMark(model, extras);
    const produced = producedPayload(yieldItem, madeAmount);
    const outcome = await cookRecipe({
      recipeId,
      consumptionOverrides: buildConsumptionOverrides({
        reviewModel: model, quantityByItemId: quantities, optionalSelectionByItemId: optionals, alternativeSelectionByGroupId: alternatives, extras,
      }),
      produced,
    });
    setIsCooking(false);
    if (!outcome.ok) { setProblem(outcome.error.message); return; }
    setHasTriedSubmit(false);
    setToMark(marks);
    setKept(yieldItem && produced.length > 0 ? { item: yieldItem, shown: madeAmount } : null);
    setResult(outcome.data);
  };

  if (result) {
    const runningOut = splitRunningOut(result.lowStockWarnings);
    // What was kept also comes back among the rows that changed: it is no deduction.
    const deducted = result.inventory.filter(row => row.itemId !== kept?.item.id).length;
    return (
      <div className={styles.done} role="status">
        <span className={styles.doneMark}><Icon name="check" size={44} /></span>
        <h3>¡Buen provecho!</h3>
        <p>{deducted === 0 ? 'No hubo nada que descontar.' : `Se descont${deducted === 1 ? 'ó 1 alimento' : `aron ${deducted} alimentos`} de tu cocina.`}</p>
        {kept ? <p>{isByState(kept.item) ? `${kept.item.name} quedó en «hay».` : `Se guardó ${formatQuantity(kept.shown ?? 0, yieldView(kept.item).unit)} de ${kept.item.name}.`}</p> : null}
        {runningOut.gone.length > 0 ? <p className={ui.warning}>Se terminó: {runningOut.gone.map(item => item.name).join(', ')}</p> : null}
        {runningOut.low.length > 0 ? <p className={ui.warning}>Queda poco de: {runningOut.low.map(item => item.name).join(', ')}</p> : null}
        {toMark.length > 0 ? <StateMarks entries={toMark} /> : null}
        <button type="button" className={ui.button} onClick={onClose}>Listo</button>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className={forms.waiting} role="status">
        {inventoryStatus.error && !inventoryStatus.loading ? <>
          <p>Para descontar hace falta leer el stock de la planilla, y ahora no responde.</p>
          <button type="button" className={ui.quiet} onClick={() => void load('inventory', true)}>Reintentar</button>
        </> : <><span className={ui.spinner} /><p>Trayendo el stock al día…</p></>}
      </div>
    );
  }
  if (!model.recipe) return <div className={forms.waiting}><p>No encontramos esa receta.</p></div>;
  if (!isCookable) return <div className={forms.waiting}><p>A esta receta todavía le falta algo. Mirá qué en su ficha.</p><button type="button" className={ui.quiet} onClick={onClose}>Volver</button></div>;

  const nothingToDeduct = model.requiredItems.length + model.optionalItems.length + model.alternativeGroups.length === 0;

  return (
    <form className={forms.form} onSubmit={submit}>
      <fieldset className={forms.fields} disabled={isCooking}>
        {problem ? <div className={ui.error} role="alert">{problem}</div> : null}
        {visibleErrors.length > 0 ? <div className={ui.error} role="alert"><strong>Revisá antes de seguir</strong><ul>{visibleErrors.map(message => <li key={message}>{message}</li>)}</ul></div> : null}
        {nothingToDeduct ? <p className={ui.notice}>Esta receta no descuenta nada: solo usa lo que va por estado y utensilios.</p> : null}

        {model.requiredItems.length > 0 ? (
          <section className={styles.section}>
            <h3>Se descuenta</h3>
            {model.requiredItems.map(entry => <CookRow key={entry.item.id} entry={entry} quantity={quantities[entry.item.id] ?? editableQuantity(entry.quantity)} onQuantity={value => setQuantity(entry.item.id, value)} />)}
          </section>
        ) : null}

        {model.optionalItems.length > 0 ? (
          <section className={styles.section}>
            <h3>Opcionales</h3>
            {model.optionalItems.map(entry => (
              <CookRow
                key={entry.item.id} entry={entry} quantity={quantities[entry.item.id] ?? editableQuantity(entry.quantity)} onQuantity={value => setQuantity(entry.item.id, value)}
                choice={{ type: 'checkbox', checked: optionals[entry.item.id] ?? false, label: `Usar ${entry.item.name}`, onChange: checked => setOptionals(current => ({ ...current, [entry.item.id]: checked })) }}
              />
            ))}
          </section>
        ) : null}

        {model.alternativeGroups.map(group => {
          // Exactly one, always: a radio, as before groups could take more. Anything else is ticked.
          const single = group.min === 1 && group.max === 1;
          const chosen = alternatives[group.groupId] ?? [];
          return (
            <section className={styles.section} key={group.groupId}>
              <h3>{cookGroupHeading(group)}</h3>
              {group.options.map(entry => (
                <CookRow
                  key={entry.item.id} entry={entry} quantity={quantities[entry.item.id] ?? editableQuantity(entry.quantity)} onQuantity={value => setQuantity(entry.item.id, value)}
                  choice={{
                    type: single ? 'radio' : 'checkbox',
                    name: group.groupId,
                    checked: chosen.includes(entry.item.id),
                    label: `Usar ${entry.item.name}`,
                    onChange: checked => setAlternatives(current => ({
                      ...current,
                      [group.groupId]: single ? [entry.item.id] : toggleGroupOption(group, current[group.groupId] ?? [], entry.item.id, checked),
                    })),
                  }}
                />
              ))}
            </section>
          );
        })}

        {extras.length > 0 ? (
          <section className={styles.section}>
            <h3>Algo más</h3>
            {extras.map(entry => (isDeductible(entry.item)
              ? <CookRow key={entry.item.id} entry={entry} quantity={quantities[entry.item.id] ?? ''} onQuantity={value => setQuantity(entry.item.id, value)} onRemove={() => removeExtra(entry.item.id)} />
              : (
                <div key={entry.item.id} className={styles.row}>
                  <FoodVisual className={styles.art} id={entry.item.id} category={entry.item.cat} kind={entry.item.kind} />
                  <div className={styles.rowText}><strong>{entry.item.name}</strong><span>No se descuenta: al terminar, decís si quedó poco</span></div>
                  <button type="button" className={ui.icon} onClick={() => removeExtra(entry.item.id)} aria-label={`Quitar ${entry.item.name}`}><Icon name="close" size={18} /></button>
                </div>
              )))}
          </section>
        ) : null}
        {adding ? (
          <section className={styles.section}>
            <h3>¿Qué más usaste?</h3>
            <FoodFinder items={candidates} selectedIds={NOTHING_PICKED} onPick={addExtra} label="Buscar qué más usaste" />
            <button type="button" className={`${ui.quiet} ${ui.small} ${styles.addMore}`} onClick={() => setAdding(false)}>Cerrar</button>
          </section>
        ) : (
          <button type="button" className={`${ui.quiet} ${ui.small} ${styles.addMore}`} onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Agregar algo más</button>
        )}

        {yieldItem ? (
          <section className={styles.section}>
            <h3>Se suma a tu cocina</h3>
            <div className={styles.row}>
              <FoodVisual className={styles.art} id={yieldItem.id} category={yieldItem.cat} kind={yieldItem.kind} />
              <div className={styles.rowText}>
                <strong>{yieldItem.name}</strong>
                <span>{yieldCounts ? `Hay ${formatStock(yieldItem, inventory.find(row => row.itemId === yieldItem.id && row.active) ?? null)}` : 'Queda en «hay»'}</span>
              </div>
              {yieldCounts ? (
                <Stepper value={madeText} onChange={setMade} step={yieldView(yieldItem).step} label={`Cuánto ${yieldItem.name} salió`}
                  unit={unitLabel(yieldView(yieldItem).unit, madeAmount ?? 2)} invalid={hasTriedSubmit && madeAmount === null} />
              ) : null}
            </div>
          </section>
        ) : null}

        {model.noDeductItems.length > 0 ? (
          <section className={styles.section}>
            <h3>No se descuenta: al terminar, decís si quedó poco</h3>
            <p className={styles.plain}>{model.noDeductItems.map(entry => entry.item.name).join(' · ')}</p>
          </section>
        ) : null}
      </fieldset>
      <div className={forms.footer}>
        <button type="submit" className={ui.button} disabled={isCooking}>{isCooking ? <><span className={ui.spinner} /> Descontando…</> : 'Cociné esto'}</button>
        <button type="button" className={ui.quiet} onClick={onClose} disabled={isCooking}>Cancelar</button>
      </div>
    </form>
  );
}

type Choice = { type: 'checkbox' | 'radio'; name?: string; checked: boolean; label: string; onChange: (checked: boolean) => void };

// After cooking, what goes by state and the recipe used: a tap says if it ran low or ran out.
function StateMarks({ entries }: { entries: CookReviewItem[] }) {
  const inventory = useStore(state => state.inventory);
  const setStockState = useStore(state => state.setStockState);
  const notify = useStore(state => state.notify);
  return (
    <section className={styles.marks} aria-label="Cómo quedó lo que va por estado">
      <h4>¿Quedó poco de algo?</h4>
      {entries.map(entry => {
        const row = inventory.find(candidate => candidate.itemId === entry.item.id && candidate.active) ?? null;
        return (
          <div key={entry.item.id} className={styles.mark}>
            <FoodVisual className={styles.markArt} id={entry.item.id} category={entry.item.cat} kind={entry.item.kind} />
            <strong>{entry.item.name}</strong>
            <StatePicker
              value={stockStatus(entry.item, row)}
              label={`Cuánto queda de ${entry.item.name}`}
              onChange={state => void setStockState(entry.item.id, state).then(saved => {
                if (!saved.ok) notify('error', `No se guardó ${entry.item.name}: ${saved.error.message}`);
              })}
            />
          </div>
        );
      })}
    </section>
  );
}

function CookRow({ entry, quantity, onQuantity, choice, onRemove }: { entry: CookReviewItem; quantity: string; onQuantity: (value: string) => void; choice?: Choice; onRemove?: () => void }) {
  const off = Boolean(choice && !choice.checked);
  const measure = entry.inventoryItem && isMeasured(entry.item) ? formatMeasure(entry.item, entry.inventoryItem.quantity) : '';
  return (
    <div className={`${styles.row} ${off ? styles.off : ''}`}>
      {choice ? <input type={choice.type} name={choice.name} checked={choice.checked} aria-label={choice.label} onChange={event => choice.onChange(event.target.checked)} /> : null}
      <FoodVisual className={styles.art} id={entry.item.id} category={entry.item.cat} kind={entry.item.kind} />
      <div className={styles.rowText}>
        <strong>{entry.item.name}</strong>
        <span>{entry.inventoryItem ? `Hay ${formatStock(entry.item, entry.inventoryItem)}${measure ? ` · ${measure}` : ''}` : 'No hay'}</span>
      </div>
      <Stepper value={quantity} onChange={onQuantity} step={recipeStep(entry.unit)} label={`Cuánto ${entry.item.name} usaste`} unit={unitLabel(entry.unit, parseQuantity(quantity) ?? 2)} disabled={off} />
      {onRemove ? <button type="button" className={ui.icon} onClick={onRemove} aria-label={`Quitar ${entry.item.name}`}><Icon name="close" size={18} /></button> : null}
    </div>
  );
}
