/** **What is said of a move**: the author's words, or English, and the item's name. */

/** Each message's attribute and its default. `{item}`, `{position}` and `{count}` are filled in; an empty attribute says nothing. */
export const WORDS = {
  'lifted-message': '{item} lifted, {position} of {count}. Up and Down move it, Space drops it, Escape puts it back.',
  'moved-message': '{item}, {position} of {count}.',
  'dropped-message': '{item} dropped, {position} of {count}.',
  'canceled-message': '{item} put back, {position} of {count}.',
} as const;

/** One pass, so a name that itself holds "{count}" is said as it is. */
export const fill = (text: string, item: string, position: number, count: number): string =>
  text.replace(/\{(item|position|count)\}/g, (_, name: string) => (name === 'item' ? item : String(name === 'position' ? position : count)));
