/** **What is said of a move**: the author's words, or English, and the item's name. */

/** Each message's attribute and its default. `{item}`, `{position}` and `{count}` are filled in; an empty attribute says nothing. */
export const WORDS = {
  'lifted-message': '{item} lifted, {position} of {count}. Up and Down move it, Space drops it, Escape puts it back.',
  'moved-message': '{item}, {position} of {count}.',
  'dropped-message': '{item} dropped, {position} of {count}.',
  'canceled-message': '{item} put back, {position} of {count}.',
} as const;

export type Message = keyof typeof WORDS;

/** One pass, so a name that itself holds "{count}" is said as it is. */
export const fill = (text: string, item: string, position: number, count: number): string =>
  text.replace(/\{(item|position|count)\}/g, (_, name: string) => (name === 'item' ? item : String(name === 'position' ? position : count)));

/** Not part of an item's name: its controls, and what is not read out. */
const SKIPPED = 'button,select,textarea,script,style,template,[hidden],[aria-hidden="true"]';

const textOf = (node: Node): string => {
  if (node.nodeType === 3) return node.nodeValue ?? '';
  if (node.nodeType !== 1 || (node as Element).matches(SKIPPED)) return '';
  let out = '';
  for (const child of node.childNodes) out += ` ${textOf(child)}`;
  return out;
};

/** An item's name: its `data-vera-label`, else its own text without its controls', else its handle's name ("Move Milk"). */
export const nameOf = (item: Element, control: Element): string => {
  const text = item.getAttribute('data-vera-label') ?? textOf(item);
  return (text.trim() || control.getAttribute('aria-label') || (control.textContent ?? '')).replace(/\s+/g, ' ').trim();
};
