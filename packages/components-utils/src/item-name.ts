/** **The name of an item in a list, as it is said when the item is moved.** */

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
