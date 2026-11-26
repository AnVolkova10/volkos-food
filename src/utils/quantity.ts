// Units that come in whole pieces. Only foods saved before Sprint 4, with no track, are drawn by this list; the rest
// follow how they are tracked (src/domain/measures.ts).
const COUNTABLE_UNITS = new Set([
  'unit', 'unidad', 'unidades', 'u', 'units', 'bag', 'slice', 'flask',
  'medium glass flask', 'plastic flask', 'big glass flask', 'spice jar', 'long flask', 'small flask', 'big tupper', 'small tupper',
  'package', 'small box', 'carton', 'box', 'head', 'can', 'wrapper', 'roll', 'bunch', 'bottle',
]);

const UNIT_LABELS: Record<string, [singular: string, plural: string]> = {
  unit: ['unidad', 'unidades'],
  bag: ['bolsa', 'bolsas'],
  slice: ['rodaja', 'rodajas'],
  flask: ['frasco', 'frascos'],
  'medium glass flask': ['frasco mediano', 'frascos medianos'],
  'plastic flask': ['pote de plástico', 'potes de plástico'],
  'big glass flask': ['frasco grande', 'frascos grandes'],
  'spice jar': ['especiero', 'especieros'],
  'long flask': ['frasco largo', 'frascos largos'],
  'small flask': ['frasco chico', 'frascos chicos'],
  'big tupper': ['tupper grande', 'tuppers grandes'],
  'small tupper': ['tupper chico', 'tuppers chicos'],
  package: ['paquete', 'paquetes'],
  'small box': ['cajita', 'cajitas'],
  carton: ['cartón', 'cartones'],
  box: ['caja', 'cajas'],
  head: ['cabeza', 'cabezas'],
  can: ['lata', 'latas'],
  wrapper: ['tapa', 'tapas'],
  roll: ['rollo', 'rollos'],
  bunch: ['atado', 'atados'],
  bottle: ['botella', 'botellas'],
  portion: ['porción', 'porciones'],
  clove: ['diente', 'dientes'],
  container: ['envase', 'envases'],
};

const numberFormat = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

export function isCountable(unit: string) {
  return COUNTABLE_UNITS.has(unit.trim().toLowerCase());
}

// Sheets and repeated subtraction leave binary noise (2.4000000000000004).
export function roundQuantity(value: number) {
  return Math.round(value * 1000) / 1000;
}

export function formatNumber(value: number) {
  return numberFormat.format(roundQuantity(value));
}

export function unitLabel(unit: string, quantity = 2) {
  const labels = UNIT_LABELS[unit.trim().toLowerCase()];
  return labels ? labels[quantity === 1 ? 0 : 1] : unit;
}

export function formatQuantity(quantity: number, unit: string) {
  const key = unit.trim().toLowerCase();
  if (key === 'g' && quantity >= 1000) return `${formatNumber(quantity / 1000)} kg`;
  if (key === 'ml' && quantity >= 1000) return `${formatNumber(quantity / 1000)} l`;
  return `${formatNumber(quantity)} ${unitLabel(unit, quantity)}`.trim();
}

// Short text for the chip next to an object; empty when the drawing says it all.
export function quantityBadge(quantity: number, unit: string) {
  if (!Number.isFinite(quantity) || quantity <= 0) return '';
  if (!isCountable(unit)) return formatQuantity(quantity, unit);
  return quantity > 1 ? formatNumber(quantity) : '';
}

export type Stack = { copies: number; fill: number };

// Whole pieces: up to three copies, and how full the last one is.
export function pieces(quantity: number): Stack {
  if (!Number.isFinite(quantity) || quantity <= 0) return { copies: 0, fill: 0 };
  const rounded = roundQuantity(quantity);
  const fraction = roundQuantity(rounded % 1);
  return { copies: Math.min(3, Math.ceil(rounded)), fill: fraction === 0 ? 1 : fraction };
}

// How an amount is drawn: in pieces when the unit comes in pieces, else one full copy.
export function stackOf(quantity: number, unit: string): Stack {
  if (!Number.isFinite(quantity) || quantity <= 0) return { copies: 0, fill: 0 };
  if (!isCountable(unit)) return { copies: 1, fill: 1 };
  return pieces(quantity);
}

export function quantityStep(unit: string) {
  const key = unit.trim().toLowerCase();
  if (key === 'g' || key === 'ml') return 50;
  if (key === 'kg' || key === 'l') return 0.25;
  return 1;
}

// One press of − or +: it lands on the multiples of the step, so 0,6 + 1 gives 1, and then 2.
export function nudge(current: number, step: number, direction: 1 | -1) {
  const next = direction === 1 ? Math.floor(current / step + 1e-9) * step + step : Math.ceil(current / step - 1e-9) * step - step;
  return Math.max(0, roundQuantity(next));
}

export function parseQuantity(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed.replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0 ? roundQuantity(parsed) : null;
}

export function editableQuantity(quantity: number) {
  return Number.isFinite(quantity) ? String(roundQuantity(quantity)).replace('.', ',') : '0';
}
