import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { openPanel } from '@/app/router';
import { FoodVisual } from '@/components/FoodVisual';
import { Icon } from '@/components/Icon';
import { Loader } from '@/components/Loader';
import ui from '@/components/ui.module.css';
import { useMatSettings } from '@/store/useMatSettings';
import { useStore } from '@/store/useStore';
import { displayLabel, STORAGE_ORDER } from '@/utils/foodPresentation';
import { badgeFor, formatStock, isByState, stackFor } from '@/domain/measures';
import { DESKTOP_MAT, layoutMat, PHONE_MAT } from '@/utils/matLayout';
import { buildEntries, buildTable, OUT_GROUP } from '@/utils/tableModel';
import type { Grouping, TableEntry } from '@/utils/tableModel';
import { foodSearchText, nameHas, searchNeedle } from '@/utils/text';
import { ItemCard } from './ItemCard';
import styles from './MatScreen.module.css';

const GROUPING_KEY = 'volkos-food:grouping';
const BASE_TILT = 21;
const TILT_ROOM = 1.1;
const PERSPECTIVE = 1900;

const storage = { order: STORAGE_ORDER, label: displayLabel };
// What the die covers at the bottom of a phone's table (src/components/RandomButton.module.css), with some air: the
// stage's own room at its end on a phone (MatScreen.module.css, .scrolls), which has to say the same.
const DIE_ROOM = 72;
// A food's slot: where it sits, which does not move when the food is chosen and rises.
const slotOf = (mat: HTMLElement | null, id: string) => mat?.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`)?.parentElement ?? null;
const motion = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');

// Where to hold the leaning table so it still sits centred and inside its room:
// pushed back until the near edge keeps its real width, and lifted by half of
// what the far edge loses to perspective.
function tiltFrame(halfHeight: number) {
  const angle = (BASE_TILT * Math.PI) / 180;
  const depth = Math.sin(angle) * halfHeight;
  const farScale = PERSPECTIVE / (PERSPECTIVE + 2 * depth);
  return { '--depth': `${Math.round(depth)}px`, '--lift': `${Math.round((Math.cos(angle) * halfHeight * (1 - farScale)) / 2)}px` };
}

function readGrouping(): Grouping {
  try { return localStorage.getItem(GROUPING_KEY) === 'storage' ? 'storage' : 'family'; } catch { return 'family'; }
}

export function MatScreen() {
  const items = useStore(state => state.items);
  const inventory = useStore(state => state.inventory);
  const itemsStatus = useStore(state => state.status.items);
  const inventoryStatus = useStore(state => state.status.inventory);
  const loadAll = useStore(state => state.loadAll);

  const [grouping, setGrouping] = useState<Grouping>(readGrouping);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [resizing, setResizing] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const mat = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    let timer: number | undefined;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) });
      setResizing(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setResizing(false), 160);
    });
    observer.observe(element);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, []);

  const phone = size.width > 0 && size.width < 700;
  const options = phone ? PHONE_MAT : DESKTOP_MAT;
  const frame = phone ? 8 : 16;

  const entries = useMemo(() => buildEntries(items, inventory), [items, inventory]);
  const outTray = useMatSettings(state => state.outTray);
  const groups = useMemo(() => buildTable(entries, grouping, storage, { outTray }), [entries, grouping, outTray]);
  // Leaning the table back makes it look shorter, so it may be a little taller than the room it gets.
  const layout = useMemo(
    () => layoutMat(
      groups.map(group => ({ id: group.id, count: group.entries.length, gaps: outTray ? 0 : group.entries.filter(entry => entry.out).length })),
      size.width - frame * 2, size.height * (phone ? 1 : TILT_ROOM) - frame * 2, options,
    ),
    [groups, outTray, size.width, size.height, frame, phone, options],
  );

  const placed = useMemo(() => {
    const result: { entry: TableEntry; x: number; y: number; size: number; order: number }[] = [];
    let order = 0;
    layout.trays.forEach((tray, trayIndex) => {
      groups[trayIndex]?.entries.forEach((entry, index) => {
        const slot = tray.slots[index];
        if (slot) result.push({ entry, x: slot.x, y: slot.y, size: slot.size, order: order++ });
      });
    });
    // Stable DOM order keeps each object's element (and its motion) across regroupings.
    return result.sort((a, b) => a.entry.item.id.localeCompare(b.entry.item.id));
  }, [layout, groups]);

  // By name or by id (Ángela, 25/11).
  const needle = searchNeedle(query);
  const matches = useMemo(
    () => (needle ? new Set(entries.filter(entry => foodSearchText(entry.item).includes(needle)).map(entry => entry.item.id)) : null),
    [entries, needle],
  );
  const selected = entries.find(entry => entry.item.id === selectedId) ?? null;
  const flat = phone || !layout.fits;

  // The table leans a little towards the pointer, like tilting a tray. On each frame only the table's own transform
  // changes: the foods stand at the table's resting tilt and lean the few degrees of the pointer with it, which cannot
  // be seen. Before, the tilt went through custom properties the whole table inherits, so the browser restyled each of
  // its elements on every frame, and turning every food to keep facing the viewer cost half the frames (measured on
  // 25/11, Ángela: few frames a second). Where the tilt is lives on across cards, so closing one never makes the
  // table snap back.
  const hasMat = itemsStatus.loaded && inventoryStatus.loaded && entries.length > 0;
  const tilt = useRef({ target: { x: 0, y: 0 }, current: { x: 0, y: 0 } });
  useEffect(() => {
    const stageElement = stage.current;
    const matElement = mat.current;
    if (!stageElement || !matElement) return;
    const lean = (rx: number, ry: number) => {
      matElement.style.transform = rx === BASE_TILT && ry === 0 ? '' : `translateY(calc(var(--lift) * -1)) translateZ(calc(var(--depth) * -1)) rotateX(${rx}deg) rotateY(${ry}deg)`;
    };
    // A flat table does not lean, and stands up again straight.
    if (flat) { tilt.current = { target: { x: 0, y: 0 }, current: { x: 0, y: 0 } }; lean(BASE_TILT, 0); return; }
    // While a card is open the table stays as it was.
    if (selectedId) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frameId = 0;
    const { target, current } = tilt.current;
    const tick = () => {
      current.x += (target.x - current.x) * 0.08;
      current.y += (target.y - current.y) * 0.08;
      lean(BASE_TILT - current.y * 4, current.x * 4);
      frameId = Math.abs(target.x - current.x) + Math.abs(target.y - current.y) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const move = (event: PointerEvent) => {
      const bounds = stageElement.getBoundingClientRect();
      target.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
      target.y = ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
      if (!frameId) frameId = requestAnimationFrame(tick);
    };
    const leave = () => { target.x = 0; target.y = 0; if (!frameId) frameId = requestAnimationFrame(tick); };
    stageElement.addEventListener('pointermove', move);
    stageElement.addEventListener('pointerleave', leave);
    return () => {
      stageElement.removeEventListener('pointermove', move);
      stageElement.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(frameId);
    };
  }, [flat, hasMat, selectedId]);

  // A tap anywhere outside the card closes it (Ángela, 25/11): on the toolbar, the header or the margins, not only on
  // the cloth. A food opens its own card, and a panel or a notice on top leaves the card as it is. A click, not a
  // press, so starting to scroll never closes it.
  useEffect(() => {
    if (!selectedId) return;
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('dialog, [role="dialog"], [data-item], [aria-live]')) return;
      setSelectedId(null);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [selectedId]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable], dialog');
      if (event.key === '/' && !typing) { event.preventDefault(); searchInput.current?.focus(); }
      if (event.key === 'Escape' && !event.defaultPrevented && !(event.target instanceof HTMLElement && event.target.closest('dialog'))) {
        setSelectedId(null);
        if (document.activeElement === searchInput.current) { setQuery(''); searchInput.current?.blur(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const changeGrouping = (next: Grouping) => {
    setGrouping(next);
    setSelectedId(null);
    // A phone's table scrolls: the new grouping starts from its first tray, not halfway down (Ángela, 26/11).
    stage.current?.scrollTo({ top: 0 });
    try { localStorage.setItem(GROUPING_KEY, next); } catch { /* storage unavailable */ }
  };
  // The same function on every render, so choosing a food redraws only the two foods that change, not all of them.
  const selectedNow = useRef(selectedId);
  useEffect(() => { selectedNow.current = selectedId; }, [selectedId]);
  const select = useCallback((id: string, element: HTMLElement) => {
    if (selectedNow.current === id) { setSelectedId(null); return; }
    setAnchor(element.getBoundingClientRect());
    setSelectedId(id);
  }, []);

  const loaded = itemsStatus.loaded && inventoryStatus.loaded;
  const loadError = itemsStatus.error ?? inventoryStatus.error;
  const loading = itemsStatus.loading || inventoryStatus.loading;
  // Enter opens the first found by its name before one found only by its id.
  const firstMatch = matches
    ? placed.filter(({ entry }) => matches.has(entry.item.id))
      .sort((a, b) => Number(!nameHas(a.entry.item, needle)) - Number(!nameHas(b.entry.item, needle)) || a.order - b.order)[0]
    : null;

  // On a phone the table is longer than the screen, and the food's card covers its lower half (Ángela, 26/11). What
  // the search finds first is brought into sight, and a food tapped under the card goes up above it; at the end of
  // the table the stage first makes the room for it (--card-room, MatScreen.module.css).
  const firstMatchId = firstMatch?.entry.item.id ?? null;
  useEffect(() => {
    const stageElement = stage.current;
    const slot = firstMatchId ? slotOf(mat.current, firstMatchId) : null;
    if (!phone || !stageElement || !slot) return;
    const box = slot.getBoundingClientRect();
    const view = stageElement.getBoundingClientRect();
    if (box.top >= view.top && box.bottom <= view.bottom - DIE_ROOM) return;
    stageElement.scrollBy({ top: box.top - view.top - view.height / 4, behavior: motion() });
  }, [firstMatchId, phone]);
  useEffect(() => {
    const stageElement = stage.current;
    if (!stageElement) return;
    if (!selectedId) {
      const room = parseFloat(stageElement.style.getPropertyValue('--card-room'));
      if (!room) return;
      // Closing gives the room back. The table first glides down to where it can stay: taking the room at once made
      // it jump 166 px at its last row.
      const limit = stageElement.scrollHeight - stageElement.clientHeight - Math.max(0, room - DIE_ROOM);
      if (stageElement.scrollTop <= limit) { stageElement.style.removeProperty('--card-room'); return; }
      stageElement.scrollTo({ top: limit, behavior: motion() });
      const timer = window.setTimeout(() => stageElement.style.removeProperty('--card-room'), motion() === 'smooth' ? 450 : 0);
      return () => window.clearTimeout(timer);
    }
    if (!phone) return;
    const frameId = requestAnimationFrame(() => {
      const card = document.querySelector<HTMLElement>('[data-card]');
      const slot = slotOf(mat.current, selectedId);
      // offsetTop, not the box: the card may still be sliding up.
      const covered = card && slot ? slot.getBoundingClientRect().bottom + 12 - card.offsetTop : 0;
      if (!card || covered <= 0) return;
      stageElement.style.setProperty('--card-room', `${card.offsetHeight + 24}px`);
      stageElement.scrollBy({ top: covered, behavior: motion() });
    });
    return () => cancelAnimationFrame(frameId);
  }, [selectedId, phone]);

  return (
    <div className={styles.screen}>
      <div className={styles.toolbar}>
        <form
          className={styles.search}
          role="search"
          onSubmit={event => {
            event.preventDefault();
            if (!firstMatch) return;
            const element = mat.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(firstMatch.entry.item.id)}"]`);
            if (element) { setAnchor(element.getBoundingClientRect()); setSelectedId(firstMatch.entry.item.id); }
          }}
        >
          <Icon name="search" size={18} />
          <input ref={searchInput} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar en mi cocina" aria-label="Buscar en mi cocina" autoComplete="off" enterKeyHint="search" />
          {query ? <button type="button" onClick={() => { setQuery(''); searchInput.current?.focus(); }} aria-label="Borrar búsqueda"><Icon name="close" size={16} /></button> : <kbd>/</kbd>}
        </form>
        <div className={ui.segmented} role="radiogroup" aria-label="Agrupar la mesa">
          <button type="button" role="radio" className={ui.segment} aria-checked={grouping === 'family'} onClick={() => changeGrouping('family')}>Tipo</button>
          <button type="button" role="radio" className={ui.segment} aria-checked={grouping === 'storage'} onClick={() => changeGrouping('storage')}>Lugar</button>
        </div>
      </div>

      {loadError && loaded ? (
        <div className={`${ui.warning} ${styles.banner}`} role="status">
          No pudimos actualizar: estás viendo lo último que se guardó.
          <button type="button" className={`${ui.quiet} ${ui.small}`} onClick={() => void loadAll(true)} disabled={loading}>Reintentar</button>
        </div>
      ) : null}
      {matches && matches.size === 0 ? (
        <div className={`${ui.notice} ${styles.banner}`} role="status">
          No hay «{query.trim()}» en tu cocina.
          <button type="button" className={`${ui.button} ${ui.small}`} onClick={() => openPanel('alimento', undefined, { nombre: query.trim() })}><Icon name="plus" size={16} /> Agregar «{query.trim()}»</button>
        </div>
      ) : null}

      <div
        ref={stage}
        className={`${styles.stage} ${flat ? styles.flat : ''} ${layout.fits ? '' : styles.scrolls}`}
        style={{ perspective: flat ? undefined : PERSPECTIVE }}
        data-tilted={(hasMat && !flat) || undefined}
      >
        {!loaded ? (
          loadError && !loading ? (
            <div className={styles.placeholder} role="status">
              <p>No pudimos traer tu cocina.</p>
              <p className={ui.hint}>{loadError.message}</p>
              <button type="button" className={ui.button} onClick={() => void loadAll(true)}><Icon name="refresh" size={18} /> Reintentar</button>
            </div>
          ) : <Loader label="Poniendo la mesa…" />
        ) : entries.length === 0 ? (
          <div className={styles.placeholder}>
            <FoodVisual category="vegetable" className={styles.placeholderArt} />
            <p>La mesa está vacía.</p>
            <button type="button" className={ui.button} onClick={() => openPanel('alimento')}><Icon name="plus" size={18} /> Agregar el primer alimento</button>
          </div>
        ) : (
          <div
            ref={mat}
            className={styles.mat}
            data-resizing={resizing || undefined}
            style={{
              width: layout.width + frame * 2, height: layout.height + frame * 2,
              '--frame': `${frame}px`, '--label': `${options.label}px`,
              ...tiltFrame(layout.height / 2 + frame),
            } as CSSProperties}
          >
            {layout.trays.map((tray, index) => (
              <div
                key={tray.id}
                className={`${styles.tray} ${tray.id === OUT_GROUP ? styles.trayOut : ''}`}
                style={{ transform: `translate3d(${tray.x}px, ${tray.y}px, 0)`, width: tray.width, height: tray.height }}
              >
                <span className={styles.trayLabel}>{groups[index]?.label}</span>
              </div>
            ))}
            {placed.map(({ entry, x, y, size: side, order }) => (
              <MatObject
                key={entry.item.id}
                entry={entry}
                x={x} y={y} order={order} cell={side} gap={entry.out && !outTray}
                selected={selectedId === entry.item.id}
                dimmed={Boolean(matches && !matches.has(entry.item.id))}
                found={Boolean(matches?.has(entry.item.id))}
                onSelect={select}
              />
            ))}
          </div>
        )}
      </div>

      {selected ? <ItemCard key={selected.item.id} entry={selected} anchor={anchor} onClose={() => setSelectedId(null)} /> : null}
    </div>
  );
}

type MatObjectProps = {
  entry: TableEntry; x: number; y: number; order: number; cell: number;
  // What ran out, at the end of its own tray: smaller, and grey like all that ran out (Ángela, 26/11).
  gap: boolean;
  selected: boolean; dimmed: boolean; found: boolean;
  onSelect: (id: string, element: HTMLElement) => void;
};

const MatObject = memo(function MatObject({ entry, x, y, order, cell, gap, selected, dimmed, found, onSelect }: MatObjectProps) {
  const { item, row, out, low, dueInDays } = entry;
  const stack = stackFor(item, row);
  const badge = badgeFor(item, row);
  const copies = Math.max(1, stack.copies);
  const dueSoon = dueInDays !== null && dueInDays <= 7;
  const byState = isByState(item);
  const description = out ? (byState ? 'no hay' : 'se terminó') : formatStock(item, row);
  return (
    <div
      className={`${styles.slot} ${selected ? styles.selected : ''} ${dimmed ? styles.dimmed : ''} ${found ? styles.found : ''} ${out ? styles.out : ''} ${gap ? styles.gap : ''}`}
      style={{ transform: `translate3d(${x}px, ${y}px, 0)`, width: cell, height: cell, '--i': Math.min(order, 70) } as CSSProperties}
    >
      <button
        type="button"
        className={styles.object}
        data-item={item.id}
        aria-pressed={selected}
        aria-label={`${item.name}, ${description}${low && !byState ? ', queda poco' : ''}${dueSoon ? ', vence pronto' : ''}`}
        onClick={event => onSelect(item.id, event.currentTarget)}
      >
        <span className={styles.pile} data-copies={copies}>
          {Array.from({ length: copies }, (_, index) => (
            <FoodVisual
              key={index}
              className={styles.copy}
              id={item.id} category={item.cat} kind={item.kind}
              ghost={out}
              fill={index === copies - 1 ? stack.fill : 1}
            />
          ))}
        </span>
        {badge ? <span className={styles.badge}>{badge}</span> : null}
        {low ? <span className={styles.flagLow} aria-hidden="true" /> : null}
        {dueSoon ? <span className={`${styles.flagDue} ${dueInDays !== null && dueInDays <= 2 ? styles.flagUrgent : ''}`} aria-hidden="true"><Icon name="clock" size={12} /></span> : null}
        <span className={styles.tip} aria-hidden="true">{item.name}<small>{description}</small></span>
      </button>
    </div>
  );
});
