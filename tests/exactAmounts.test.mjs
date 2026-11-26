import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardView, countsInPieces, typedShown, typedStored, typedView, wholeIfHair } from '../src/domain/measures.ts';
import { buildEditFormValues, buildSaveItemPayload, retypedAmount, typedInPieces } from '../src/screens/itemFormModel.ts';

// Sprint 13, item 1: an amount is exact and never ends in 3 (Ángela, 24/11). What is measured one at a time, in units,
// portions or cloves, is typed in whole pieces wherever an amount is typed: the card, the form and «Lo comprado». A
// package of 6 cannot be typed in exact quarters: 4 buns were saved as 0,666 × 6 = 3,996.

const measured = (id, unit, container, content, low = 0) => ({
  id, name: id, kind: 'ingredient', cat: 'other', track: 'measure', unit, container, content, low, market: [], storage: '', diet: [], notes: '', active: true,
});
const BUNS = measured('hot_dog_buns', 'unit', 'package', 6);
const RICE = measured('rice', 'portion', 'big glass flask', 4, 2);
const GARLIC = measured('garlic', 'clove', 'head', 10, 1);
const PASTA = measured('pasta', 'g', 'package', 500, 500);
const stockOf = (itemId, quantity) => ({ itemId, quantity, dueDate: '', updatedAt: '', active: true, state: '' });

test('units, portions and cloves go one at a time; grams and millilitres in containers, a quarter at a time', () => {
  for (const food of [BUNS, RICE, GARLIC]) {
    assert.equal(countsInPieces(food), true, food.id);
    assert.deepEqual(typedView(food), { unit: food.unit, step: 1, scale: 1 }, food.id);
    assert.deepEqual(cardView(food), typedView(food), `${food.id}: the card types as everywhere else`);
  }
  assert.equal(countsInPieces(PASTA), false);
  assert.deepEqual(typedView(PASTA), { unit: 'package', step: 0.25, scale: 500 });
  assert.equal(countsInPieces({ ...BUNS, content: null }), false, 'without a container size it is counted, not measured');
});

test('one rule for a hair: a thousandth of a container, or a hundredth at least; a real half or third stays', () => {
  assert.equal(wholeIfHair(3.996, 6), 4);
  assert.equal(wholeIfHair(10.002, 6), 10);
  assert.equal(wholeIfHair(62.5, 50), 62.5);
  assert.equal(wholeIfHair(5.333, 4), 5.333, 'a third of a jar of rice');
  assert.equal(wholeIfHair(62.97, 50), 63, 'a thousandth of 50 portions is 0,05');
  assert.equal(wholeIfHair(2.667, 6), 2.667, 'a real third of a sausage, from cooking 1 of 3 portions, is not a hair');
});

test('what shows and what is saved: pieces as they are, grams through their containers', () => {
  assert.equal(typedShown(BUNS, 3.996), 4);
  assert.equal(typedStored(BUNS, 4), 4);
  assert.equal(typedShown(PASTA, 1190), 2.38);
  assert.equal(typedStored(PASTA, 2.5), 1250);
});

test('the form types the buns in units: 3,996 opens as 4, left alone it sends nothing, and 5 saves 5', () => {
  const opened = () => buildEditFormValues(BUNS, stockOf('hot_dog_buns', 3.996), []);
  const edit = changes => buildSaveItemPayload({ ...opened(), ...changes }, { originalId: 'hot_dog_buns', baseline: opened() });
  assert.equal(opened().inventoryQuantity, '4');
  assert.equal(edit({}), null);
  assert.deepEqual(edit({ inventoryQuantity: '5' }), { originalId: 'hot_dog_buns', stock: { quantity: 5 } });
  assert.deepEqual(edit({ low: '2' }), { originalId: 'hot_dog_buns', item: { low: 2 } }, 'the minimum also in units');
  assert.deepEqual(edit({ content: '8' }), { originalId: 'hot_dog_buns', item: { content: 8 } }, 'a bigger package does not change how many buns there are');
});

test('switching between pieces and containers keeps what an amount means', () => {
  assert.equal(typedInPieces({ kind: 'ingredient', track: 'measure', unit: 'unit' }), true);
  assert.equal(typedInPieces({ kind: 'ingredient', track: 'measure', unit: 'g' }), false);
  assert.equal(typedInPieces({ kind: 'ingredient', track: 'count', unit: 'portion' }), false, 'counted goes in its unit, as always');
  assert.equal(retypedAmount('4', 6, false), '0,667', '4 buns are 0,667 packages');
  assert.equal(retypedAmount('0,667', 6, true), '4', 'and back, without the hair');
  assert.equal(retypedAmount('4', null, false), '4', 'no container size: as typed');
  assert.equal(retypedAmount('cuatro', 6, false), 'cuatro');
});

test('a form switched from containers to pieces saves what it typed, which is what it had', () => {
  // Opened in packages of 500 (2,38 and a minimum of 1); switched to pieces, both are retyped in the measure, as the
  // form does: nothing but the measure changes.
  const pasta = buildEditFormValues(PASTA, stockOf('pasta', 1190), []);
  const switched = { ...pasta, unit: 'unit', inventoryQuantity: retypedAmount(pasta.inventoryQuantity, 500, true), low: retypedAmount(pasta.low, 500, true) };
  assert.deepEqual([switched.inventoryQuantity, switched.low], ['1190', '500']);
  assert.deepEqual(buildSaveItemPayload(switched, { originalId: 'pasta', baseline: pasta }), { originalId: 'pasta', item: { unit: 'unit' } });
});
