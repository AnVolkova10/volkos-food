import ui from './ui.module.css';
import { STOCK_STATE_OPTIONS } from '@/consts';
import type { StockState } from '@/types';
import styles from './StatePicker.module.css';

type StatePickerProps = {
  value: StockState;
  onChange: (state: StockState) => void;
  label: string;
  disabled?: boolean;
  wide?: boolean;
};

// Hay · Queda poco · No hay, for what goes by state: one tap and it is said.
export function StatePicker({ value, onChange, label, disabled = false, wide = false }: StatePickerProps) {
  return (
    <div className={`${ui.segmented} ${wide ? styles.wide : ''}`} role="radiogroup" aria-label={label}>
      {STOCK_STATE_OPTIONS.map(option => (
        <button
          key={option.value}
          type="button"
          role="radio"
          className={`${ui.segment} ${styles.option}`}
          data-state={option.value}
          aria-checked={value === option.value}
          disabled={disabled}
          onClick={() => { if (value !== option.value) onChange(option.value); }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
