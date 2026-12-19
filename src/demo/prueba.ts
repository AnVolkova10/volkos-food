// The prueba: a visitor without the key uses the whole app on a copy of Ángela's kitchen, and nothing reaches her sheet
// (Ángela, 19/12). What they change stays in their browser until they start again.
import { runBackend } from './backendCore.ts';
import type { Rows } from './fakeGoogle.ts';

// The copy, as `npm run demo:copy` writes it from a backup of the sheet.
export type KitchenCopy = { copiedAt: string; tabs: Record<string, Rows> };
export type PruebaStorage = { read(): string | null; write(text: string): void };

const DAY = 86_400_000;

// The visitor's kitchen if it still has the copy's tabs and columns; otherwise the copy itself, with its due dates
// moved by the copy's age, so the kitchen does not go off as the copy gets older.
export function startPrueba({ sources, copy, storage, today = new Date() }: {
  sources: Record<string, string>; copy: KitchenCopy; storage: PruebaStorage; today?: Date;
}) {
  const backend = runBackend(sources, savedTabs(storage, copy) ?? freshTabs(copy, today));
  const save = () => storage.write(JSON.stringify({ copiedAt: copy.copiedAt, tabs: backend.spreadsheet.tabs() }));
  return {
    request(action: string, method: 'GET' | 'POST', payload?: unknown) {
      if (method === 'GET') return backend.get(action);
      const answer = backend.post(action, payload ?? {});
      save();
      return answer;
    },
  };
}

function savedTabs(storage: PruebaStorage, copy: KitchenCopy) {
  try {
    const saved = JSON.parse(storage.read() ?? 'null') as { tabs?: Record<string, Rows> } | null;
    const tabs = saved?.tabs;
    if (!tabs) return null;
    const sameColumns = Object.entries(copy.tabs).every(([name, rows]) => JSON.stringify(tabs[name]?.[0]) === JSON.stringify(rows[0]));
    return sameColumns ? tabs : null;
  } catch {
    return null;
  }
}

export function freshTabs(copy: KitchenCopy, today: Date): Record<string, Rows> {
  const tabs = JSON.parse(JSON.stringify(copy.tabs)) as Record<string, Rows>;
  const age = Math.max(0, Math.floor((startOfDay(today) - startOfDay(new Date(copy.copiedAt))) / DAY));
  const inventory = tabs.Inventory;
  const due = inventory?.[0]?.indexOf('dueDate') ?? -1;
  if (age > 0 && due !== -1) {
    for (const row of inventory.slice(1)) row[due] = moved(row[due], age);
  }
  return tabs;
}

const startOfDay = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

// A date as the sheet keeps it, «2027-06-07», some days later; anything else stays as it is.
function moved(cell: unknown, days: number) {
  const match = typeof cell === 'string' ? /^(\d{4})-(\d{2})-(\d{2})/.exec(cell) : null;
  if (!match) return cell;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) + days * DAY);
  return date.toISOString().slice(0, 10);
}
