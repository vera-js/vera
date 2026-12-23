/**
 * **`filter(text)`: the tree shows the items whose label holds the text, the branches around them, open, and everything in
 * a branch that matches by its own name, as open as it was.** It hides by
 * the `hidden` attribute on the author's `<li>`, opens by `aria-expanded` and the group's `hidden`, and remembers each, so
 * an empty text, or the element going, gives back what was there. An item the author hid is the author's: it is neither
 * compared nor shown. No `treetoggle` is fired for what a filter opens and closes: nobody opened it, and it closes again.
 */
import { languageOf } from '@verajs/components-utils';
import type { Wired } from '../types.js';
import { expanded, focusNear, nameOf, openable, put } from './items.js';

/** Opens a branch (`null`) or closes it with the `hidden` its group had. */
const setOpen = (item: Element, group: Element, hidden: string | null): void => {
  if (expanded(item) === (hidden === null) && group.getAttribute('hidden') === hidden) return;
  item.setAttribute('aria-expanded', String(hidden === null));
  if (hidden === null) group.removeAttribute('hidden');
  else group.setAttribute('hidden', hidden);
};

/** Gives back what the filter wrote: on everything, or only on what has `left` the tree. */
const giveBack = ({ tree, sifted }: Wired, left: boolean): void => {
  if (sifted === null) return;
  for (const item of sifted.hid)
    if (!left || !tree.contains(item)) {
      sifted.hid.delete(item);
      if (item.getAttribute('hidden') === '') item.removeAttribute('hidden');
    }
  for (const [item, hidden] of sifted.was)
    if (!left || !tree.contains(item)) {
      sifted.was.delete(item);
      const group = openable(item);
      if (group !== null) setOpen(item, group, hidden);
    }
};

/** The tree's own `tabindex`, written while no item was shown, goes. */
const unpark = (wired: Wired): void => {
  if (wired.parked && wired.tree.getAttribute('tabindex') === '-1') wired.tree.removeAttribute('tabindex');
  wired.parked = false;
};

/** Ends the filter's writes, not its text: the element's effect may run again with the same one. */
export const unsift = (wired: Wired): void => {
  giveBack(wired, false);
  wired.sifted = null;
  /** Only where the element went: an effect that runs again may still have the focus parked here. */
  if (!wired.tree.isConnected) unpark(wired);
};

/**
 * One pass over the tree for the text the filter has. `fresh` is a new text, which decides every branch again; after a
 * change to the items only a branch that matches for the first time is opened.
 *
 * @return How many items match: the branches around them, and what a matching branch shows with it, are not counted
 */
export const sift = (wired: Wired, fresh: boolean): number => {
  const { host, tree } = wired;
  giveBack(wired, true);
  const { hid, was, opened } = (wired.sifted ??= { hid: new Set(), was: new Map(), opened: new Set() });
  if (fresh) opened.clear();
  const language = /*@__NOINLINE__*/ languageOf(host);
  /** Composed, since one file system writes an accent as a letter of its own and a keyboard does not. */
  const plain = (text: string): string => text.normalize().toLocaleLowerCase(language);
  const needle = plain(wired.text);
  let matched = 0;
  /** `all`: a branch around the list matches by its name. Answers whether a match is in it. */
  const walk = (list: Element, all: boolean): boolean => {
    let found = false;
    const shown: Element[] = [];
    for (const item of list.children) {
      if (item.localName !== 'li' || (item.hasAttribute('hidden') && !hid.has(item))) continue;
      const group = openable(item);
      const matches = plain(nameOf(item)).includes(needle);
      if (matches) matched++;
      const inside = group !== null && walk(group, all || matches);
      const holds = matches || inside || item === wired.kept;
      if (holds) found = true;
      if (holds || all) {
        shown.push(item);
        if (hid.delete(item)) item.removeAttribute('hidden');
      } else {
        hid.add(item);
        item.setAttribute('hidden', '');
      }
      if (group === null) {
        /** Emptied since: what comes into it later is in an open branch, and not in the one it was. */
        was.delete(item);
        opened.delete(item);
        continue;
      }
      /** By `aria-expanded`: an item added a moment ago is not wired yet, and its group is not hidden yet. */
      if (!was.has(item)) was.set(item, item.getAttribute('aria-expanded') === 'false' ? (group.getAttribute('hidden') ?? '') : null);
      if (!inside) {
        if (fresh) setOpen(item, group, was.get(item) ?? null);
      } else if (!opened.has(item)) {
        opened.add(item);
        setOpen(item, group, null);
      }
    }
    for (let index = 0; index < shown.length; index++) {
      put(shown[index], 'aria-posinset', String(index + 1));
      put(shown[index], 'aria-setsize', String(shown.length));
    }
    return found;
  };
  walk(tree, false);
  return matched;
};

/** Where focus is: read before an item is hidden, since an engine may take it off one that is. */
const activeIn = ({ tree }: Wired): Element | null => (tree.getRootNode() as Document).activeElement ?? null;

/** After the shown items changed: the one tab stop, and focus that is on none of them. */
export const settleFocus = (wired: Wired, active = activeIn(wired)): void => {
  const { tree } = wired;
  wired.roving?.refresh();
  const item = active === tree ? (wired.parked ? tree : null) : active !== null && tree.contains(active) ? active.closest('li') : null;
  const list = wired.visible();
  if (item !== null && !list.includes(item as HTMLElement)) focusNear(wired, item);
  if (list.length > 0) unpark(wired);
};

/** The host's `filter(text)`. */
export const filterTree = (wired: Wired, text: string): number => {
  wired.field?.leave();
  wired.kept = null;
  wired.text = text;
  const active = activeIn(wired);
  let matched = 0;
  if (text !== '') matched = sift(wired, true);
  else if (wired.sifted !== null) {
    unsift(wired);
    wired.wire(wired.tree, 1);
  }
  settleFocus(wired, active);
  return matched;
};
