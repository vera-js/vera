/**
 * **The author's own element whose text a component keeps** (relative-time, local-time, format-number): found where it
 * was written, its text node rewritten in place, and followed by one observer of the host.
 */

import type { ServedText } from './types.js';

/** The first match in the host, in tree order, not inside another custom element (that one's text is its own). */
const own = <T extends Element>(host: Element, selector: string): T | null => {
  for (const found of host.querySelectorAll<T>(selector)) {
    let at = found.parentElement;
    while (at !== null && at !== host && !at.localName.includes('-')) at = at.parentElement;
    if (at === host) return found;
  }
  return null;
};

/** Holds elements of the author's, so its text is not ours to replace (a page translator's wrappers look the same). */
export const holdsMarkup = (element: Element): boolean => element.firstElementChild !== null;

/**
 * Writes `text` into the text node already there, so a renderer that keeps a reference to it still holds a live node;
 * further text nodes are emptied, never removed. An element holding markup is left as it is.
 */
export const writeText = (element: Element, text: string): void => {
  if (holdsMarkup(element)) return;
  let into: Text | undefined;
  for (const node of element.childNodes)
    if (node.nodeType === 3) {
      const wanted = into === undefined ? text : '';
      into ??= node as Text;
      if ((node as Text).data !== wanted) (node as Text).data = wanted;
    }
  if (into === undefined) element.append(text);
};

/**
 * **Calls `write` with the host's own `selector` element now and after every change to it**: the element arriving or
 * swapped, its text rewritten by the page, and the attributes in `heard`, on it or on the host. Our own writes are taken
 * back out of the observer, so a write never answers itself. `warn` (development) runs a task after the last change, so
 * a framework that fills the host in its own effect has run first. Undefined in a document with no window.
 */
export const servingText = <T extends Element>(
  host: Element,
  selector: string,
  heard: string[],
  write: (served: T | null) => void,
  warn?: (served: T | null) => void,
): ServedText | undefined => {
  const win = host.ownerDocument.defaultView;
  if (win === null) return undefined;
  let timer = 0;
  const pass = (): void => {
    write(own<T>(host, selector));
    observer.takeRecords();
  };
  const changed = (): void => {
    pass();
    if (__DEV__ && warn) {
      win.clearTimeout(timer);
      timer = win.setTimeout(() => warn(own<T>(host, selector)), 0);
    }
  };
  const observer = new win.MutationObserver(changed);
  observer.observe(host, { childList: true, characterData: true, subtree: true, attributeFilter: heard });
  changed();
  return {
    pass,
    release: () => {
      observer.disconnect();
      if (__DEV__) win.clearTimeout(timer);
    },
  };
};
