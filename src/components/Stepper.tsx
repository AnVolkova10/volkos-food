import { Icon } from './Icon';
import { editableQuantity, nudge, parseQuantity } from '@/utils/quantity';
import styles from './Stepper.module.css';

type StepperProps = {
  value: string;
  onChange: (value: string) => void;
  step?: number;
  label: string;
  unit?: string;
  disabled?: boolean;
  invalid?: boolean;
  large?: boolean;
  autoFocus?: boolean;
  // The buttons move the amount some other way than by `step` on what is shown: by a portion, in grams.
  onStep?: (direction: 1 | -1) => void;
};

// Amounts are text so "1,5" and half-typed numbers survive; the buttons nudge.
export function Stepper({ value, onChange, step = 1, label, unit, disabled = false, invalid = false, large = false, autoFocus = false, onStep }: StepperProps) {
  const press = (direction: 1 | -1) => (onStep ? onStep(direction) : onChange(editableQuantity(nudge(parseQuantity(value) ?? 0, step, direction))));
  return (
    <div className={`${styles.stepper} ${large ? styles.large : ''} ${invalid ? styles.invalid : ''}`}>
      <button type="button" onClick={() => press(-1)} disabled={disabled || (parseQuantity(value) ?? 0) <= 0} aria-label={`Restar a ${label}`}><Icon name="minus" size={18} /></button>
      <label>
        <input inputMode="decimal" value={value} disabled={disabled} aria-label={label} aria-invalid={invalid} autoFocus={autoFocus} onFocus={event => event.target.select()} onChange={event => onChange(event.target.value)} />
        {unit ? <span>{unit}</span> : null}
      </label>
      <button type="button" onClick={() => press(1)} disabled={disabled} aria-label={`Sumar a ${label}`}><Icon name="plus" size={18} /></button>
    </div>
  );
}
