import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { Stepper } from '@/components/Stepper';
import ui from '@/components/ui.module.css';
import { COOKABLE_AVAILABILITY_STATES } from '@/consts';
import { useStore } from '@/store/useStore';
import type { CookRecipeResponseData } from '@/types';
import { editableQuantity, formatQuantity, quantityStep, unitLabel } from '@/utils/quantity';
import { splitRunningOut } from '@/utils/stockStatus';
import {
  buildConsumptionOverrides, buildCookReviewModel, buildInitialAlternativeSelectionState, buildInitialOptionalSelectionState,
  buildInitialQuantityState, validateCookReview,
} from '@/domain/cooking';
import type { CookReviewItem } from '@/domain/cooking';
import forms from './forms.module.css';
import styles from './CookPanel.module.css';

type CookPanelProps = { recipeId: string; onBusyChange: (busy: boolean) => void; onClose: () => void };

// Review what a recipe takes from the kitchen before taking it.
export function CookPanel({ recipeId, onBusyChange, onClose }: CookPanelProps) {
  const items = useStore(state => state.items);
  const inventory = useStore(state => state.inventory);
  const recipeItems = useStore(state => state.recipeItems);
  const availableRecipe = useStore(state => state.availableRecipes.find(candidate => candidate.recipe.id === recipeId));
  const ready = useStore(state => state.status.items.loaded && state.status.recipeItems.loaded && state.status.inventory.fresh);
  const inventoryStatus = useStore(state => state.status.inventory);
  const load = useStore(state => state.load);
  const cookRecipe = useStore(state => state.cookRecipe);

  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [optionals, setOptionals] = useState<Record<string, boolean>>({});
  const [alternatives, setAlternatives] = useState<Record<string, string>>({});
  const [signature, setSignature] = useState('');
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [isCooking, setIsCooking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<CookRecipeResponseData | null>(null);

  useEffect(() => { onBusyChange(isCooking); return () => onBusyChange(false); }, [isCooking, onBusyChange]);

  const model = useMemo(
    () => buildCookReviewModel(recipeId, availableRecipe?.recipe ?? null, { items, inventory, recipeItems }),
    [availableRecipe?.recipe, inventory, items, recipeId, recipeItems],
  );
  const isCookable = Boolean(availableRecipe && COOKABLE_AVAILABILITY_STATES.includes(availableRecipe.availabilityState));

  useEffect(() => {
    if (!model.recipe || !ready || result || signature === model.signature) return;
    setQuantities(Object.fromEntries(Object.entries(buildInitialQuantityState(model)).map(([itemId, value]) => [itemId, value.replace('.', ',')])));
    setOptionals(buildInitialOptionalSelectionState(model));
    setAlternatives(buildInitialAlternativeSelectionState(model));
    setSignature(model.signature);
  }, [model, ready, result, signature]);

  const validationErrors = validateCookReview({
    reviewModel: model, quantityByItemId: quantities, optionalSelectionByItemId: optionals, alternativeSelectionByGroupId: alternatives, isCookable,
  });
  const visibleErrors = hasTriedSubmit ? validationErrors : [];
  const setQuantity = (itemId: string, value: string) => setQuantities(current => ({ ...current, [itemId]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isCooking) return;
    setHasTriedSubmit(true);
    setProblem(null);
    if (validationErrors.length > 0) return;
    setIsCooking(true);
    const outcome = await cookRecipe({
      recipeId,
      consumptionOverrides: buildConsumptionOverrides({
        reviewModel: model, quantityByItemId: quantities, optionalSelectionByItemId: optionals, alternativeSelectionByGroupId: alternatives,
      }),
    });
    setIsCooking(false);
    if (!outcome.ok) { setProblem(outcome.error.message); return; }
    setHasTriedSubmit(false);
    setResult(outcome.data);
  };

  if (result) {
    const runningOut = splitRunningOut(result.lowStockWarnings);
    return (
      <div className={styles.done} role="status">
        <span className={styles.doneMark}><Icon name="check" size={44} /></span>
        <h3>¡Buen provecho!</h3>
        <p>{result.inventory.length === 0 ? 'No hubo nada que descontar.' : `Se descont${result.inventory.length === 1 ? 'ó 1 alimento' : `aron ${result.inventory.length} alimentos`} de tu cocina.`}</p>
        {runningOut.gone.length > 0 ? <p className={ui.warning}>Se terminó: {runningOut.gone.map(item => item.name).join(', ')}</p> : null}
        {runningOut.low.length > 0 ? <p className={ui.warning}>Queda poco de: {runningOut.low.map(item => item.name).join(', ')}</p> : null}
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
        {nothingToDeduct ? <p className={ui.notice}>Esta receta no descuenta nada: solo usa básicos y utensilios.</p> : null}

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

        {model.alternativeGroups.map(group => (
          <section className={styles.section} key={group.groupId}>
            <h3>Elegí uno</h3>
            {group.options.map(entry => (
              <CookRow
                key={entry.item.id} entry={entry} quantity={quantities[entry.item.id] ?? editableQuantity(entry.quantity)} onQuantity={value => setQuantity(entry.item.id, value)}
                choice={{ type: 'radio', name: group.groupId, checked: alternatives[group.groupId] === entry.item.id, label: `Usar ${entry.item.name}`, onChange: () => setAlternatives(current => ({ ...current, [group.groupId]: entry.item.id })) }}
              />
            ))}
          </section>
        ))}

        {model.noDeductItems.length > 0 ? (
          <section className={styles.section}>
            <h3>No se descuenta</h3>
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

function CookRow({ entry, quantity, onQuantity, choice }: { entry: CookReviewItem; quantity: string; onQuantity: (value: string) => void; choice?: Choice }) {
  const off = Boolean(choice && !choice.checked);
  return (
    <div className={`${styles.row} ${off ? styles.off : ''}`}>
      {choice ? <input type={choice.type} name={choice.name} checked={choice.checked} aria-label={choice.label} onChange={event => choice.onChange(event.target.checked)} /> : null}
      <FoodVisual className={styles.art} name={entry.item.name} img={entry.item.img} category={entry.item.cat} kind={entry.item.kind} />
      <div className={styles.rowText}>
        <strong>{entry.item.name}</strong>
        <span>{entry.inventoryItem ? `Hay ${formatQuantity(entry.inventoryItem.quantity, entry.item.unit)}` : 'No hay'}</span>
      </div>
      <Stepper value={quantity} onChange={onQuantity} step={quantityStep(entry.unit)} label={`Cuánto ${entry.item.name} usaste`} unit={unitLabel(entry.unit)} disabled={off} />
    </div>
  );
}
