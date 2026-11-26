import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finderKindOf, finderView, groupFinder, searchFinder } from '../src/screens/foodFinderModel.ts';

// Sprint 11: the finder of a recipe's ingredients divides the foods by tray or by place, as the mesa does, and shows
// one at a time or all with their titles (Ángela, 25/11).

const food = (id, name, cat, storage, kind = 'ingredient') => ({ id, name, cat, storage, kind });
const ITEMS = [
  food('milk', 'Leche', 'dairy', 'fridge'),
  food('tomato', 'Tomate', 'vegetable', 'fridge'),
  food('garlic', 'Ajo', 'vegetable', 'counter'),
  food('salt', 'Sal', 'seasoning', 'top right counter'),
  food('chickpea_hummus_prep', 'Hummus de garbanzo', 'cooked', 'freezer', 'prep'),
  food('frozen_peas', 'Arvejas congeladas', 'vegetable', 'freezer'),
  food('mystery', 'Misterio', 'vegetable', ''),
  food('frying_pan', 'Sartén', 'cookware', 'drawers', 'tool'),
  food('pot', 'Olla', 'cookware', 'bottom counter', 'tool'),
  food('foil', 'Papel aluminio', 'other', 'drawers', 'supply'),
];
const STORAGE = { order: ['top of the fridge', 'freezer', 'fridge', 'top right counter', 'counter', 'drawers', 'bottom counter'], label: value => `«${value}»` };
const view = state => finderView(ITEMS, { kind: 'food', search: '', division: 'family', group: null, ...state }, STORAGE);
const names = group => group.items.map(item => item.name);

test('foods, utensils and supplies stay apart, as with «Alimentos | Utensilios | Insumos»', () => {
  assert.deepEqual(ITEMS.map(finderKindOf), ['food', 'food', 'food', 'food', 'food', 'food', 'food', 'tool', 'tool', 'supply']);
  assert.deepEqual(names(view({ kind: 'tool' }).groups[0]), ['Olla', 'Sartén']);
  assert.deepEqual(view({ kind: 'tool' }).pills, [], 'utensils are few: no trays to pick from');
  assert.equal(view({ kind: 'supply' }).groups.length, 1);
});

test('by tray, in the order of the mesa, each by name', () => {
  const groups = groupFinder(ITEMS.filter(item => finderKindOf(item) === 'food'), 'family', STORAGE);
  assert.deepEqual(groups.map(group => group.label), ['Frutas y verduras', 'Lácteos', 'Condimentos', 'Preparaciones']);
  assert.deepEqual(names(groups[0]), ['Ajo', 'Arvejas congeladas', 'Misterio', 'Tomate']);
});

test('by place, in the order of the mesa; a food without a place goes last', () => {
  const groups = groupFinder(ITEMS.filter(item => finderKindOf(item) === 'food'), 'storage', STORAGE);
  assert.deepEqual(groups.map(group => group.label), ['«freezer»', '«fridge»', '«top right counter»', '«counter»', 'Sin lugar']);
  assert.deepEqual(names(groups[0]), ['Arvejas congeladas', 'Hummus de garbanzo']);
});

test('«Todo» shows every tray with its title; a pill shows only its own', () => {
  const all = view({});
  assert.equal(all.titled, true);
  assert.equal(all.group, null);
  assert.deepEqual(all.pills.map(pill => pill.label), ['Frutas y verduras', 'Lácteos', 'Condimentos', 'Preparaciones']);
  const dairy = view({ group: 'dairy' });
  assert.equal(dairy.titled, false);
  assert.equal(dairy.group, 'dairy');
  assert.deepEqual(dairy.groups.map(names), [['Leche']]);
  assert.equal(view({ group: 'storage:freezer' }).group, null, 'a pill of the other division counts as «Todo»');
});

test('a search looks everywhere, the ones found by name first, and no pill is on', () => {
  const found = view({ group: 'dairy', search: 'pea' });
  assert.equal(found.group, null);
  assert.equal(found.titled, false);
  assert.deepEqual(names(found.groups[0]), ['Arvejas congeladas', 'Hummus de garbanzo'], 'by id: frozen_peas, chickpea');
  assert.deepEqual(searchFinder(ITEMS, 'sal').map(item => item.name), ['Sal']);
});

test('a name that starts with the search goes before one that only has it: Enter on «limon» takes the lemon', () => {
  const lemons = [food('lemon_and_pepper_seasoning', 'Condimento de limón y pimienta', 'seasoning', 'top right counter'), food('lemon', 'Limón', 'fruit', 'fridge'), food('limoncello', 'Licor', 'drink', 'fridge')];
  assert.deepEqual(searchFinder(lemons, 'limon').map(item => item.name), ['Limón', 'Condimento de limón y pimienta', 'Licor']);
});

test('a search among the foods also finds a utensil or a supply, instead of offering to create it', () => {
  assert.deepEqual(names(view({ search: 'sarten' }).groups[0]), ['Sartén']);
  assert.deepEqual(names(finderView(ITEMS, { kind: 'tool', search: 'papel', division: 'family', group: null }, STORAGE).groups[0]), ['Papel aluminio']);
});
