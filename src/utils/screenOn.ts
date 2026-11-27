import { useEffect } from 'react';
import { onComputer } from './device.ts';

// With a recipe open, a phone keeps its screen on, so the recipe can be followed while cooking (Ángela, 26/11).
// A computer left with a recipe open still goes dark as always.

type Lock = { readonly released: boolean; release(): Promise<void> };

/** What `keepScreenOn` needs from the browser. */
export type Screen = {
  wakeLock?: { request(type: 'screen'): Promise<Lock> };
  visible(): boolean;
  /** Calls back on each change of visibility, until the function it returns is called. */
  watch(callback: () => void): () => void;
};

/**
 * Asks the browser to keep the screen on until the returned function is called. The browser lets go whenever the
 * page is hidden, so it asks again each time the page comes back. A refusal, as with battery saver, leaves the
 * screen to go dark as always, without a word.
 */
export function keepScreenOn(screen: Screen): () => void {
  const { wakeLock } = screen;
  if (!wakeLock) return () => {};
  let lock: Lock | undefined;
  let asking = false;
  let askAgain = false;
  let done = false;
  const ask = async () => {
    if (done || !screen.visible() || (lock && !lock.released)) return;
    // The page went and came back while the browser was answering: ask once more after that answer.
    if (asking) { askAgain = true; return; }
    asking = true;
    askAgain = false;
    try {
      const granted = await wakeLock.request('screen');
      // The recipe closed before the answer came: give it straight back.
      if (done) await granted.release();
      else lock = granted;
    } catch {
      // Refused: the screen goes dark as always.
    } finally {
      asking = false;
    }
    if (askAgain) await ask();
  };
  const stopWatching = screen.watch(() => void ask());
  void ask();
  return () => {
    done = true;
    stopWatching();
    if (lock && !lock.released) lock.release().catch(() => {});
    lock = undefined;
  };
}

/** Keeps the screen on while `open`, on a phone or a tablet. */
export function useScreenOn(open: boolean) {
  useEffect(() => {
    if (!open || onComputer()) return;
    return keepScreenOn({
      wakeLock: navigator.wakeLock,
      visible: () => document.visibilityState === 'visible',
      watch: callback => {
        document.addEventListener('visibilitychange', callback);
        return () => document.removeEventListener('visibilitychange', callback);
      },
    });
  }, [open]);
}
