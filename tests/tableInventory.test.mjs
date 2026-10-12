import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layoutTable, pileOffset, tableItems, tableQuantity } from '../src/utils/tableInventory.ts';
import { foodArtwork } from '../src/utils/foodArtwork.ts';

const item = { id: 'tomate', name: 'Tomate', kind: 'ingredient', cat: 'vegetable', unit: 'unit', active: true };

test('three tomatoes render three copies; fractions retain an entire copy', () => {
  assert.deepEqual(tableQuantity(3, 'unit'), { copies: 3, fraction: 1, overflow: false });
  assert.deepEqual(tableQuantity(.2, 'plastic flask'), { copies: 1, fraction: .2, overflow: false });
  assert.deepEqual(tableQuantity(3.25, 'unit'), { copies: 4, fraction: .25, overflow: false });
});

test('mass and volume do not turn into hundreds of physical objects', () => {
  assert.equal(tableQuantity(1300, 'g').copies, 1);
  assert.equal(tableQuantity(500, 'ml').copies, 1);
  assert.equal(tableQuantity(120, 'slice').copies, 120);
  assert.equal(tableQuantity(10000, 'unit').overflow, true);
});

test('zero, invalid, inactive and missing stock are not invented on the table', () => {
  assert.equal(tableQuantity(NaN, 'unit').copies, 0);
  assert.equal(tableQuantity(-2, 'unit').copies, 0);
  assert.deepEqual(tableItems([item], []), []);
  assert.deepEqual(tableItems([item], [{ itemId: item.id, quantity: 0, active: true }]), []);
  assert.deepEqual(tableItems([{ ...item, active: false }], [{ itemId: item.id, quantity: 2, active: true }]), []);
  assert.deepEqual(tableItems([item], [{ itemId: item.id, quantity: 2, active: false }]), []);
});

const entries = Array.from({ length: 54 }, (_, index) => ({
  item: { ...item, id: 'item_' + index, kind: index === 0 ? 'supply' : 'ingredient', unit: index === 0 ? 'slice' : 'unit' },
  quantity: index === 0 ? 120 : index === 1 ? 27 : index === 2 ? 24 : index % 4 + .2,
}));

for (const [width, height] of [[288, 360], [358, 620], [1100, 620]]) {
  test('dense inventory fits without overlapping hit regions at ' + width + ' × ' + height, () => {
    const layout = layoutTable(entries, width, height);
    assert.equal(layout.piles.length, entries.length);
    assert.ok(layout.width * layout.scale <= width);
    assert.ok(layout.height * layout.scale <= height);
    layout.piles.forEach((pile, index) => {
      assert.ok(pile.x - pile.radius >= -1e-8);
      assert.ok(pile.y - pile.radius >= -1e-8);
      layout.piles.slice(index + 1).forEach(other => assert.ok(Math.hypot(pile.x - other.x, pile.y - other.y) >= pile.radius + other.radius));
      for (let copy = 0; copy < pile.copies; copy++) {
        const position = pileOffset(copy, index, pile.pitch);
        // Rotated images remain inside the overall pile's rectangular hit area.
        const radians = position.rotation * Math.PI / 180;
        const halfSize = pile.iconSize / 2 * (Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians)));
        assert.ok(Math.abs(position.x) + halfSize <= pile.radius + 1);
        assert.ok(Math.abs(position.y) + halfSize <= pile.radius + 1);
      }
    });
    assert.deepEqual(layout, layoutTable(entries, width, height));
  });
}

test('each pantry-specific artwork exists, accents and legacy spelling included', () => {
  const names = ['Nueces', 'Cereales', 'Cereales de chocolate', 'Crema de leche', 'Queso Crema', 'Queso Rayado', 'Tapa de tarta', 'Tapas de empanada', 'Ketchup', 'Mayonesa', 'Mostaza', 'Salsa de soja', 'Salsa de tomate', 'Café', 'Aceitunas', 'Manteca', 'Maíz para pochoclo', 'Milanesa de pollo', 'Milanesa de soja', 'Milanesas de pescado', 'Ají molido', 'Esencia de vainilla', 'Jengibre', 'Laurel', 'Pimentón ahumado', 'Pimienta', 'Provenzal', 'Yerba', 'Azúcar', 'Postre de vainilla', 'Alcaparras', 'Repollo colorado', 'Zapallito verde', 'Pañuelitos', 'Sartén grill', 'Wok'];
  names.forEach(name => assert.ok(foodArtwork(name, ''), name));
});
