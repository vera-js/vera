/** **What a page asks of a served tree**, by the tag's methods or `./plain`'s functions. */
import type { Wired } from '../types.js';
import { expanded, openable } from './items.js';
import { moveItems } from './move.js';

/** Opens or closes a branch; answers whether it is as asked. */
export const expandItem = (wired: Wired | undefined, item: Element, open: boolean): boolean => {
  if (wired?.toggle === undefined || item === wired.tree || !wired.tree.contains(item) || openable(item) === null) return false;
  wired.toggle(item, open, 'script');
  return expanded(item) === open;
};
/** With no `before` it is the branch that is meant: they go to its end, and one that is in it already stays where it is. */
export const moveInto = (wired: Wired | undefined, items: Iterable<Element>, to: Element | null, before?: Element | null): boolean =>
  wired !== undefined && moveItems(wired, [...items], { to, before: before ?? null, stays: before === undefined, placed: !!before }, 'script');
