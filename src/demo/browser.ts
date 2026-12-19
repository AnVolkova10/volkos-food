// The prueba in a visitor's browser. Loaded only on a device without the key, as a separate piece of the app: with the
// key, none of this is downloaded. It holds the backend's code and the copy of the kitchen.
import { PRUEBA_STORAGE_KEY } from '@/services/mode';
import copyText from './kitchen.json?raw';
import { startPrueba } from './prueba';
import type { KitchenCopy } from './prueba';

const sources = import.meta.glob('../../apps-script/*.gs', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const copy = JSON.parse(copyText) as KitchenCopy;

// When the copy was taken, to say so in the prueba's panel.
export const copiedAt = copy.copiedAt;

const storage = {
  read: () => { try { return localStorage.getItem(PRUEBA_STORAGE_KEY); } catch { return null; } },
  write: (text: string) => { try { localStorage.setItem(PRUEBA_STORAGE_KEY, text); } catch { /* storage full or unavailable: it lasts while the app is open */ } },
};

let prueba: ReturnType<typeof startPrueba> | null = null;

export function requestPrueba(action: string, method: 'GET' | 'POST', payload?: unknown) {
  prueba ??= startPrueba({ sources, copy, storage });
  return prueba.request(action, method, payload);
}
