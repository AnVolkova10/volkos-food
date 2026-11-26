import { create } from 'zustand';

// How the table shows what ran out (Ángela, 26/11): at the end of its own tray, by default, or all together in a tray
// of its own, «Se terminó», as before Sprint 13. Like the dice's checks, for this device; it changes in Ajustes.
const STORAGE_KEY = 'volkos-food:mat-out-tray';

function read(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'tray';
  } catch {
    return false;
  }
}

export const useMatSettings = create<{ outTray: boolean; setOutTray: (outTray: boolean) => void }>(set => ({
  outTray: read(),
  setOutTray: outTray => {
    try { localStorage.setItem(STORAGE_KEY, outTray ? 'tray' : 'places'); } catch { /* storage unavailable: it lasts while the app is open */ }
    set({ outTray });
  },
}));
