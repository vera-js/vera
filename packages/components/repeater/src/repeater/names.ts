/**
 * **The names of a repeater's fields, as arithmetic over segments**: `items[0][name]` is `items`, `0`, `name`. A name belongs to a
 * repeater when its first segment is the same; what stands before the index comes from the repeater's own name, so the rows of one
 * nested in a row follow when that row moves.
 */

/** `items[0][name]` → `['items', '0', 'name']`; null for a name that is not written so. */
export const segments = (name: string): string[] | null => {
  const found = /^([^[\]]+)((?:\[[^[\]]*\])*)$/.exec(name);
  return found === null ? null : [found[1], ...(found[2] === '' ? [] : found[2].slice(1, -1).split(']['))];
};

/**
 * The name of a field, or of a nested repeater, in row `index` of the repeater called `base`; null where it is not this repeater's
 * to count: another list's, or a flat `items[]`, whose order is the document's.
 */
export const nameAt = (name: string, base: string, index: number): string | null => {
  const own = segments(base);
  const parts = segments(name);
  if (own === null || parts === null || parts[0] !== own[0] || parts.length <= own.length || parts[own.length] === '') return null;
  const [first, ...rest] = [...own, String(index), ...parts.slice(own.length + 1)];
  return `${first}${rest.map((part) => `[${part}]`).join('')}`;
};
