const DAY = 86_400_000;

// Sheets returns dates as ISO instants at local midnight; forms use yyyy-mm-dd.
export function parseDay(value: string) {
  const text = value.trim();
  if (!text) return null;
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const date = plain ? new Date(Number(plain[1]), Number(plain[2]) - 1, Number(plain[3])) : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toDateInput(value: string) {
  const date = parseDay(value);
  if (!date) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function daysUntil(value: string, now = new Date()) {
  const date = parseDay(value);
  if (!date) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((day.getTime() - today.getTime()) / DAY);
}

export function formatDay(value: string) {
  const date = parseDay(value);
  if (!date) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric' }).format(date);
}

export function dueLabel(value: string) {
  const days = daysUntil(value);
  if (days === null) return '';
  if (days < 0) return `Venció el ${formatDay(value)}`;
  if (days === 0) return 'Vence hoy';
  if (days === 1) return 'Vence mañana';
  if (days <= 7) return `Vence en ${days} días`;
  return `Vence el ${formatDay(value)}`;
}

export function timeAgo(iso: string | null, now = Date.now()) {
  if (!iso) return '';
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'recién';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.round(hours / 24)} d`;
}
