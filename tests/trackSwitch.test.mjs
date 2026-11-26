import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_FORM_VALUES, trackFields } from '../src/screens/itemFormModel.ts';

// Switching how a food is followed in its form brings a unit and a container that fit. Since «unidades» is also a
// measure (Sprint 13), counted in units must not carry over: a new food starts counted in units, and «Se mide» has to
// start it in grams, as before.

test('a new food switched to «Se mide» starts in grams, in a package', () => {
  assert.deepEqual(trackFields(INITIAL_FORM_VALUES, 'measure'), { track: 'measure', unit: 'g', container: 'package' });
});

test('what still fits stays: portions, grams of an old food, and a container that is a container', () => {
  assert.equal(trackFields({ ...INITIAL_FORM_VALUES, unit: 'portion' }, 'measure').unit, 'portion');
  assert.equal(trackFields({ ...INITIAL_FORM_VALUES, unit: 'g' }, 'measure').unit, 'g');
  assert.equal(trackFields({ ...INITIAL_FORM_VALUES, container: 'small flask' }, 'measure').container, 'small flask');
});

test('measured in units and back to counted keeps the units; to «Por estado», a can stays its can', () => {
  const buns = { ...INITIAL_FORM_VALUES, track: 'measure', unit: 'unit', container: 'package', content: '6' };
  assert.deepEqual(trackFields(buns, 'count'), { track: 'count', unit: 'unit', container: '' });
  assert.deepEqual(trackFields({ ...buns, container: 'can' }, 'state'), { track: 'state', container: 'can' });
  assert.deepEqual(trackFields({ ...buns, container: 'package' }, 'state'), { track: 'state', container: '' });
  assert.deepEqual(trackFields(buns, 'measure'), {}, 'the same way: nothing changes');
});
