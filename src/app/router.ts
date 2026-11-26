import { useSyncExternalStore } from 'react';

// Tiny hash router: screens and panels live in the URL so the browser (and the
// phone's back gesture) can undo them.
export type Route = { path: string; params: Record<string, string> };

type HistoryState = { depth?: number; panel?: boolean } | null;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());
const currentState = () => (history.state as HistoryState) ?? {};

window.addEventListener('popstate', emit);
window.addEventListener('hashchange', emit);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

let cachedHash = '';
let cachedRoute: Route = { path: '/', params: {} };
// The screen before this one, known as the address changes, before anything on the new screen draws.
let previousPath = '';

function parse(hash: string): Route {
  if (hash === cachedHash) return cachedRoute;
  const [rawPath, query = ''] = hash.replace(/^#/, '').split('?');
  const path = rawPath.startsWith('/') ? rawPath : '/';
  if (path !== cachedRoute.path) previousPath = cachedRoute.path;
  cachedHash = hash;
  cachedRoute = { path, params: Object.fromEntries(new URLSearchParams(query)) };
  return cachedRoute;
}

// Where the person came from: the recipe book does not open again when coming back from one of its recipes.
export function previousScreen() {
  return previousPath;
}

function format(path: string, params: Record<string, string | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  const text = query.toString();
  return `#${path}${text ? `?${text}` : ''}`;
}

export function useRoute() {
  return parse(useSyncExternalStore(subscribe, () => window.location.hash));
}

export function getRoute() {
  return parse(window.location.hash);
}

export function navigate(path: string, params: Record<string, string | undefined> = {}, options: { replace?: boolean; panel?: boolean } = {}) {
  const target = format(path, params);
  if (target === window.location.hash || (target === '#/' && !window.location.hash)) return;
  const depth = currentState().depth ?? 0;
  if (options.replace) history.replaceState({ ...currentState() }, '', target);
  else history.pushState({ depth: depth + 1, panel: options.panel }, '', target);
  emit();
}

// Goes back when the app itself opened the current entry; otherwise replaces it.
export function goBack(fallbackPath: string, fallbackParams: Record<string, string | undefined> = {}) {
  if ((currentState().depth ?? 0) > 0) history.back();
  else navigate(fallbackPath, fallbackParams, { replace: true });
}

// `sub` is a second panel over the open one: a new food from a recipe.
const PANEL_KEYS = ['panel', 'id', 'nombre', 'sub'];

const withoutPanel = (params: Record<string, string>) =>
  Object.fromEntries(Object.entries(params).filter(([key]) => !PANEL_KEYS.includes(key)));

export function openPanel(panel: string, id?: string, extra: Record<string, string> = {}) {
  const { path, params } = getRoute();
  // Swapping one panel for another must not stack history entries.
  navigate(path, { ...withoutPanel(params), ...extra, panel, id }, params.panel ? { replace: true } : { panel: true });
}

export function closePanel() {
  if (currentState().panel) { history.back(); return; }
  const { path, params } = getRoute();
  navigate(path, withoutPanel(params), { replace: true });
}

// A panel over the open one gets its own history entry, so «back» closes only it and the one below stays as it was.
export function openSubPanel(sub: string) {
  const { path, params } = getRoute();
  if (params.sub === sub) return;
  navigate(path, { ...params, sub }, { panel: true });
}

export function closeSubPanel() {
  const { path, params } = getRoute();
  if (!params.sub) return;
  if (currentState().panel) { history.back(); return; }
  navigate(path, { ...params, sub: undefined }, { replace: true });
}
