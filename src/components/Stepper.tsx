import { Icon } from './Icon';
import { editableQuantity, parseQuantity, roundQuantity } from '@/utils/quantity';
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
};

// Amounts are text so "1,5" and half-typed numbers survive; the buttons nudge.
export function Stepper({ value, onChange, step = 1, label, unit, disabled = false, invalid = false, large = false, autoFocus = false }: StepperProps) {
  const nudge = (direction: 1 | -1) => {
    const current = parseQuantity(value) ?? 0;
    // Land on multiples of the step: 0,6 + 1 → 1, then 2.
    const next = direction === 1 ? Math.floor(current / step + 1e-9) * step + step : Math.ceil(current / step - 1e-9) * step - step;
    onChange(editableQuantity(Math.max(0, roundQuantity(next))));
  };
  return (
    <div className={`${styles.stepper} ${large ? styles.large : ''} ${invalid ? styles.invalid : ''}`}>
      <button type="button" onClick={() => nudge(-1)} disabled={disabled || (parseQuantity(value) ?? 0) <= 0} aria-label={`Restar a ${label}`}><Icon name="minus" size={18} /></button>
      <label>
        <input inputMode="decimal" value={value} disabled={disabled} aria-label={label} aria-invalid={invalid} autoFocus={autoFocus} onFocus={event => event.target.select()} onChange={event => onChange(event.target.value)} />
        {unit ? <span>{unit}</span> : null}
      </label>
      <button type="button" onClick={() => nudge(1)} disabled={disabled} aria-label={`Sumar a ${label}`}><Icon name="plus" size={18} /></button>
    </div>
  );
}
