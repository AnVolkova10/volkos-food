import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bleedEdges, CELL, cellsSource, cutSheet, heightOf } from '../scripts/atlas.mjs';
import { ATLAS_CELLS, ATLAS_COLUMNS } from '../src/utils/atlasCells.ts';

test('the atlas the app loads is the one built from the drawings', () => {
  const ids = ATLAS_CELLS.map(([id]) => id);
  const drawings = readdirSync(new URL('../docs/ilustraciones/dibujos/', import.meta.url))
    .filter(name => name.endsWith('.webp')).map(name => name.slice(0, -'.webp'.length)).sort();
  assert.deepEqual(ids, drawings, 'one cell per drawing: after adding or renaming one, run npm run atlas -- pack');
  const webp = readFileSync(new URL('../src/assets/food-atlas.webp', import.meta.url));
  assert.equal(webp.toString('ascii', 12, 16), 'VP8X', 'a WebP with alpha');
  const size = [1 + webp.readUIntLE(24, 3), 1 + webp.readUIntLE(27, 3)];
  assert.deepEqual(size, [ATLAS_COLUMNS * CELL, Math.ceil(ids.length / ATLAS_COLUMNS) * CELL]);
  assert.ok(Math.max(...size) <= 4096, 'some phones do not draw an image larger than 4096 px whole');
});

// A sheet of 2 × 1 cells of 40 px, painted by hand.
function sheet() {
  const width = 80;
  const height = 40;
  const data = Buffer.alloc(width * height * 4);
  const paint = (x0, y0, x1, y1, alpha = 255) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) data.set([200, 100, 50, alpha], (y * width + x) * 4);
    }
  };
  paint(5, 5, 24, 24); // the first object
  paint(26, 8, 60, 27); // the second: it starts in the first cell, but its centre is in the second
  paint(10, 33, 12, 35); // 9 px, a speck: never an object
  paint(4, 15, 4, 16, 50); // a soft edge of the first object
  paint(70, 1, 71, 2, 50); // soft pixels that edge nothing
  return { data, width, height };
}

const alphaAt = (sprite, x, y) => sprite.data[(y * sprite.width + x) * 4 + 3];

test('cutting a sheet: each object goes to the cell of its centre, whole and without its neighbour', () => {
  const [first, second] = cutSheet(sheet(), 2, 1);
  // Its box, with a margin of 3 px: x 2–27, y 2–27.
  assert.deepEqual([first.width, first.height, first.pieces], [26, 26, 1]);
  assert.equal(alphaAt(first, 10, 10), 255);
  assert.equal(alphaAt(first, 25, 10), 0, 'the second object reaches into this box, and stays out');
  assert.equal(alphaAt(first, 2, 13), 50, 'a soft edge that touches the object stays');
  assert.deepEqual([second.width, second.height], [41, 26], 'the second object is whole even across the line');
  assert.equal(cutSheet(sheet(), 2, 1).length, 2);
  const empty = { data: Buffer.alloc(40 * 40 * 4), width: 40, height: 40 };
  assert.deepEqual(cutSheet(empty, 1, 1), [null]);
});

test('the height of a drawing: the solid rows of its cell', () => {
  const cell = Buffer.alloc(CELL * CELL * 4);
  for (let y = 10; y < 122; y++) cell[(y * CELL + 50) * 4 + 3] = 255;
  assert.equal(heightOf(cell), 50, '112 of 224 rows');
  cell[(200 * CELL + 60) * 4 + 3] = 90;
  assert.equal(heightOf(cell), 50, 'a shadow fainter than solid does not count');
  assert.equal(heightOf(Buffer.alloc(CELL * CELL * 4)), 0);
});

test('under a transparent pixel goes the colour of the nearest visible one, and it stays transparent', () => {
  // A strip of 5: red, three transparent pixels with stray colours, blue.
  const strip = Buffer.from([255, 0, 0, 255, 9, 9, 200, 0, 9, 9, 200, 0, 9, 9, 200, 0, 0, 0, 255, 128]);
  bleedEdges(strip, 5, 1);
  assert.deepEqual([...strip], [255, 0, 0, 255, 255, 0, 0, 0, 255, 0, 0, 0, 0, 0, 255, 0, 0, 0, 255, 128]);
  const empty = Buffer.alloc(16);
  bleedEdges(empty, 2, 2);
  assert.deepEqual([...empty], new Array(16).fill(0), 'with nothing visible, nothing changes');
});

test('the list of cells that the app reads', () => {
  const source = cellsSource(2, [['egg', 88], ['oil', 60], ['tomato', 86]]);
  assert.match(source, /^export const ATLAS_COLUMNS = 2;$/m);
  assert.match(source, /^ {2}\['egg', 88\], \['oil', 60\], \['tomato', 86\],$/m);
});
