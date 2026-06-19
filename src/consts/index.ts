import type { AvailabilityState, ItemKind } from '@/types';

// Estados que pueden aparecer en la pantalla "qué puedo cocinar".
export const COOKABLE_AVAILABILITY_STATES: AvailabilityState[] = [
  'available',
  'missing_optional_only',
];

// Estados que aparecen debajo, como recetas arreglables con una sola cosa.
export const ALMOST_COOKABLE_AVAILABILITY_STATES: AvailabilityState[] = [
  'missing_few',
  'missing_base_only',
];

export const AVAILABILITY_STATE_LABELS: Record<AvailabilityState, string> = {
  available: 'Lista para cocinar',
  missing_optional_only: 'Lista sin opcionales',
  missing_base_only: 'Falta básico',
  missing_few: 'Falta poco',
  blocked: 'Bloqueada',
  unavailable: 'No disponible',
};

export const ITEM_KIND_OPTIONS: { value: ItemKind; label: string }[] = [
  { value: 'ingredient', label: 'Ingrediente' },
  { value: 'tool', label: 'Herramienta' },
  { value: 'supply', label: 'Supply' },
  { value: 'prep', label: 'Preparación' },
];
