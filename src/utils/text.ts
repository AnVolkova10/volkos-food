export function normalizeText(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// What a food is found by: its name and its id, with the id's _ read as spaces, so «soy» and «soy sauce» find the
// salsa de soja (Ángela, 25/11). More words, like its category, can go along.
export function foodSearchText(food: { name: string; id: string }, ...more: string[]) {
  return normalizeText([food.name, food.id.replace(/_/g, ' '), ...more].join(' '));
}

// A search as typed, ready to look for: no accents, lower case, and _ read as a space, as in the ids.
export function searchNeedle(query: string) {
  return normalizeText(query.replace(/_/g, ' '));
}

// Whether a food's name has what is searched, and not only its id: those come first, so «pan» opens the bread before
// the frying pan.
export function nameHas(food: { name: string }, needle: string) {
  return normalizeText(food.name).includes(needle);
}

// An id as the sheet takes it, from what is being typed: lower case, no accents, and the words joined by a single _.
export function toIdentifier(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s/g, '_').replace(/_{2,}/g, '_');
}

export function capitalize(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed.charAt(0).toLocaleUpperCase('es') + trimmed.slice(1) : value;
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
