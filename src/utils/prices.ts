import type { ItemPrice } from '@/types';
import { formatQuantity, unitLabel } from './quantity';

export function calculateUnitPrice(itemPrice: ItemPrice) {
  if (itemPrice.price === null || itemPrice.quantity <= 0) {
    return null;
  }

  const normalizedUnit = getNormalizedPriceUnit(itemPrice.unit);

  return (itemPrice.price / itemPrice.quantity) * normalizedUnit.factor;
}

export function formatMoney(amount: number | null, currency: string) {
  if (amount === null) {
    return '-';
  }

  const formatter = new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 2,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
  });

  return `${!currency || currency === 'ARS' ? '$' : currency} ${formatter.format(amount)}`;
}

export function formatPricePresentation(itemPrice: ItemPrice) {
  return `${formatMoney(itemPrice.price, itemPrice.currency)} por ${formatQuantity(itemPrice.quantity, itemPrice.unit || 'unit')}`;
}

export function formatUnitPrice(itemPrice: ItemPrice) {
  const unitPrice = calculateUnitPrice(itemPrice);
  const normalizedUnit = getNormalizedPriceUnit(itemPrice.unit);

  if (unitPrice === null) {
    return '-';
  }

  return `${formatMoney(unitPrice, itemPrice.currency)} / ${unitLabel(normalizedUnit.unit, 1)}`;
}

function getNormalizedPriceUnit(unit: string) {
  const normalizedUnit = unit.trim().toLowerCase();

  if (normalizedUnit === 'g') {
    return { unit: 'kg', factor: 1000 };
  }

  if (normalizedUnit === 'kg') {
    return { unit: 'kg', factor: 1 };
  }

  if (normalizedUnit === 'ml') {
    return { unit: 'l', factor: 1000 };
  }

  if (normalizedUnit === 'l') {
    return { unit: 'l', factor: 1 };
  }

  return { unit: normalizedUnit || 'unit', factor: 1 };
}
