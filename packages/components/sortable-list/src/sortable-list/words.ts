/** **What is said of a move**: the author's words, or English, and the item's name. */

/** Each message's attribute and its default. `{item}`, `{position}` and `{count}` are filled in; an empty attribute says nothing. */
export const WORDS = {
  'lifted-message': '{item} lifted, {position} of {count}. Up and Down move it, Space drops it, Escape puts it back.',
  'moved-message': '{item}, {position} of {count}.',
  'dropped-message': '{item} dropped, {position} of {count}.',
  'canceled-message': '{item} put back, {position} of {count}.',
} as const;

