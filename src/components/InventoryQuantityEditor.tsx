import { useEffect, useState } from 'react';
import type { InventoryItem, Item, UpdateInventoryItemPayload } from '@/types';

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
  const unit = inventoryItem?.unit || item.unit;
  const storage = inventoryItem?.storage || item.storage;

  const saveQuantity = async () => {
    if (parsedQuantity === null) {
      return;
    }

    await onSave({
      itemId: item.id,
      quantity: parsedQuantity,
      unit,
      storage,
      dueDate: inventoryItem?.dueDate ?? '',
      notes: inventoryItem?.notes ?? '',
      active: true,
    });
  };

  return (
    <div className="grid gap-2">
      <label className="grid gap-1">
        <span className="text-xs font-semibold uppercase text-slate-500">
          Cantidad actual
        </span>
        <input
          className="min-h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          inputMode="decimal"
          value={quantityValue}
          onChange={(event) => setQuantityValue(event.target.value)}
        />
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button
          className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          type="button"
          onClick={() => void saveQuantity()}
          disabled={isSaving || hasInvalidQuantity}
        >
          {isSaving ? 'Guardando' : 'Guardar'}
        </button>
        <span className="text-sm text-slate-500">{unit || item.unit}</span>
      </div>

      {hasInvalidQuantity ? (
        <p className="m-0 text-sm text-red-700">
          Usá un número mayor o igual a 0.
        </p>
      ) : null}
    </div>
  );
}

function parseQuantity(value: string) {
  const parsed = Number(value.trim().replace(',', '.'));

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
}

function formatEditableQuantity(quantity: number) {
  return Number.isFinite(quantity) ? String(quantity) : '0';
}
