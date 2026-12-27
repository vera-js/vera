/** **What an event says of itself**, beside an attribute for the eye: a list's item has no state for it. In words of ours, its last, read with the event. */
import { nameOf } from '@verajs/components-utils';

const part = (name: string): string => `:scope > [data-vera-part="${name}"]`;

export const wordsOn = (item: HTMLElement, name: 'cut' | 'picked', text: string | null): void => {
  if (text === null) {
    item.removeAttribute(`data-vera-${name}`);
    item.querySelector(part(name))?.remove();
    return;
  }
  item.setAttribute(`data-vera-${name}`, '');
  if (item.querySelector(part(name)) !== null) return;
  const node = item.ownerDocument.createElement('span');
  node.setAttribute('data-vera-part', name);
  node.textContent = text;
  item.append(node);
};

/** Whether a node is one of these words. By its tag first: a form of the page's may have a field that stands in for `matches`. */
export const isWords = (node: Node): boolean => (node as Element).localName === 'span' && (node as Element).matches('span[data-vera-part="cut"],span[data-vera-part="picked"]');

/** An event's name without them. Read in a document that runs nothing, where one has some: a copy in the page's own would make its elements anew. */
export const ownName = (item: HTMLElement): string => {
  if (![...item.children].some(isWords)) return nameOf(item, item);
  const copy = item.ownerDocument.implementation.createHTMLDocument('').importNode(item, true);
  for (const each of [...copy.children].filter(isWords)) each.remove();
  return nameOf(copy, copy);
};
