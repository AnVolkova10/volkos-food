import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysUntil, toDateInput } from '../src/utils/dates.ts';
import { artworkFor, drawnOr, familyOf, guessByName } from '../src/utils/foodArtwork.ts';
import { editableQuantity, formatQuantity, parseQuantity, quantityBadge, roundQuantity, stackOf } from '../src/utils/quantity.ts';
import { badgeFor, formatMeasure, formatStock, splitRunningOut, stackFor, stockStatus, stockView, storedFromShown, toShown, toStored, trackOf } from '../src/domain/measures.ts';
import { buildEntries, buildTable, OUT_GROUP } from '../src/utils/tableModel.ts';

const amount = quantity => ({ quantity });

test('something at 0 se terminó; it never queda poco', () => {
  const food = { kind: 'ingredient', low: 2 };
  assert.equal(stockStatus(food, amount(0)), 'out');
  assert.equal(stockStatus(food, amount(0.0000001)), 'out', 'float noise counts as nothing');
  assert.equal(stockStatus(food, amount(-1)), 'out');
  assert.equal(stockStatus(food, amount(NaN)), 'out');
  assert.equal(stockStatus(food, null), 'out', 'no stock row');
  assert.equal(stockStatus(food, amount(2)), 'low', 'at its minimum');
  assert.equal(stockStatus(food, amount(2.5)), 'ok');
  assert.equal(stockStatus({ kind: 'ingredient', low: 0 }, amount(0.3)), 'ok', 'no minimum, never low');
  assert.equal(stockStatus({ kind: 'prep', low: 5 }, amount(1)), 'ok', 'preparations are not bought');
  assert.equal(stockStatus({ kind: 'prep', low: 5 }, amount(0)), 'out');

  const warnings = [{ name: 'Huevo', status: 'out' }, { name: 'Leche', status: 'low' }, { name: 'Ajo', status: 'out' }, { name: 'Sal', status: 'ok' }];
  const { gone, low } = splitRunningOut(warnings);
  assert.deepEqual(gone.map(item => item.name), ['Huevo', 'Ajo']);
  assert.deepEqual(low.map(item => item.name), ['Leche']);
});

test('what goes by state says it itself; a row from before says it by its amount', () => {
  const salt = { kind: 'ingredient', low: 40, track: 'state' };
  assert.equal(stockStatus(salt, { quantity: 1300, state: 'low' }), 'low', 'the state wins over any number');
  assert.equal(stockStatus(salt, { quantity: 0, state: 'ok' }), 'ok');
  assert.equal(stockStatus(salt, { quantity: 1300, state: 'out' }), 'out');
  assert.equal(stockStatus(salt, { quantity: 1300, state: '' }), 'ok', 'no state yet: there is some');
  assert.equal(stockStatus(salt, { quantity: 0, state: '' }), 'out');
  assert.equal(stockStatus(salt, null), 'out');
  assert.equal(trackOf({ kind: 'tool', track: 'state', content: null }), 'count', 'a tool is there or not');
  assert.equal(trackOf({ kind: 'ingredient', track: 'measure', content: null }), 'count', 'measured without a container size: counted');
  assert.equal(trackOf({ kind: 'ingredient', track: '', content: null }), 'count');
});

test('a measured food is stored in its measure and shown in containers, a quarter at a time', () => {
  const pasta = { kind: 'ingredient', track: 'measure', unit: 'g', container: 'package', content: 500, low: 500 };
  assert.deepEqual(stockView(pasta), { unit: 'package', step: 0.25, scale: 500 });
  assert.equal(toShown(pasta, 1200), 2.4);
  assert.equal(toStored(pasta, 2.4), 1200, 'typing 2,4 packages saves 1200 g');
  assert.equal(formatStock(pasta, amount(1200)), '2,4 paquetes');
  assert.equal(formatMeasure(pasta, 1200), '1,2 kg');
  assert.deepEqual(stackFor(pasta, amount(1200)), { copies: 3, fill: 0.4 });
  assert.equal(badgeFor(pasta, amount(1200)), '2,4');
  assert.equal(stockStatus(pasta, amount(500)), 'low', 'the minimum is in grams too');

  // 14 of 15 portions show as 0,933 of a jar: opening and closing the card compares what it shows, and saves nothing.
  const cereal = { kind: 'ingredient', track: 'measure', unit: 'portion', container: 'big glass flask', content: 15, low: 0 };
  const shown = toShown(cereal, 14);
  assert.equal(shown, 0.933);
  assert.equal(storedFromShown(shown, 15, { shown, stored: 14, content: 15 }), 14, 'left as it was: the exact amount');
  assert.equal(storedFromShown(1, 15, { shown, stored: 14, content: 15 }), 15, 'changed: what it shows');
  // A new container size keeps what is seen: 1,4 jars of 4 portions become 1,4 jars of 5, and the minimum follows.
  assert.equal(storedFromShown(1.4, 5, { shown: 1.4, stored: 5.6, content: 4 }), 7);
  assert.equal(storedFromShown(0.5, 5, { shown: 0.5, stored: 2, content: 4 }), 2.5);
});

test('what goes by state is drawn whole, a little when it runs low, and with no number', () => {
  const salt = { kind: 'ingredient', track: 'state', unit: 'g', container: '', content: null, low: 0 };
  assert.deepEqual(stackFor(salt, { quantity: 1300, state: 'ok' }), { copies: 1, fill: 1 });
  assert.deepEqual(stackFor(salt, { quantity: 1300, state: 'low' }), { copies: 1, fill: 0.35 });
  assert.deepEqual(stackFor(salt, { quantity: 1300, state: 'out' }), { copies: 0, fill: 0 });
  assert.equal(badgeFor(salt, { quantity: 1300, state: 'ok' }), '');
  assert.equal(formatStock(salt, { quantity: 1300, state: 'low' }), 'queda poco');
  // Counted foods are drawn in pieces whatever their unit; foods saved before Sprint 4 keep the old list of units.
  const rolls = { kind: 'supply', track: 'count', unit: 'roll', container: '', content: null, low: 0.25 };
  assert.deepEqual(stackFor(rolls, amount(1.9)), { copies: 2, fill: 0.9 });
  assert.equal(formatStock(rolls, amount(1.9)), '1,9 rollos');
  const old = { kind: 'ingredient', track: '', unit: 'g', container: '', content: null, low: 0 };
  assert.deepEqual(stackFor(old, amount(1300)), { copies: 1, fill: 1 });
  assert.equal(badgeFor(old, amount(1300)), '1,3 kg');
});

test('a food\'s drawing comes from its id, never from its name', () => {
  assert.equal(artworkFor('egg').key, 'egg');
  assert.equal(artworkFor('red_onion').key, 'red_onion');
  assert.notEqual(artworkFor('textured_soy_chunks').index, artworkFor('textured_soy_mince').index);
  assert.notEqual(artworkFor('oil').index, artworkFor('olive_oil').index, 'each food has its own');
  assert.equal(artworkFor('not_drawn_yet'), null);
  assert.equal(artworkFor('pumpkin'), null, 'butternut_squash since 22/11, with a drawing of its own');
  assert.ok(artworkFor('orange') && artworkFor(drawnOr('recipe_book', 'frying_pan')), 'the icons of the menu');
});

test('a drawing still to come shows the one standing in for it, and itself once it is in the atlas', () => {
  assert.equal(drawnOr('not_drawn_yet', 'egg'), 'egg');
  assert.equal(drawnOr('egg', 'lemon'), 'egg');
});

test('typing a known name suggests its tray: the head noun wins', () => {
  assert.equal(guessByName('Lata de lentejas').key, 'atun');
  assert.equal(guessByName('Cebolla Morada').key, 'cebolla morada');
  assert.equal(guessByName('Cebollas').key, 'cebolla');
  assert.equal(guessByName('Aceite de oliva extra virgen').family, 'sauces');
  assert.equal(guessByName('Salsa picante'), null);
});

test('a food sits in the tray of its category', () => {
  const item = (cat, kind = 'ingredient') => ({ cat, kind });
  assert.equal(familyOf(item('fruit')), 'produce');
  assert.equal(familyOf(item('vegetable')), 'produce');
  assert.equal(familyOf(item('dairy')), 'dairy');
  assert.equal(familyOf(item('preserves')), 'sauces', 'a value from before 25/11 still finds its tray');
  assert.equal(familyOf(item('oil')), 'sauces');
  assert.equal(familyOf(item('nuts')), 'pantry');
  assert.equal(familyOf(item('drink')), 'sweet');
  assert.equal(familyOf(item('desconocida')), 'pantry');
  assert.equal(familyOf(item('cookware', 'tool')), 'tools');
  assert.equal(familyOf(item('batch', 'prep')), 'prep');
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

test('the table shows what there is, and what ran out at the end of its own tray, or apart from Ajustes', () => {
  const base = { unit: 'unit', storage: 'fridge', market: [], diet: [], notes: '', active: true };
  const items = [
    { ...base, id: 'egg', name: 'Huevo', kind: 'ingredient', cat: 'protein', low: 5 },
    { ...base, id: 'onion', name: 'Cebolla', kind: 'ingredient', cat: 'vegetable', low: 1 },
    { ...base, id: 'lemon', name: 'Limón', kind: 'ingredient', cat: 'fruit', low: 1, storage: '' },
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
  const trays = groups => groups.map(group => [group.id, group.entries.map(entry => `${entry.item.id}${entry.out ? ' (se terminó)' : ''}`)]);
  // Sprint 13 (Ángela, 26/11): what ran out stays in its tray, after what there is. A type with everything gone, as the
  // lentils, has a tray of its own now.
  assert.deepEqual(trays(buildTable(entries, 'family', storage)), [
    ['produce', ['lemon', 'onion (se terminó)']],
    ['protein', ['egg']],
    ['pantry', ['never (se terminó)']],
    ['prep', ['prep']],
  ]);
  assert.deepEqual(trays(buildTable(entries, 'storage', storage)), [
    ['storage:fridge', ['prep', 'egg', 'never (se terminó)', 'onion (se terminó)']],
    ['storage:', ['lemon']],
  ]);

  // As before, from Ajustes: all of it together in «Se terminó», last.
  const byFamily = buildTable(entries, 'family', storage, { outTray: true });
  assert.deepEqual(byFamily.map(group => group.id), ['produce', 'protein', 'prep', OUT_GROUP]);
  assert.deepEqual(byFamily.at(-1).entries.map(entry => entry.item.id).sort(), ['never', 'onion']);
  const byPlace = buildTable(entries, 'storage', storage, { outTray: true });
  assert.deepEqual(byPlace.map(group => group.label), ['FRIDGE', 'Sin lugar', 'Se terminó']);
});
