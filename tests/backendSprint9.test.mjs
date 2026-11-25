import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen, loadBackend } from './backend/harness.mjs';

// Sprint 9, backend 23: bitter is a flavour, for the mate (Ángela, 25/11). Nothing else changes.

test('a recipe can taste bitter, and an unknown flavour is still refused without writing', () => {
  const backend = loadBackend({ tabs: kitchen() });
  const saved = backend.post('saveRecipe', { originalId: 'butter_pasta', recipe: { flavor: ['bitter'] } });
  assert.equal(saved.ok, true, JSON.stringify(saved.errors));
  assert.deepEqual(saved.data.recipe.flavor, ['bitter']);
  assert.equal(backend.rows('Recipes').find(row => row.id === 'butter_pasta').flavor, 'bitter');

  backend.clearWrites();
  const refused = backend.post('saveRecipe', { originalId: 'butter_pasta', recipe: { flavor: ['bitter', 'crunchy'] } });
  assert.equal(refused.ok, false);
  assert.equal(refused.errors[0].code, 'invalid_enum');
  assert.match(refused.errors[0].message, /umami o bitter/);
  assert.deepEqual(backend.writes(), []);
});
