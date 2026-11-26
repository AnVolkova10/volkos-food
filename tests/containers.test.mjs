import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONTAINER_OPTIONS, ITEM_UNIT_OPTIONS, JAR_OPTIONS } from '../src/consts/index.ts';
import { formatQuantity, unitLabel } from '../src/utils/quantity.ts';

// Sprint 13, item 4: new containers (Ángela, 26/11). The long jar of the lemon and pepper seasoning and the capers, the
// small jar of the raisins, a big and a small tupper, and the can for the lentil and pea flours, which go by state.

test('the new ones are there, for what is measured and for what goes by state', () => {
  const values = options => options.map(option => option.value);
  for (const value of ['long flask', 'small flask', 'big tupper', 'small tupper']) {
    assert.ok(values(CONTAINER_OPTIONS).includes(value), `measured: ${value}`);
    assert.ok(values(JAR_OPTIONS).includes(value), `by state: ${value}`);
    assert.ok(values(ITEM_UNIT_OPTIONS).includes(value), `prices: ${value}`);
  }
  assert.ok(values(JAR_OPTIONS).includes('can'), 'a can, for what goes by state');
});

test('every container reads in Spanish, singular and plural: never its key', () => {
  for (const option of [...CONTAINER_OPTIONS, ...JAR_OPTIONS].filter(candidate => candidate.value)) {
    assert.equal(unitLabel(option.value, 1), option.label.toLowerCase(), option.value);
    assert.notEqual(unitLabel(option.value, 2), option.value, option.value);
  }
  assert.equal(formatQuantity(2, 'long flask'), '2 frascos largos');
  assert.equal(formatQuantity(1, 'small flask'), '1 frasco chico');
  assert.equal(formatQuantity(0.5, 'big tupper'), '0,5 tuppers grandes');
  assert.equal(formatQuantity(1, 'small tupper'), '1 tupper chico');
});
