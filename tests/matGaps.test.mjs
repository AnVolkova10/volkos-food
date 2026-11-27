import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DESKTOP_MAT as desktop, layoutMat, PHONE_MAT as phone, titleRoom } from '../src/utils/matLayout.ts';

// Sprint 13, item 5: what ran out stays at the end of its own tray, smaller (Ángela, 26/11). At full size, spread
// among the trays, it took more room than in one tray of its own, and the table stopped leaning on 1536 × 864 screens
// (a maximized window of 1536 × 740). Smaller, and first in the empty cells of each tray's last row, it fits as before.

const EPSILON = 1e-6;
const small = cell => cell * desktop.gapScale;

// The kitchen of 26/11, tray by tray: [objects, how many of them ran out].
const BY_TYPE = [[35, 20], [19, 6], [7, 2], [32, 9], [23, 0], [15, 1], [19, 2], [2, 1], [9, 0], [4, 0]];
const BY_PLACE = [[8, 2], [26, 9], [40, 23], [23, 2], [20, 3], [2, 0], [4, 0], [16, 0], [18, 2], [7, 0], [1, 0]];
const asGroups = shape => shape.map(([count, gaps], index) => ({ id: `tray-${index}`, count, gaps }));
// Before Sprint 13: what ran out in a tray of its own, at full size.
const asBefore = shape => [...shape.map(([count, gaps], index) => ({ id: `tray-${index}`, count: count - gaps })).filter(group => group.count), { id: 'out', count: shape.reduce((sum, [, gaps]) => sum + gaps, 0) }];

// The room MatScreen gives the table: the stage, less its frame, with room to lean.
const room = (width, height) => [width - 32, height * 1.1 - 32];
// Before Sprint 17 a tray was at least 118 px wide; since then, 90 (Ángela, 26/11). «Before» is measured as it was.
const BEFORE = { ...desktop, minTray: 118 };

function assertTidy(layout) {
  const slots = [];
  for (const tray of layout.trays) {
    for (const slot of tray.slots) {
      assert.ok(slot.x >= tray.x - EPSILON && slot.x + slot.size <= tray.x + tray.width + EPSILON, 'inside its tray (x)');
      assert.ok(slot.y >= tray.y - EPSILON && slot.y + slot.size <= tray.y + tray.height + EPSILON, 'inside its tray (y)');
      slots.push(slot);
    }
  }
  slots.forEach((slot, index) => slots.slice(index + 1).forEach(other => {
    const apart = slot.x + slot.size <= other.x + EPSILON || other.x + other.size <= slot.x + EPSILON
      || slot.y + slot.size <= other.y + EPSILON || other.y + other.size <= slot.y + EPSILON;
    assert.ok(apart, 'objects never overlap');
  }));
}

for (const [label, shape] of [['by type', BY_TYPE], ['by place', BY_PLACE]]) {
  for (const [width, height] of [[1872, 816], [1488, 606], [1488, 730]]) {
    test(`the kitchen of 26/11 ${label} still leans in a ${width} x ${height} stage, with what ran out in its trays`, () => {
      const [w, h] = room(width, height);
      const before = layoutMat(asBefore(shape), w, h, BEFORE);
      const now = layoutMat(asGroups(shape), w, h, desktop);
      assert.equal(before.fits, true, 'it leaned before');
      assert.equal(now.fits, true, 'and it leans now');
      assert.ok(now.cell >= before.cell - 5, `the objects keep about their size: ${before.cell} before, ${now.cell} now`);
      assertTidy(now);
    });
  }
}

// Sprint 17: the kitchen of the night of 26/11 by place, twelve trays with the patio's. With trays at least 118 px
// wide it lay flat in a 1536 × 740 window; at 90 it leans again, with cells as big as by type.
const BY_PLACE_NIGHT = [[8, 2], [27, 10], [40, 24], [23, 2], [20, 3], [2, 0], [4, 0], [16, 0], [18, 2], [7, 0], [1, 0], [1, 0]];
test('the kitchen of the night of 26/11 by place leans again in a 1488 x 606 stage, the 1536 x 740 window', () => {
  const [w, h] = room(1488, 606);
  assert.equal(layoutMat(asGroups(BY_PLACE_NIGHT), w, h, BEFORE).fits, false, 'flat with the trays of before');
  const now = layoutMat(asGroups(BY_PLACE_NIGHT), w, h, desktop);
  assert.equal(now.fits, true, 'it leans');
  assert.ok(now.cell >= 60, `cells as big as by type: ${now.cell}`);
  assertTidy(now);
});

test('without gaps nothing changes: every slot is a whole cell', () => {
  const layout = layoutMat([{ id: 'a', count: 7 }, { id: 'b', count: 3 }], 1200, 700, desktop);
  for (const tray of layout.trays) for (const slot of tray.slots) assert.equal(slot.size, layout.cell);
  assert.deepEqual(layoutMat([{ id: 'a', count: 7 }, { id: 'b', count: 3 }], 1200, 700, desktop), layoutMat([{ id: 'a', count: 7, gaps: 0 }, { id: 'b', count: 3, gaps: 0 }], 1200, 700, desktop));
});

test('what ran out goes last and smaller: first in the empty cells of the last row, standing on its line, then in rows of its own', () => {
  const layout = layoutMat([{ id: 'fridge', count: 9, gaps: 4 }], 400, 700, desktop);
  const [tray] = layout.trays;
  const { cell } = layout;
  const kept = tray.slots.slice(0, 5);
  const gone = tray.slots.slice(5);
  assert.ok(kept.every(slot => slot.size === cell));
  assert.ok(gone.every(slot => Math.abs(slot.size - small(cell)) < EPSILON), 'three quarters of a cell');
  const lastRow = Math.max(...kept.map(slot => slot.y));
  const inRow = gone.filter(slot => Math.abs(slot.y + slot.size - (lastRow + cell)) < EPSILON);
  assert.equal(inRow.length, tray.columns * tray.rows - 5, 'the empty cells of the last row are filled first, on its line');
  assert.ok(gone.slice(inRow.length).every(slot => slot.y >= lastRow + cell - EPSILON), 'the rest below, in rows of their own');
  assertTidy(layout);
});

test('a tray with everything gone is all small rows, and it is shorter for it', () => {
  const layout = layoutMat([{ id: 'bathroom', count: 4, gaps: 4 }], 400, 700, desktop);
  const [tray] = layout.trays;
  assert.ok(tray.slots.every(slot => Math.abs(slot.size - small(layout.cell)) < EPSILON));
  const full = layoutMat([{ id: 'bathroom', count: 4 }], 400, 700, desktop);
  assert.ok(tray.height < full.trays[0].height + EPSILON || layout.cell > full.cell, 'never taller than at full size, for the same cell');
  assert.ok(tray.height >= titleRoom(layout.cell, desktop) + small(layout.cell) + desktop.pad - EPSILON);
  assertTidy(layout);
});

test('on a phone too', () => {
  const layout = layoutMat(asGroups(BY_PLACE), 358, 2000, phone);
  assertTidy(layout);
  const gone = layout.trays.flatMap(tray => tray.slots.filter(slot => slot.size < layout.cell - EPSILON));
  assert.equal(gone.length, BY_PLACE.reduce((sum, [, gaps]) => sum + gaps, 0));
});
