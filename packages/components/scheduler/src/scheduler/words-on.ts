/** **What an event says of itself**, beside an attribute for the eye: a list's item has no state for it. In words of ours, its last, read with the event. */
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

/** An event's text without them. */
export const withoutWords = (item: HTMLElement, text: string): string => {
  const ours = [...item.children].filter(isWords).reduce((sum, { textContent }) => sum + (textContent ?? '').length, 0);
  return text.slice(0, ours === 0 ? undefined : -ours).trim();
};
