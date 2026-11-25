import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardNote, cardShown, cardView, toShown } from '../src/domain/measures.ts';
import { nudge } from '../src/utils/quantity.ts';

// Sprint 10: on its card, what is measured in portions or cloves goes one at a time, and says its containers underneath
// (Ángela, 24/11 and 25/11). The foods and stocks of the sheet on 25/11.

const measured = (id, unit, container, content, stock) => ({ id, kind: 'ingredient', track: 'measure', unit, container, content, low: 0, stock });
const REAL = [
  measured('garlic', 'clove', 'head', 10, 20),
  measured('rice', 'portion', 'big glass flask', 4, 4),
  measured('cereals', 'portion', 'big glass flask', 15, 24),
  measured('chocolate_cereal', 'portion', 'big glass flask', 3, 0),
  measured('popcorn_kernels', 'portion', 'big glass flask', 20, 6),
  measured('coffee', 'portion', 'big glass flask', 50, 62.5),
  measured('yerba_mate', 'portion', 'big glass flask', 10, 69),
  measured('hot_dog_buns', 'portion', 'package', 6, 3.996),
  measured('sausages', 'portion', 'package', 6, 3),
  measured('vegetable_broth', 'portion', 'small box', 12, 12),
  measured('meat_flavored_broth', 'portion', 'small box', 12, 12),
  measured('quick_soup', 'portion', 'box', 5, 9),
  measured('vegan_sausages', 'portion', 'package', 6, 0),
];
const byId = id => REAL.find(food => food.id === id);

test('every food measured in portions or cloves goes one at a time on its card, in its measure', () => {
  for (const food of REAL) assert.deepEqual(cardView(food), { unit: food.unit, step: 1, scale: 1 }, food.id);
});

test('an amount a hair off a whole portion shows as that portion, and a real half stays a half', () => {
  assert.equal(cardShown(byId('hot_dog_buns'), 3.996), 4, '0,666 × 6, typed in packages before');
  assert.equal(cardShown(byId('coffee'), 62.5), 62.5);
  assert.equal(cardShown(byId('coffee'), 62.97), 63, 'a hair is a thousandth of a container: 0,05 for 50 portions');
  assert.equal(cardShown(byId('rice'), 5.332), 5.332, 'a third of a jar is not a hair');
  for (const food of REAL.filter(candidate => Number.isInteger(candidate.stock))) assert.equal(cardShown(food, food.stock), food.stock, food.id);
});

test('the first press rounds a broken number to a whole portion; after that, one at a time', () => {
  const buns = cardShown(byId('hot_dog_buns'), 3.996);
  assert.deepEqual([nudge(buns, 1, -1), nudge(buns, 1, 1)], [3, 5]);
  assert.deepEqual([nudge(62.5, 1, -1), nudge(62.5, 1, 1)], [62, 63]);
  assert.deepEqual([nudge(20, 1, -1), nudge(20, 1, 1)], [19, 21], 'garlic, a clove at a time');
  assert.equal(nudge(0, 1, -1), 0);
});

test('under the amount, its containers: 4 buns are 0,67 packages', () => {
  assert.equal(cardNote(byId('hot_dog_buns'), 4), '0,67 paquetes');
  assert.equal(cardNote(byId('rice'), 4), '1 frasco grande');
  assert.equal(cardNote(byId('garlic'), 20), '2 cabezas');
  assert.equal(cardNote(byId('coffee'), 62.5), '1,25 frascos grandes');
});

test('the rest stays as it was: what is measured in grams goes in containers, a quarter at a time; what is counted, in its unit', () => {
  const butter = measured('butter', 'g', 'package', 200, 250);
  assert.deepEqual(cardView(butter), { unit: 'package', step: 0.25, scale: 200 });
  assert.equal(cardShown(butter, 250), toShown(butter, 250));
  assert.equal(cardNote(butter, 250), '250 g');
  const eggs = { id: 'egg', kind: 'ingredient', track: 'count', unit: 'unit', container: '', content: null, low: 0 };
  assert.deepEqual(cardView(eggs), { unit: 'unit', step: 1, scale: 1 });
  assert.equal(cardShown(eggs, 20), 20);
  assert.equal(cardNote(eggs, 20), '');
});
