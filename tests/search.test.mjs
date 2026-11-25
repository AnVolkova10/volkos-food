import assert from 'node:assert/strict';
import { test } from 'node:test';
import { foodSearchText, nameHas, searchNeedle } from '../src/utils/text.ts';

// Sprint 10: a food is found by its name or by its id, with the id's _ read as spaces (Ángela, 25/11).

const SOY_SAUCE = { id: 'soy_sauce', name: 'Salsa de soja' };
const PAN = { id: 'frying_pan', name: 'Sartén' };
const BREAD = { id: 'hot_dog_bun', name: 'Pan de pancho' };
const finds = (food, query) => foodSearchText(food).includes(searchNeedle(query));

test('the id finds a food, its words with or without the _', () => {
  assert.ok(finds(SOY_SAUCE, 'soy'));
  assert.ok(finds(SOY_SAUCE, 'soy sauce'));
  assert.ok(finds(SOY_SAUCE, 'Soy_Sauce'));
  assert.ok(finds(SOY_SAUCE, 'salsa de SOJA'), 'and the name, as always');
  assert.ok(!finds(SOY_SAUCE, 'sauce soy'));
});

test('accents and capitals do not matter, and more words can go along', () => {
  assert.ok(finds(PAN, 'sarten'));
  assert.ok(foodSearchText(PAN, 'cookware').includes(searchNeedle('cookware')));
});

test('what has the words in its name comes before what has them only in its id', () => {
  const needle = searchNeedle('pan');
  assert.ok(finds(PAN, 'pan') && finds(BREAD, 'pan'));
  assert.deepEqual([PAN, BREAD].sort((a, b) => Number(!nameHas(a, needle)) - Number(!nameHas(b, needle))).map(food => food.name), ['Pan de pancho', 'Sartén']);
});
