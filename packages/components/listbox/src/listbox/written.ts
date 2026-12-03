/**
 * **The attributes written on the author's own nodes, and what was there before**, so each is given back when its node
 * leaves the list or the element goes, and never one the page has written since.
 *
 * Not components-utils' `borrow`, on purpose: the list reads the author's own value under ours (`authored`, whether a
 * description may name a row) and lets one go as the page's (`forget`), which `borrow` has no need of anywhere else, and
 * each method there is bytes in every bundle that lends. `only` is a sweep over a whole pass, the shape of a list redrawn.
 */

/** Per attribute: what the author had, and what we wrote over it; null is no attribute. */
type Entry = [theirs: string | null, ours: string | null];

/** What `written` hands back. */
export type Written = {
  /** Writes `value` (null takes the attribute off); undefined gives the author's back. */
  put: (element: Element, name: string, value: string | null | undefined) => void;
  /** The attribute as the author has it, under ours. */
  authored: (element: Element, name: string) => string | null;
  /** Leaves the attribute as it is now, the page's from here on. */
  forget: (element: Element, name: string) => void;
  /** Runs `pass`, then gives back every element it wrote nothing on. */
  only: (pass: () => void) => void;
  /** Gives back everything. */
  release: () => void;
};

export const written = (): Written => {
  const all = new Map<Element, Map<string, Entry>>();
  let touched = new Set<Element>();

  const restore = (element: Element, name: string, [theirs, ours]: Entry): void => {
    /** Changed since: the page's now. */
    if (element.getAttribute(name) !== ours || theirs === ours) return;
    if (theirs === null) element.removeAttribute(name);
    else element.setAttribute(name, theirs);
  };
  const authored = (element: Element, name: string): string | null => {
    const now = element.getAttribute(name);
    const entry = all.get(element)?.get(name);
    return entry !== undefined && entry[1] === now ? entry[0] : now;
  };
  const giveBack = (element: Element): void => {
    const entries = all.get(element);
    all.delete(element);
    for (const [name, entry] of entries ?? []) restore(element, name, entry);
  };

  return {
    authored,
    forget: (element, name) => {
      all.get(element)?.delete(name);
    },
    put: (element, name, value) => {
      const entries = all.get(element);
      const entry = entries?.get(name);
      if (value === undefined) {
        if (entry === undefined) return;
        entries!.delete(name);
        restore(element, name, entry);
        return;
      }
      touched.add(element);
      const now = element.getAttribute(name);
      const next: Entry = [authored(element, name), value];
      if (entries === undefined) all.set(element, new Map([[name, next]]));
      else entries.set(name, next);
      if (now === value) return;
      if (value === null) element.removeAttribute(name);
      else element.setAttribute(name, value);
    },
    only: (pass) => {
      touched = new Set();
      pass();
      for (const element of [...all.keys()]) if (!touched.has(element)) giveBack(element);
    },
    release: () => {
      for (const element of [...all.keys()]) giveBack(element);
    },
  };
};
