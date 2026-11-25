import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_FILTERS } from '../src/domain/recipeFinder.ts';
import { cleared, LIST_OPTIONS, OPTION_ART, orderHint, pillActive, pillArt, pillText, VEG_ART } from '../src/screens/recipeFilterModel.ts';
import { artworkFor } from '../src/utils/foodArtwork.ts';

// The filter bar of the recipe book (Ángela, 25/11): one pill per filter, a drawing of the table for each option.

test('every option of «Momento», «Ocasión» and «Sabor» has a drawing that is in the atlas, and so has «Veg»', () => {
  for (const [key, options] of Object.entries(LIST_OPTIONS)) {
    for (const option of options) {
      const id = OPTION_ART[key][option.value];
      assert.ok(id, `${key}.${option.value} has no drawing`);
      assert.ok(artworkFor(id), `${key}.${option.value}: ${id} is not in the atlas`);
    }
  }
  assert.ok(artworkFor(VEG_ART));
});

test('a pill says its name while nothing is chosen, and what is chosen once something is', () => {
  const filters = { ...NO_FILTERS, meal: ['dinner', 'lunch'], flavor: ['sour', 'salty', 'spicy'], maxTime: 10, difficulty: [2, 1] };
  assert.equal(pillText('occasion', filters, ['hour']), 'Ocasión');
  assert.equal(pillText('meal', filters, ['hour']), 'Almuerzo · Cena', 'in the order of the options');
  assert.equal(pillText('flavor', filters, ['hour']), 'Salado · Ácido +1');
  assert.equal(pillText('time', filters, ['hour']), 'Hasta 10 min');
  assert.equal(pillText('difficulty', filters, ['hour']), 'Muy fácil · Fácil');
  assert.deepEqual(['order', 'meal', 'occasion', 'veg', 'time'].map(key => pillActive(key, filters)), [false, true, false, false, true]);
});

test('the «Ordenar» pill says the orders that are on', () => {
  assert.equal(pillText('order', NO_FILTERS, ['hour']), 'Según la hora');
  assert.equal(pillText('order', NO_FILTERS, ['easiest', 'hour']), 'Hora · Fáciles');
  assert.equal(pillText('order', NO_FILTERS, []), 'Como en la planilla');
  assert.equal(orderHint('hour', 'aftersnack'), 'Primero lo de la merienda');
});

test('a painted pill carries the drawing of its first chosen option, and «Sacar» empties only its filter', () => {
  const filters = { ...NO_FILTERS, flavor: ['bitter', 'sour'], veg: true };
  assert.equal(pillArt('flavor', filters), 'lemon', 'sour comes before bitter in the list');
  assert.equal(pillArt('meal', filters), null);
  assert.equal(pillArt('veg', filters), VEG_ART);
  assert.equal(pillArt('veg', NO_FILTERS), null, '«Veg» off carries no drawing (Ángela, 25/11)');
  assert.deepEqual(cleared('flavor', filters), { ...filters, flavor: [] });
  assert.deepEqual(cleared('veg', filters), { ...filters, veg: false });
});
