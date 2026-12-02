/**
 * **The author's markup, read**: an item's label, group and name, which items a user can reach, and where focus goes when
 * its item is one of them no more. It writes nothing but focus, and the tab stop a tree with no shown item needs.
 */
import { flatText } from '@verajs/shared-utils';
import type { Wired } from '../types.js';

const LIST = /^(ul|ol)$/;
/** An item's own label: its first child element that is not a list. */
export const labelOf = (item: Element): Element | null => {
  for (const child of item.children) if (!LIST.test(child.localName)) return child;
  return null;
};
/** An item's own group: its first child list. */
export const groupOf = (item: Element): Element | null => {
  for (const child of item.children) if (LIST.test(child.localName)) return child;
  return null;
};
export const expanded = (item: Element): boolean => item.getAttribute('aria-expanded') === 'true';

/**
 * The text node a label's name is written in: its only text that is not blank, outside an `<svg>` and outside what is
 * `aria-hidden`. `null` where there is none or more than one, since a new name could not be put back into two.
 */
export const nameNodeOf = (label: Element): Text | null => {
  /** 4: NodeFilter.SHOW_TEXT, as a number, so no window's class is read. */
  const walker = label.ownerDocument.createTreeWalker(label, 4);
  let found: Text | null = null;
  for (let text = walker.nextNode() as Text | null; text !== null; text = walker.nextNode() as Text | null) {
    const icon = (text.parentNode as Element).closest('svg,[aria-hidden="true"]');
    if (text.data.trim() === '' || (icon !== null && label.contains(icon))) continue;
    if (found !== null) return null;
    found = text;
  }
  return found;
};

/** Whether neither the item nor anything around it, up to the tree, is `hidden`. */
export const isShown = (tree: Element, item: Element): boolean => {
  for (let at: Element | null = item; at !== null && at !== tree; at = at.parentElement) if (at.hasAttribute('hidden')) return false;
  return true;
};

/** The items a user can reach now: outside every closed branch, and not hidden. */
export const reachable = ({ tree, visible }: Wired): HTMLElement[] => visible().filter((item) => isShown(tree, item));

/**
 * Focus on `item`, or where it cannot be reached on the branch around it that can, else on the next item that can, else
 * on the last. A filter that shows nothing leaves no item: the tree itself then holds it, so it is never on the body.
 */
export const focusNear = (wired: Wired, item: Element): void => {
  const { tree } = wired;
  const list = reachable(wired);
  let to: Element | undefined;
  for (let at: Element | null = item; to === undefined && at !== null && at !== tree; at = at.parentElement) to = list.find((other) => other === at);
  /** 4: Node.DOCUMENT_POSITION_FOLLOWING. */
  to ??= list.find((other) => item.compareDocumentPosition(other) & 4) ?? list[list.length - 1];
  if (to !== undefined) wired.roving?.focus(to);
  else if (wired.text !== '') {
    if (!tree.hasAttribute('tabindex')) {
      tree.setAttribute('tabindex', '-1');
      wired.parked = true;
    }
    tree.focus();
  }
};
