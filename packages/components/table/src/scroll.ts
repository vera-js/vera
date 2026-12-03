/**
 * **The scrolling wrapper, reachable by keyboard only while it scrolls** (`data-vera-table-scroll`, around one table).
 *
 * Chromium and Firefox let Tab reach a scroller that holds no control; WebKit does not. So at each Tab, before the browser
 * moves focus, every wrapper is read once, then written: one that overflows gets `tabindex="0"`, `role="region"` and its
 * table's name, and one that no longer does loses them. Nothing is watched, and nothing runs between two Tabs.
 *
 * Only what this wrote is taken off: `data-vera-scrolls` on the wrapper lists it. A wrapper with a `tabindex` of the author's
 * is the author's, and is left alone.
 */
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';

type Root = Document | ShadowRoot;

/** Lists, on the wrapper, the attributes this wrote there. */
const WROTE = 'data-vera-scrolls';

/** On a document: its adopted roots, held weakly, so a shadow root whose host is gone can go too. A `_$…$` name the minifier leaves alone. */
const ROOTS = '_$veraTableRoots$';
type Holder = { [ROOTS]?: Set<WeakRef<Root>> };

/** The id counter every Vera package on the page shares (`@vera-hooks/labeled` declares it), so two never hand out one id. */
const UID = Symbol.for('vera.uid');

/** The table's own name, as an attribute for the wrapper: its caption's id (given one when it has none), else its ARIA name. */
const nameOf = (table: HTMLTableElement | null): readonly [string, string] | undefined => {
  const caption = table?.caption;
  if (caption != null) {
    if (caption.id === '') {
      const uid = ((globalThis as Record<symbol, unknown>)[UID] ??= { n: 0 }) as { n: number };
      const root = caption.getRootNode() as Root;
      do caption.id = `vu${++uid.n}`;
      while (root.getElementById(caption.id) !== caption);
    }
    return ['aria-labelledby', caption.id];
  }
  for (const name of ['aria-labelledby', 'aria-label']) {
    const value = table?.getAttribute(name);
    if (value) return [name, value];
  }
  return undefined;
};

const open = (box: HTMLElement): void => {
  const wrote: string[] = [];
  const write = (name: string, value: string): void => {
    box.setAttribute(name, value);
    wrote.push(name);
  };
  write('tabindex', '0');
  const named = box.hasAttribute('aria-labelledby') || box.hasAttribute('aria-label');
  const name = named ? undefined : nameOf(box.querySelector('table'));
  if (name !== undefined) write(...name);
  /** A plain `<div>` takes no name, and a region with none is no landmark: the two go together. */
  if (named || name !== undefined) {
    if (!box.hasAttribute('role')) write('role', 'region');
  } else if (__DEV__) warnOnce('table', '[data-vera-table-scroll]', 'table-scroll-unnamed', __DEV__ && PROSE['table-scroll-unnamed'](), box);
  box.setAttribute(WROTE, wrote.join(' '));
};

const fit = (root: Root): void => {
  const boxes = [...root.querySelectorAll<HTMLElement>('[data-vera-table-scroll]')];
  /** All reads, then all writes: one layout however many tables there are. */
  const scrolls = boxes.map((box) => box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight);
  boxes.forEach((box, i) => {
    const wrote = box.getAttribute(WROTE);
    if (scrolls[i] === true) {
      if (wrote === null && !box.hasAttribute('tabindex')) open(box);
    } else if (wrote !== null && root.activeElement !== box) {
      /** Not while it has focus, which it would lose: the next Tab takes them off. */
      for (const name of [...wrote.split(' '), WROTE]) box.removeAttribute(name);
    }
  });
};

const onTab = (event: Event): void => {
  if ((event as KeyboardEvent).key !== 'Tab') return;
  const roots = (event.currentTarget as Holder)[ROOTS]!;
  for (const ref of roots) {
    const root = ref.deref();
    if (root === undefined) roots.delete(ref);
    else fit(root);
  }
};

/** Reads `root`'s wrappers at each Tab in `doc`: one listener per document, since a key pressed elsewhere never reaches a shadow root. */
export const watchTab = (doc: Document, root: Root): void => {
  const holder = doc as Holder;
  if (holder[ROOTS] === undefined) {
    holder[ROOTS] = new Set();
    /** Capture: a page that stops the key still moves focus. */
    doc.addEventListener('keydown', onTab, true);
  }
  holder[ROOTS].add(new WeakRef(root));
};
