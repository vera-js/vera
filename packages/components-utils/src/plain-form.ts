import { quoted } from '@verajs/shared-utils';

/**
 * **What the plain form of a component is made of**: its behavior on an element the author writes, found by a mark, with no tag of ours (`./plain`).
 *
 * A tag is told when it enters the page. A marked element is not, and an observer over the document would make every other write and insertion of the page pay.
 * So where one has to be told, its mark carries an empty animation, whose `animationstart` the root hears: only a marked element pays, and one that is hidden is
 * told when it is shown. (docs/BROWSER-LEDGER.md, "A `::after` with an animation".)
 */

/** Listens in `root` for `types`, captured, so ahead of the page's own listeners. Once, whichever copy of the package asks (`key`, a `_$…$` name on the root): true the first time. */
export const listenIn = (root: Document | ShadowRoot, key: string, types: readonly string[], on: (event: Event) => void): boolean => {
  const held = root as unknown as Record<string, unknown>;
  if (held[key]) return false;
  held[key] = true;
  for (const type of types) root.addEventListener(type, on, true);
  return true;
};

/**
 * Hears `type` on the window, for as long as `root` lives: the window outlives a shadow root, and holds it weakly. `on` is given the root, and must not close over it.
 */
export const listenAbove = <T extends Event>(root: Document | ShadowRoot, type: string, on: (root: Document | ShadowRoot, event: T) => void): void => {
  const win = (root.ownerDocument ?? (root as Document)).defaultView;
  const held = new WeakRef(root);
  const heard = (event: Event): void => {
    const at = held.deref();
    if (at === undefined) win!.removeEventListener(type, heard);
    else on(at, event as T);
  };
  win?.addEventListener(type, heard);
};

/**
 * **Development: `look` at each `subject` in `root`**, now and a task after the page changes one of `names`, its text or what is in it, so a framework that
 * fills an element in its own effect has run. A page that is built has none of this, and no observer.
 */
export const watchMarked = (root: Document | ShadowRoot, subject: string, names: readonly string[], look: (element: Element) => void): void => {
  const win = (root.ownerDocument ?? (root as Document)).defaultView as (Window & typeof globalThis) | null;
  if (win === null || typeof win.MutationObserver !== 'function') return;
  let timer = 0;
  const later = (): void => {
    timer ||= win.setTimeout(() => {
      timer = 0;
      for (const element of root.querySelectorAll(subject)) look(element);
    }, 0);
  };
  new win.MutationObserver(later).observe(root, { childList: true, characterData: true, subtree: true, attributeFilter: [...names] });
  later();
};

/**
 * Development: the start tag to write in place of a tag of ours, `host` around `control`: the author's element with `mark`, and each attribute of `names` the host
 * has, under its name on the element. Their words are the page's own, so they are quoted.
 */
export const plainStart = (host: Element, control: Element, mark: string, names: readonly (readonly [string, string])[]): string => {
  const type = control.localName === 'input' ? [`type=${quoted(control.getAttribute('type') ?? 'text')}`] : [];
  const words = names.flatMap(([from, to]) => {
    const value = host.getAttribute(from);
    return value === null ? [] : [value === '' ? to : `${to}=${quoted(value)}`];
  });
  return `<${[control.localName, ...type, mark, ...words].join(' ')}>`;
};

/** Development: true when `text` is not what was last kept on `element` under `key`, so a second look says only what is new. */
export const isNews = (element: Element, key: string, text: string): boolean => {
  const held = element as unknown as Record<string, unknown>;
  if (held[key] === text) return false;
  held[key] = text;
  return true;
};
