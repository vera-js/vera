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

/** Whether a node is one of these words. */
export const isWords = (node: Node): boolean => node.nodeType === 1 && (node as Element).matches('span[data-vera-part="cut"],span[data-vera-part="picked"]');

/** An event's name without them: by what they say and not by their place, since a framework may put its own after them. */
export const ownName = (item: HTMLElement): string => {
  let text = nameOf(item, item);
  if (item.hasAttribute('data-vera-label')) return text;
  for (const { textContent } of [...item.children].filter(isWords)) {
    const at = text.lastIndexOf(textContent ?? '');
    if (at !== -1) text = text.slice(0, at) + text.slice(at + (textContent ?? '').length);
  }
  return text.replace(/s+/g, ' ').trim();
};
