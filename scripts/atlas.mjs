// The drawings of the foods (docs/DESIGN_DIRECTION.md, «Ilustraciones»). Each one is a lossless WebP of 224 × 224 px
// in docs/ilustraciones/dibujos, named by its food's id. The app loads them all in one atlas, src/assets/food-atlas.webp,
// which this script builds together with src/utils/atlasCells.ts, the list of its cells.
//
//   npm run atlas -- cut <sheet.png> <columns>x<rows> <id,id,…>   cuts each object of a generated sheet by its outline
//                                                                 (alpha, with its shadow) and centres it in a cell
//   npm run atlas -- unpack <atlas.webp> <columns> <id,id,…>      takes cells of an atlas as they are (git keeps the
//                                                                 three atlases from before 24/11, with drawings no
//                                                                 food uses today)
//   npm run atlas -- pack                                         builds the atlas and its list from every drawing
//
// The ids follow the cells row by row; «-» skips one. cut and unpack never replace a drawing without --replace.
// After them, pack, and look at the table.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DRAWINGS = join(ROOT, 'docs', 'ilustraciones', 'dibujos');
const ATLAS = join(ROOT, 'src', 'assets', 'food-atlas.webp');
const CELLS = join(ROOT, 'src', 'utils', 'atlasCells.ts');
export const CELL = 224;
// A cut object's longest side, margin included, as on 17/11: the object itself ends up about 198 px.
const FIT = 204;
const MARGIN = 3;
// From this alpha a pixel belongs to an object. Softer ones (from SOFT) are kept only next to the object they edge.
const SOLID = 96;
const SOFT = 20;
// Measured on 24/11 against the drawings: 38 dB at worst and 44 dB in the median, at a third of their weight.
const WEBP = { quality: 86, alphaQuality: 100, effort: 6, smartSubsample: true };
const ID = /^[a-z0-9_]+$/;
const USAGE = `Usage:
  npm run atlas -- cut <sheet.png> <columns>x<rows> <id,id,…> [--replace]
  npm run atlas -- unpack <atlas.webp> <columns> <id,id,…> [--replace]
  npm run atlas -- pack`;

class Stop extends Error {}
const fail = message => { throw new Stop(message); };

// The share of the cell, in %, the object covers from top to bottom: the stock gauge of the table follows it.
export function heightOf(pixels, width = CELL) {
  let top = -1;
  let bottom = -1;
  for (let y = 0; y < pixels.length / 4 / width; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] >= SOLID) {
        if (top < 0) top = y;
        bottom = y;
        break;
      }
    }
  }
  return top < 0 ? 0 : Math.round(((bottom - top + 1) / CELL) * 100);
}

// The objects of a generated sheet, one per cell of its grid. Pixels join their neighbours (diagonals too) into
// pieces; each piece goes to the cell of its centre, so an object that strays over the line still comes out whole and
// never brings a piece of its neighbour. Specks under 2% of a cell's largest piece are dropped.
export function cutSheet({ data, width, height }, columns, rows) {
  const solid = new Uint8Array(width * height);
  for (let p = 0; p < width * height; p++) solid[p] = data[p * 4 + 3] >= SOLID ? 1 : 0;
  const label = new Int32Array(width * height).fill(-1);
  const stack = new Int32Array(width * height);
  const pieces = [];
  for (let start = 0; start < width * height; start++) {
    if (!solid[start] || label[start] !== -1) continue;
    const piece = { id: pieces.length, area: 0, sumX: 0, sumY: 0, x0: width, y0: height, x1: 0, y1: 0 };
    let size = 0;
    stack[size++] = start;
    label[start] = piece.id;
    while (size) {
      const p = stack[--size];
      const x = p % width;
      const y = (p - x) / width;
      piece.area++; piece.sumX += x; piece.sumY += y;
      piece.x0 = Math.min(piece.x0, x); piece.x1 = Math.max(piece.x1, x);
      piece.y0 = Math.min(piece.y0, y); piece.y1 = Math.max(piece.y1, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const n = ny * width + nx;
          if (solid[n] && label[n] === -1) { label[n] = piece.id; stack[size++] = n; }
        }
      }
    }
    pieces.push(piece);
  }
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  const byCell = Array.from({ length: columns * rows }, () => []);
  for (const piece of pieces) {
    if (piece.area < 60) continue;
    const column = Math.min(columns - 1, Math.floor(piece.sumX / piece.area / cellWidth));
    const row = Math.min(rows - 1, Math.floor(piece.sumY / piece.area / cellHeight));
    byCell[row * columns + column].push(piece);
  }
  return byCell.map(list => {
    if (!list.length) return null;
    list.sort((a, b) => b.area - a.area);
    const kept = list.filter(piece => piece.area >= list[0].area * 0.02);
    const own = new Set(kept.map(piece => piece.id));
    const x0 = Math.max(0, Math.min(...kept.map(piece => piece.x0)) - MARGIN);
    const y0 = Math.max(0, Math.min(...kept.map(piece => piece.y0)) - MARGIN);
    const x1 = Math.min(width - 1, Math.max(...kept.map(piece => piece.x1)) + MARGIN);
    const y1 = Math.min(height - 1, Math.max(...kept.map(piece => piece.y1)) + MARGIN);
    const spriteWidth = x1 - x0 + 1;
    const spriteHeight = y1 - y0 + 1;
    const sprite = Buffer.alloc(spriteWidth * spriteHeight * 4);
    for (let y = 0; y < spriteHeight; y++) {
      for (let x = 0; x < spriteWidth; x++) {
        const g = (y0 + y) * width + x0 + x;
        const o = (y * spriteWidth + x) * 4;
        if (own.has(label[g])) {
          data.copy(sprite, o, g * 4, g * 4 + 4);
          continue;
        }
        if (label[g] !== -1 || data[g * 4 + 3] < SOFT) continue;
        // A soft edge: kept only when it touches this object, in the object's colour.
        let red = 0, green = 0, blue = 0, count = 0;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x0 + x + dx;
            const ny = y0 + y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const q = ny * width + nx;
            if (own.has(label[q]) && data[q * 4 + 3] >= 200) { red += data[q * 4]; green += data[q * 4 + 1]; blue += data[q * 4 + 2]; count++; }
          }
        }
        if (count) {
          sprite[o] = Math.round(red / count);
          sprite[o + 1] = Math.round(green / count);
          sprite[o + 2] = Math.round(blue / count);
          sprite[o + 3] = data[g * 4 + 3];
        }
      }
    }
    return { data: sprite, width: spriteWidth, height: spriteHeight, pieces: kept.length, dropped: list.length - kept.length };
  });
}

// The colour under a transparent pixel never shows, but the encoder keeps colour at half resolution and mixes it into
// the pixels at an object's edge. So each transparent pixel takes the colour of the nearest visible one, and edges
// keep theirs (24/11: without it, a blue line showed on the edge of the capers' jar).
export function bleedEdges(pixels, width, height) {
  const size = width * height;
  const done = new Uint8Array(size);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  for (let p = 0; p < size; p++) if (pixels[p * 4 + 3]) done[p] = 1;
  const visit = (from, to) => {
    if (done[to]) return;
    done[to] = 1;
    pixels.copyWithin(to * 4, from * 4, from * 4 + 3);
    queue[tail++] = to;
  };
  for (let p = 0; p < size; p++) if (done[p]) queue[tail++] = p;
  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    if (x > 0) visit(p, p - 1);
    if (x < width - 1) visit(p, p + 1);
    if (p >= width) visit(p, p - width);
    if (p < size - width) visit(p, p + width);
  }
}

async function readPixels(file) {
  if (!existsSync(file)) fail(`${file} does not exist.`);
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

// A cut object, scaled so its longest side is FIT (never more than 1.5 times), centred in an empty cell.
async function fitInCell(sprite) {
  const scale = Math.min(1.5, FIT / Math.max(sprite.width, sprite.height));
  const width = Math.max(1, Math.round(sprite.width * scale));
  const height = Math.max(1, Math.round(sprite.height * scale));
  const left = Math.floor((CELL - width) / 2);
  const top = Math.floor((CELL - height) / 2);
  return sharp(sprite.data, { raw: { width: sprite.width, height: sprite.height, channels: 4 } })
    .resize(width, height, { fit: 'fill', kernel: 'lanczos3' })
    .extend({ top, bottom: CELL - height - top, left, right: CELL - width - left, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw()
    .toBuffer();
}

function cellOf(image, index, columns) {
  const cell = Buffer.alloc(CELL * CELL * 4);
  const x0 = (index % columns) * CELL;
  const y0 = Math.floor(index / columns) * CELL;
  for (let y = 0; y < CELL; y++) image.data.copy(cell, y * CELL * 4, ((y0 + y) * image.width + x0) * 4, ((y0 + y) * image.width + x0 + CELL) * 4);
  return cell;
}

function parseIds(list, cells) {
  const ids = String(list ?? '').split(',').map(id => id.trim());
  if (ids.length > cells) fail(`${ids.length} ids for ${cells} cells.`);
  const wrong = ids.filter(id => id !== '-' && !ID.test(id));
  if (wrong.length) fail(`Not an id: ${wrong.join(', ')}. Ids have lowercase letters, digits and _; «-» skips a cell.`);
  const repeated = ids.filter((id, index) => id !== '-' && ids.indexOf(id) !== index);
  if (repeated.length) fail(`Repeated: ${repeated.join(', ')}.`);
  return ids;
}

// Every drawing is checked before any is written, so a refused call leaves the folder as it was.
async function saveDrawings(drawings, replace) {
  const taken = drawings.filter(({ id }) => existsSync(join(DRAWINGS, `${id}.webp`)));
  if (taken.length && !replace) fail(`Already drawn: ${taken.map(({ id }) => id).join(', ')}. Add --replace to change them.`);
  const empty = drawings.filter(({ cell }) => !heightOf(cell));
  if (empty.length) fail(`Empty cell for ${empty.map(({ id }) => id).join(', ')}.`);
  mkdirSync(DRAWINGS, { recursive: true });
  for (const { id, cell, note = '' } of drawings) {
    await sharp(cell, { raw: { width: CELL, height: CELL, channels: 4 } }).webp({ lossless: true, effort: 6 }).toFile(join(DRAWINGS, `${id}.webp`));
    console.log(`${id}: ${heightOf(cell)}% of the cell high${note}`);
  }
  console.log(`${drawings.length} drawing(s) in ${relative(ROOT, DRAWINGS)}. Now: npm run atlas -- pack`);
}

async function cut(file, grid, list, replace) {
  const [columns, rows] = (String(grid).match(/^(\d+)x(\d+)$/) ?? []).slice(1).map(Number);
  if (!columns || !rows) fail('The grid of the sheet, as columns x rows: 4x4.');
  const ids = parseIds(list, columns * rows);
  const objects = cutSheet(await readPixels(file), columns, rows);
  const drawings = [];
  for (const [index, id] of ids.entries()) {
    if (id === '-') continue;
    const object = objects[index];
    if (!object) fail(`Cell ${index + 1} (${id}) has no object.`);
    const parts = [object.pieces > 1 && `${object.pieces} pieces: check that none is a neighbour's`, object.dropped && `${object.dropped} speck(s) dropped`].filter(Boolean);
    drawings.push({ id, cell: await fitInCell(object), note: parts.length ? `; ${parts.join('; ')}` : '' });
  }
  await saveDrawings(drawings, replace);
}

async function unpack(file, columnsArgument, list, replace) {
  const columns = Number(columnsArgument);
  if (!Number.isInteger(columns) || columns < 1) fail('The columns of that atlas, like 8.');
  const atlas = await readPixels(file);
  if (atlas.width !== columns * CELL || atlas.height % CELL) fail(`${atlas.width} × ${atlas.height} px is not ${columns} columns of ${CELL} px cells.`);
  const ids = parseIds(list, columns * (atlas.height / CELL));
  await saveDrawings(ids.flatMap((id, index) => (id === '-' ? [] : [{ id, cell: cellOf(atlas, index, columns) }])), replace);
}

export function cellsSource(columns, cells) {
  const lines = [];
  for (let i = 0; i < cells.length; i += 4) lines.push(`  ${cells.slice(i, i + 4).map(([id, height]) => `['${id}', ${height}]`).join(', ')},`);
  return `// Written by \`npm run atlas -- pack\` from docs/ilustraciones/dibujos: don't edit it by hand. The cells of
// src/assets/food-atlas.webp, row by row in ATLAS_COLUMNS columns: each one's food id and the share of the cell, in %,
// its drawing covers from top to bottom.
export const ATLAS_COLUMNS = ${columns};

export const ATLAS_CELLS: [string, number][] = [
${lines.join('\n')}
];
`;
}

async function pack() {
  const ids = (existsSync(DRAWINGS) ? readdirSync(DRAWINGS) : []).filter(name => name.endsWith('.webp')).map(name => name.slice(0, -'.webp'.length)).sort();
  if (!ids.length) fail(`No drawings in ${relative(ROOT, DRAWINGS)}.`);
  const wrong = ids.filter(id => !ID.test(id));
  if (wrong.length) fail(`Not an id: ${wrong.join(', ')}.webp. The name of a drawing is its food's id.`);
  // About square, so neither side passes 4096 px, the largest image some phones draw whole, until about 320 drawings.
  const columns = Math.ceil(Math.sqrt(ids.length));
  const rows = Math.ceil(ids.length / columns);
  const width = columns * CELL;
  const atlas = Buffer.alloc(width * rows * CELL * 4);
  const cells = [];
  for (const [index, id] of ids.entries()) {
    const drawing = await readPixels(join(DRAWINGS, `${id}.webp`));
    if (drawing.width !== CELL || drawing.height !== CELL) fail(`${id}.webp is ${drawing.width} × ${drawing.height} px, not ${CELL} × ${CELL}.`);
    const height = heightOf(drawing.data);
    if (!height) fail(`${id}.webp is empty.`);
    const x0 = (index % columns) * CELL;
    const y0 = Math.floor(index / columns) * CELL;
    for (let y = 0; y < CELL; y++) drawing.data.copy(atlas, ((y0 + y) * width + x0) * 4, y * CELL * 4, (y + 1) * CELL * 4);
    cells.push([id, height]);
  }
  bleedEdges(atlas, width, rows * CELL);
  await sharp(atlas, { raw: { width, height: rows * CELL, channels: 4 } }).webp(WEBP).toFile(ATLAS);
  writeFileSync(CELLS, cellsSource(columns, cells));
  console.log(`${relative(ROOT, ATLAS)}: ${ids.length} drawings in ${columns} × ${rows} cells, ${Math.round(statSync(ATLAS).size / 1024)} KB.`);
  console.log(`${relative(ROOT, CELLS)}: written.`);
}

async function main(argv) {
  const replace = argv.includes('--replace');
  const [command, ...args] = argv.filter(arg => arg !== '--replace');
  if (command === 'cut' && args.length === 3) return cut(...args, replace);
  if (command === 'unpack' && args.length === 3) return unpack(...args, replace);
  if (command === 'pack' && !args.length) return pack();
  fail(USAGE);
}

const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
if (process.argv[1] && samePath(resolve(process.argv[1]), fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error instanceof Stop ? error.message : `Unexpected error: ${error?.message ?? error}`);
    process.exitCode = 1;
  });
}
