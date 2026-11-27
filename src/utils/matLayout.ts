// Lays the table out as an organizer: one tray per group, trays packed into
// justified shelves, every object in a square cell. Pure and deterministic, so
// the same inventory always lands in the same place.

// `gaps`: how many of the group's last objects ran out. They go after the rest, in rows of smaller cells, `gapScale`
// of a cell (Ángela, 26/11): spread among the trays at full size they took more room than in one tray of their own,
// and the table stopped leaning on 1536 × 864 screens.
export type MatGroup = { id: string; count: number; gaps?: number };

export type MatOptions = {
  minCell: number;
  maxCell: number;
  // Cell used when the table cannot fit and has to scroll anyway.
  comfortCell: number;
  gap: number;
  pad: number;
  // The strip of a tray's title.
  label: number;
  // Room left between the title and the first row, as a share of the cell. On a tilted table a food stands up and
  // rises above its cell, more the bigger it is, and covered the title (Ángela, 25/11). A flat table needs none.
  rise: number;
  minTray: number;
  // The side of what ran out, as a share of a cell.
  gapScale: number;
};

// `minTray` only widens the trays of a food or two, as Baño and Patio. At 118 px, with the twelve places of 26/11, the
// table by «Lugar» stopped leaning on 1536 × 740 windows; at 90 it leans again, with cells as big as «Tipo»'s.
export const DESKTOP_MAT: MatOptions = { minCell: 58, maxCell: 132, comfortCell: 88, gap: 10, pad: 8, label: 26, rise: 0.2, minTray: 90, gapScale: 0.75 };
export const PHONE_MAT: MatOptions = { minCell: 50, maxCell: 92, comfortCell: 64, gap: 8, pad: 6, label: 22, rise: 0, minTray: 92, gapScale: 0.75 };

// From a tray's top to its first row: the title, and the room a standing food rises into.
export const titleRoom = (cell: number, o: MatOptions) => o.label + Math.round(cell * o.rise);

// `size`: the side of the slot, smaller than the cell for what ran out.
export type MatSlot = { x: number; y: number; size: number };

export type MatTray = {
  id: string; x: number; y: number; width: number; height: number;
  columns: number; rows: number; slots: MatSlot[];
};

export type MatLayout = { cell: number; trays: MatTray[]; width: number; height: number; fits: boolean };

type Sized = {
  id: string; count: number; columns: number; rows: number; width: number; height: number;
  // What ran out: first in the empty cells of the last row, then in its own smaller rows under the rest.
  gaps: number; inRow: number; gapColumns: number; gapRows: number;
};

const MAX_BASE_ROWS = 4;
const MAX_STRETCH = 1.45;

export function layoutMat(groups: MatGroup[], width: number, height: number, options: MatOptions): MatLayout {
  const filled = groups.filter(group => group.count > 0);
  if (!filled.length || width <= 0 || height <= 0) return { cell: options.minCell, trays: [], width: Math.max(0, width), height: 0, fits: true };

  // The room for standing foods never makes the table stop fitting: a table that fits only without it keeps leaning
  // without it, as before 25/11. A table that scrolls lies flat, so it needs none either.
  const plain = { ...options, rise: 0 };
  const fitted = fit(filled, width, height, options) ?? (options.rise ? fit(filled, width, height, plain) : null);
  if (fitted) return { ...place(filled, width, fitted.cell, fitted.rows, fitted.options), fits: true };

  // Nothing fits even at the smallest size: scroll with a comfortable one.
  const cell = Math.max(plain.minCell, Math.min(plain.comfortCell, plain.maxCell));
  let shortest = { rows: 1, height: Infinity };
  for (let rows = 1; rows <= MAX_BASE_ROWS; rows++) {
    const total = measure(filled, width, cell, rows, plain);
    if (total < shortest.height) shortest = { rows, height: total };
  }
  return { ...place(filled, width, cell, shortest.rows, plain), fits: false };
}

// The biggest cell that fits the room, with the number of base rows that gives it.
function fit(groups: MatGroup[], width: number, height: number, options: MatOptions) {
  let best: { cell: number; rows: number; height: number; options: MatOptions } | null = null;
  for (let rows = 1; rows <= MAX_BASE_ROWS; rows++) {
    for (let cell = options.maxCell; cell >= options.minCell; cell--) {
      const total = measure(groups, width, cell, rows, options);
      if (total > height) continue;
      if (!best || cell > best.cell || (cell === best.cell && total > best.height)) best = { cell, rows, height: total, options };
      break;
    }
  }
  return best;
}

function size(groups: MatGroup[], width: number, cell: number, baseRows: number, o: MatOptions): Sized[] {
  const maxColumns = Math.max(1, Math.floor((width - 2 * o.pad) / cell));
  const small = cell * o.gapScale;
  return groups.map(group => {
    const gaps = Math.min(group.count, group.gaps ?? 0);
    const kept = group.count - gaps;
    // A smaller object counts for the room it takes when the tray's columns are chosen.
    const weight = kept + gaps * o.gapScale * o.gapScale;
    const wantedRows = Math.max(Math.min(baseRows, Math.ceil(weight)), Math.ceil(weight / maxColumns));
    const columns = Math.max(1, Math.min(maxColumns, Math.ceil(weight / wantedRows)));
    const rows = Math.ceil(kept / columns);
    const trayWidth = Math.min(width, Math.max(o.minTray, columns * cell + 2 * o.pad));
    // The last row's empty cells take what ran out first: room the tray has anyway.
    const inRow = Math.min(gaps, rows * columns - kept);
    const gapColumns = Math.max(1, Math.floor((trayWidth - 2 * o.pad) / small));
    const gapRows = Math.ceil((gaps - inRow) / gapColumns);
    return {
      id: group.id, count: group.count, columns, rows, gaps, inRow, gapColumns, gapRows,
      width: trayWidth,
      height: titleRoom(cell, o) + rows * cell + gapRows * small + o.pad,
    };
  });
}

function shelve(trays: Sized[], capacity: number, gap: number) {
  const shelves: Sized[][] = [];
  let used = 0;
  for (const tray of trays) {
    const current = shelves[shelves.length - 1];
    if (current && used + gap + tray.width <= capacity) { current.push(tray); used += gap + tray.width; }
    else { shelves.push([tray]); used = tray.width; }
  }
  return shelves;
}

// Same number of shelves as a greedy fill, but with the narrowest possible
// widest shelf, so no shelf ends up holding a single stretched tray.
function balance(trays: Sized[], width: number, gap: number) {
  const target = shelve(trays, width, gap).length;
  let low = Math.max(...trays.map(tray => tray.width));
  let high = width;
  while (high - low > 1) {
    const middle = (low + high) / 2;
    if (shelve(trays, middle, gap).length <= target) high = middle; else low = middle;
  }
  const balanced = shelve(trays, high, gap);
  return balanced.length <= target ? balanced : shelve(trays, width, gap);
}

function measure(groups: MatGroup[], width: number, cell: number, baseRows: number, o: MatOptions) {
  const shelves = balance(size(groups, width, cell, baseRows, o), width, o.gap);
  return shelves.reduce((total, shelf) => total + Math.max(...shelf.map(tray => tray.height)), 0) + o.gap * (shelves.length - 1);
}

function place(groups: MatGroup[], width: number, cell: number, baseRows: number, o: MatOptions) {
  const shelves = balance(size(groups, width, cell, baseRows, o), width, o.gap);
  const trays: MatTray[] = [];
  let y = 0;
  for (const shelf of shelves) {
    const natural = shelf.reduce((total, tray) => total + tray.width, 0);
    const free = width - natural - o.gap * (shelf.length - 1);
    const stretch = Math.min(MAX_STRETCH, 1 + free / natural);
    const shelfWidth = natural * stretch + o.gap * (shelf.length - 1);
    const shelfHeight = Math.max(...shelf.map(tray => tray.height));
    let x = (width - shelfWidth) / 2;
    for (const tray of shelf) {
      const trayWidth = tray.width * stretch;
      const step = (trayWidth - 2 * o.pad) / tray.columns;
      const top = y + titleRoom(cell, o) + (shelfHeight - tray.height) / 2;
      const slots: MatSlot[] = [];
      const kept = tray.count - tray.gaps;
      for (let index = 0; index < kept; index++) {
        const column = index % tray.columns;
        const row = Math.floor(index / tray.columns);
        slots.push({ x: x + o.pad + column * step + (step - cell) / 2, y: top + row * cell, size: cell });
      }
      // What ran out, after the rest: in the last row's empty cells, standing on its line, and then in its smaller
      // rows across the whole tray.
      const small = cell * o.gapScale;
      for (let index = kept; index < kept + tray.inRow; index++) {
        const column = index % tray.columns;
        const row = Math.floor(index / tray.columns);
        slots.push({ x: x + o.pad + column * step + (step - small) / 2, y: top + row * cell + cell - small, size: small });
      }
      const gapStep = (trayWidth - 2 * o.pad) / tray.gapColumns;
      for (let index = 0; index < tray.gaps - tray.inRow; index++) {
        const column = index % tray.gapColumns;
        const row = Math.floor(index / tray.gapColumns);
        slots.push({ x: x + o.pad + column * gapStep + (gapStep - small) / 2, y: top + tray.rows * cell + row * small, size: small });
      }
      trays.push({ id: tray.id, x, y, width: trayWidth, height: shelfHeight, columns: tray.columns, rows: tray.rows, slots });
      x += trayWidth + o.gap;
    }
    y += shelfHeight + o.gap;
  }
  return { cell, trays, width, height: y - o.gap };
}
