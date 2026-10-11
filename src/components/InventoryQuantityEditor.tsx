import { useEffect, useState } from 'react';
import type { InventoryItem, Item, UpdateInventoryItemPayload } from '@/types';
import { displayLabel } from '@/utils/foodPresentation';
import styles from './InventoryQuantityEditor.module.css';

type InventoryQuantityEditorProps = {
  item: Item;
  inventoryItem: InventoryItem | null;
  isSaving: boolean;
  onSave: (payload: UpdateInventoryItemPayload) => Promise<void>;
};

export function InventoryQuantityEditor({
  item,
  inventoryItem,
  isSaving,
  onSave,
}: InventoryQuantityEditorProps) {
  const [quantityValue, setQuantityValue] = useState(
    formatEditableQuantity(inventoryItem?.quantity ?? 0),
  );

  useEffect(() => {
    setQuantityValue(formatEditableQuantity(inventoryItem?.quantity ?? 0));
  }, [inventoryItem?.quantity]);

  const parsedQuantity = parseQuantity(quantityValue);
  const hasInvalidQuantity = parsedQuantity === null;

  const saveQuantity = async () => {
    if (parsedQuantity === null) {
      return;
    }

    await onSave({
      itemId: item.id,
      quantity: parsedQuantity,
      dueDate: inventoryItem?.dueDate ?? '',
      notes: inventoryItem?.notes ?? '',
      active: true,
    });
  };

  return (
    <div className={styles.editor}>
      <label className={styles.label}>
        <span className={styles.labelText}>
          Cantidad actual
        </span>
        <div className={styles.row}>
        <input
          className={styles.input}
          inputMode="decimal"
          aria-label={`Cantidad de ${item.name}`}
          aria-invalid={hasInvalidQuantity}
          disabled={isSaving}
          value={quantityValue}
          onChange={(event) => setQuantityValue(event.target.value)}
        />
        <span className={styles.unit}>{displayLabel(item.unit)}</span>
        </div>
      </label>

      <div className={styles.row}>
        <button
          className={styles.button}
          type="button"
          onClick={() => void saveQuantity()}
          disabled={isSaving || hasInvalidQuantity}
        >
          {isSaving ? 'Guardando…' : 'Guardar cantidad'}
        </button>
      </div>

      {hasInvalidQuantity ? (
        <p className={styles.error} role="alert">
          Usá un número mayor o igual a 0.
        </p>
      ) : null}
    </div>
  );
}

function parseQuantity(value: string) {
  if (!value.trim()) return null;
  const parsed = Number(value.trim().replace(',', '.'));

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
}

function formatEditableQuantity(quantity: number) {
  return Number.isFinite(quantity) ? String(quantity) : '0';
}
