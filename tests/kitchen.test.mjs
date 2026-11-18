import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysUntil, toDateInput } from '../src/utils/dates.ts';
import { ARTWORK_PREFIX, familyOf, resolveArtwork } from '../src/utils/foodArtwork.ts';
import { editableQuantity, formatQuantity, parseQuantity, quantityBadge, roundQuantity, stackOf } from '../src/utils/quantity.ts';
import { splitRunningOut, stockStatus } from '../src/utils/stockStatus.ts';
import { buildEntries, buildTable, OUT_GROUP } from '../src/utils/tableModel.ts';

test('something at 0 se terminó; it never queda poco', () => {
  const food = { kind: 'ingredient', low: 2 };
  assert.equal(stockStatus(food, 0), 'out');
  assert.equal(stockStatus(food, 0.0000001), 'out', 'float noise counts as nothing');
  assert.equal(stockStatus(food, -1), 'out');
  assert.equal(stockStatus(food, NaN), 'out');
  assert.equal(stockStatus(food, 2), 'low', 'at its minimum');
  assert.equal(stockStatus(food, 2.5), 'ok');
  assert.equal(stockStatus({ kind: 'ingredient', low: 0 }, 0.3), 'ok', 'no minimum, never low');
  assert.equal(stockStatus({ kind: 'prep', low: 5 }, 1), 'ok', 'preparations are not bought');
  assert.equal(stockStatus({ kind: 'prep', low: 5 }, 0), 'out');

  const warnings = [{ name: 'Huevo', availableQuantity: 0 }, { name: 'Leche', availableQuantity: 0.5 }, { name: 'Ajo', availableQuantity: 1e-9 }];
  const { gone, low } = splitRunningOut(warnings);
  assert.deepEqual(gone.map(item => item.name), ['Huevo', 'Ajo']);
  assert.deepEqual(low.map(item => item.name), ['Leche']);
});

test('every food in the real kitchen has its own illustration', () => {
  const names = ['Nueces', 'Pan en rodajas', 'Papa', 'Cereales', 'Cereales de chocolate', 'Arroz', 'Fideos', 'Queso Crema', 'Leche', 'Queso Rayado',
    'Crema de leche', 'Tapas de empanada', 'Tapa de tarta', 'Mayonesa', 'Limón', 'Mostaza', 'Ketchup', 'Salsa de soja', 'Salsa de tomate', 'Café', 'Palta',
    'Manteca', 'Aceitunas', 'Aceite', 'Aceite de oliva', 'Maíz para pochoclo', 'Lentejas', 'Lata de lentejas', 'Huevo', 'Pechuga', 'Milanesa de pollo',
    'Milanesas de pescado', 'Milanesa de soja', 'Orégano', 'Sal', 'Pimienta', 'Jengibre', 'Esencia de vainilla', 'Yerba', 'Ají molido', 'Provenzal', 'Laurel',
    'Pimentón ahumado', 'Postre de vainilla', 'Miel', 'Azúcar', 'Cebolla', 'Cebolla Morada', 'Ajo', 'Zapallito verde', 'Repollo colorado', 'Morrón', 'Alcaparras',
    'Pañuelitos', 'Papel de cocina', 'Sartén', 'Sartén grill', 'Wok', 'Olla'];
  names.forEach(name => assert.ok(resolveArtwork(name), name));
});

test('names match by what the thing is, not by what it mentions', () => {
  assert.equal(resolveArtwork('Lata de lentejas').key, 'atun');
  assert.equal(resolveArtwork('Cebolla Morada').key, 'cebolla morada');
  assert.equal(resolveArtwork('Cebollas').key, 'cebolla');
  assert.equal(resolveArtwork('Salsa de soja').key, 'salsa de soja');
  assert.equal(resolveArtwork('Milanesa de soja').key, 'milanesa de soja');
  assert.equal(resolveArtwork('Aceite de oliva extra virgen').key, 'aceite');
  assert.equal(resolveArtwork('Salsa picante'), null);
});

test('a chosen illustration wins over the name, and old emoji still work', () => {
  assert.equal(resolveArtwork('Cosa rara', `${ARTWORK_PREFIX}tomate`).key, 'tomate');
  assert.equal(resolveArtwork('Huevo', `${ARTWORK_PREFIX}wok`).key, 'wok');
  assert.equal(resolveArtwork('Cosa rara', '🧀').key, 'queso');
  assert.equal(resolveArtwork('Cosa rara', ''), null);
});

test('objects go to the tray of what they are', () => {
  const item = (name, cat, kind = 'ingredient') => ({ name, cat, kind, img: '' });
  assert.equal(familyOf(item('Palta', 'fat')), 'produce');
  assert.equal(familyOf(item('Limón', 'dressing')), 'produce');
  assert.equal(familyOf(item('Manteca', 'fat')), 'dairy');
  assert.equal(familyOf(item('Algo nuevo', 'fruit')), 'produce');
  assert.equal(familyOf(item('Algo nuevo', 'desconocida')), 'pantry');
  assert.equal(familyOf(item('Sartén', 'cookware', 'tool')), 'tools');
  assert.equal(familyOf(item('Lentejas cocidas', 'batch', 'prep')), 'prep');
});

test('amounts are drawn as up to three copies; the last one knows how much of it is left', () => {
  assert.deepEqual(stackOf(27, 'unit'), { copies: 3, fill: 1 });
  assert.deepEqual(stackOf(2, 'unit'), { copies: 2, fill: 1 });
  assert.deepEqual(stackOf(3.25, 'unit'), { copies: 3, fill: 0.25 });
  assert.deepEqual(stackOf(0.2, 'plastic flask'), { copies: 1, fill: 0.2 });
  assert.deepEqual(stackOf(1300, 'g'), { copies: 1, fill: 1 });
  assert.deepEqual(stackOf(0, 'unit'), { copies: 0, fill: 0 });
  assert.deepEqual(stackOf(NaN, 'unit'), { copies: 0, fill: 0 });
});

test('amounts read naturally and lose floating point noise', () => {
  assert.equal(roundQuantity(2.4000000000000004), 2.4);
  assert.equal(formatQuantity(2.4000000000000004, 'unit'), '2,4 unidades');
  assert.equal(formatQuantity(1, 'unit'), '1 unidad');
  assert.equal(formatQuantity(1300, 'g'), '1,3 kg');
  assert.equal(formatQuantity(400, 'g'), '400 g');
  assert.equal(quantityBadge(27, 'unit'), '27');
  assert.equal(quantityBadge(1, 'unit'), '');
  assert.equal(quantityBadge(0.6, 'medium glass flask'), '');
  assert.equal(quantityBadge(70, 'g'), '70 g');
  assert.equal(parseQuantity('1,5'), 1.5);
  assert.equal(parseQuantity(' 12 '), 12);
  assert.equal(parseQuantity('-1'), null);
  assert.equal(parseQuantity('abc'), null);
  assert.equal(parseQuantity(''), null);
  assert.equal(editableQuantity(0.25), '0,25');
});

test('dates from the sheet show as the same calendar day', () => {
  const midnight = new Date(2028, 3, 1).toISOString();
  assert.equal(toDateInput(midnight), '2028-04-01');
  assert.equal(toDateInput('2028-04-01'), '2028-04-01');
  assert.equal(toDateInput(''), '');
  assert.equal(toDateInput('no es una fecha'), '');
  assert.equal(daysUntil('2026-11-20', new Date(2026, 10, 17, 15)), 3);
  assert.equal(daysUntil('2026-11-16', new Date(2026, 10, 17, 15)), -1);
  assert.equal(daysUntil('', new Date()), null);
});

test('the table shows what there is, and keeps what ran out apart', () => {
  const base = { img: '', unit: 'unit', storage: 'fridge', market: [], diet: [], taste: [], base: false, notes: '', active: true };
  const items = [
    { ...base, id: 'egg', name: 'Huevo', kind: 'ingredient', cat: 'protein', low: 5 },
    { ...base, id: 'onion', name: 'Cebolla', kind: 'ingredient', cat: 'vegetable', low: 1 },
    { ...base, id: 'lemon', name: 'Limón', kind: 'ingredient', cat: 'dressing', low: 1, storage: '' },
    { ...base, id: 'never', name: 'Lata de lentejas', kind: 'ingredient', cat: 'legume', low: 0 },
    { ...base, id: 'old', name: 'Archivado', kind: 'ingredient', cat: 'other', low: 0, active: false },
    { ...base, id: 'prep', name: 'Lentejas cocidas', kind: 'prep', cat: 'batch', low: 3 },
  ];
  const row = (itemId, quantity, active = true) => ({ itemId, quantity, dueDate: '', notes: '', updatedAt: '', active });
  const inventory = [row('egg', 27), row('onion', 0), row('lemon', 1), row('old', 4), row('prep', 2), row('egg', 99, false)];
  const entries = buildEntries(items, inventory);
  const byId = Object.fromEntries(entries.map(entry => [entry.item.id, entry]));

  assert.equal(entries.length, 5, 'archived items stay off the table');
  assert.equal(byId.egg.quantity, 27, 'inactive rows are ignored');
  assert.deepEqual([byId.onion.out, byId.never.out, byId.egg.out], [true, true, false]);
  assert.deepEqual([byId.lemon.low, byId.egg.low, byId.onion.low], [true, false, false], 'at its minimum is low; gone is not "low"');
  assert.equal(byId.prep.low, false, 'preparations are never bought');

  const storage = { order: ['fridge'], label: value => value.toUpperCase() };
  const byFamily = buildTable(entries, 'family', storage);
  assert.deepEqual(byFamily.map(group => group.id), ['produce', 'protein', 'prep', OUT_GROUP]);
  assert.deepEqual(byFamily.at(-1).entries.map(entry => entry.item.id).sort(), ['never', 'onion']);

  const byPlace = buildTable(entries, 'storage', storage);
  assert.deepEqual(byPlace.map(group => group.label), ['FRIDGE', 'Sin lugar', 'Se terminó']);
});
