import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DESKTOP_MAT as desktop, layoutMat, PHONE_MAT as phone, titleRoom } from '../src/utils/matLayout.ts';

// The shape of the real kitchen: ten trays, sixty objects.
const groups = [8, 5, 5, 9, 8, 8, 5, 4, 2, 6].map((count, index) => ({ id: `group-${index}`, count }));
const EPSILON = 1e-6;

function assertTidy(layout, width, cell) {
  const slots = [];
  for (const tray of layout.trays) {
    assert.ok(tray.x >= -EPSILON && tray.x + tray.width <= width + EPSILON, 'tray inside the table');
    for (const slot of tray.slots) {
      assert.ok(slot.x >= tray.x - EPSILON && slot.x + cell <= tray.x + tray.width + EPSILON, 'object inside its tray (x)');
      assert.ok(slot.y >= tray.y - EPSILON && slot.y + cell <= tray.y + tray.height + EPSILON, 'object inside its tray (y)');
      slots.push(slot);
    }
  }
  layout.trays.forEach((tray, index) => layout.trays.slice(index + 1).forEach(other => {
    const apart = tray.x + tray.width <= other.x + EPSILON || other.x + other.width <= tray.x + EPSILON
      || tray.y + tray.height <= other.y + EPSILON || other.y + other.height <= tray.y + EPSILON;
    assert.ok(apart, 'trays never overlap');
  }));
  slots.forEach((slot, index) => slots.slice(index + 1).forEach(other => {
    assert.ok(Math.abs(slot.x - other.x) >= cell - EPSILON || Math.abs(slot.y - other.y) >= cell - EPSILON, 'objects never overlap');
  }));
}

for (const [width, height] of [[1286, 665], [1840, 1000], [900, 520]]) {
  test(`the whole kitchen fits a ${width} x ${height} table without scrolling`, () => {
    const layout = layoutMat(groups, width, height, desktop);
    assert.equal(layout.fits, true);
    assert.ok(layout.height <= height);
    assert.equal(layout.trays.length, groups.length);
    assert.equal(layout.trays.reduce((total, tray) => total + tray.slots.length, 0), 60);
    assert.ok(layout.cell >= desktop.minCell && layout.cell <= desktop.maxCell);
    assertTidy(layout, width, layout.cell);
  });
}

test('a phone scrolls with comfortable objects instead of shrinking them', () => {
  const layout = layoutMat(groups, 358, 560, phone);
  assert.equal(layout.fits, false);
  assert.equal(layout.cell, phone.comfortCell);
  assert.ok(layout.height > 560);
  assertTidy(layout, 358, layout.cell);
});

test('a small kitchen does not blow objects up beyond the maximum', () => {
  const layout = layoutMat([{ id: 'only', count: 3 }], 1200, 700, desktop);
  assert.equal(layout.cell, desktop.maxCell);
  assert.equal(layout.fits, true);
});

test('same input, same table; empty groups and empty rooms are ignored', () => {
  assert.deepEqual(layoutMat(groups, 1286, 665, desktop), layoutMat(groups, 1286, 665, desktop));
  assert.equal(layoutMat([{ id: 'empty', count: 0 }], 1000, 600, desktop).trays.length, 0);
  assert.equal(layoutMat(groups, 0, 0, desktop).trays.length, 0);
});

test('a tray’s first row leaves room under its title, more for bigger foods, and none extra on a flat table', () => {
  // Standing up on the tilted table, a food rises above its cell and covered the title (Ángela, 25/11).
  for (const [width, height] of [[1286, 665], [2400, 1300]]) {
    const layout = layoutMat(groups, width, height, desktop);
    for (const tray of layout.trays) {
      const firstRow = Math.min(...tray.slots.map(slot => slot.y));
      assert.ok(firstRow - tray.y >= desktop.label + layout.cell * desktop.rise - 0.5, `${width}: ${firstRow - tray.y} under the title`);
    }
  }
  assert.ok(titleRoom(132, desktop) > titleRoom(77, desktop));
  assert.equal(titleRoom(80, phone), phone.label);
});

test('the room under the titles never makes a table stop fitting: it goes before the table lies flat', () => {
  // A room that holds the kitchen only without that room, at the smallest cell.
  const plain = { ...desktop, rise: 0 };
  const width = 1286;
  let height = 300;
  while (!layoutMat(groups, width, height, plain).fits) height += 1;
  assert.equal(layoutMat(groups, width, height, desktop).fits, true, 'it still leans, without the room');
  assert.deepEqual(layoutMat(groups, width, height, desktop), layoutMat(groups, width, height, plain));
  // When nothing fits, the scrolling table is laid out without it.
  assert.deepEqual(layoutMat(groups, width, 200, desktop), layoutMat(groups, width, 200, plain));
});

test('trays keep the order they were given, in reading order', () => {
  const layout = layoutMat(groups, 1286, 665, desktop);
  assert.deepEqual(layout.trays.map(tray => tray.id), groups.map(group => group.id));
  layout.trays.slice(1).forEach((tray, index) => {
    const previous = layout.trays[index];
    assert.ok(tray.y > previous.y || tray.x > previous.x);
  });
});
