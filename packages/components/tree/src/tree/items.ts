/**
 * **The author's markup, read**: an item's label, group and name, which items a user can reach, and where focus goes when
 * its item is one of them no more. It writes nothing but focus, and the tab stop a tree with no shown item needs.
 */
import { flatText } from '@verajs/components-utils';
import type { Wired } from '../types.js';

/**
 * Asked of every item's children at connect, so by name and by sibling. A pattern over `children` made 50 trees of 17 items 2.7 to 5.5 % slower to create on
 * the three engines (2026-12-03, headless on Windows, 80 samples each).
 */
const isList = ({ localName }: Element): boolean => localName === 'ul' || localName === 'ol';
/** An item's own label: its first child element that is not a list. */
export const labelOf = (item: Element): Element | null => {
  for (let child = item.firstElementChild; child !== null; child = child.nextElementSibling) if (!isList(child)) return child;
  return null;
};
/** An item's own group: its first child list. */
export const groupOf = (item: Element): Element | null => {
  for (let child = item.firstElementChild; child !== null; child = child.nextElementSibling) if (isList(child)) return child;
  return null;
};
/** Whether a list has an item. */
export const hasItem = (group: Element): boolean => {
  for (let child = group.firstElementChild; child !== null; child = child.nextElementSibling) if (child.localName === 'li') return true;
  return false;
};
/** Whether there is something in a group to open it for: an item, or the ones a lazy one asks for. */
export const opens = (group: Element): boolean => hasItem(group) || group.hasAttribute('data-vera-lazy');
/**
 * An item's group where the item can be opened and closed. One with nothing in it is a leaf to the user, with no arrow and no `aria-expanded`, and
 * still a branch to put things in, which is what `groupOf` answers.
 */
export const openable = (item: Element): Element | null => {
  const group = groupOf(item);
  return group !== null && opens(group) ? group : null;
};
/** The text of a node, without what is `aria-hidden` in it. */
const spokenIn = (node: Node): string => {
  let text = '';
  for (let child = node.firstChild; child !== null; child = child.nextSibling) {
    if (child.nodeType === 3) text += (child as Text).data;
    else if (child.nodeType === 1 && (child as Element).getAttribute('aria-hidden') !== 'true') text += spokenIn(child);
  }
  return text;
};
/** An item's name, as typing, the filter and the messages have it: its label's text, and not a pointer-only button's or an icon's. */
export const nameOf = (item: Element): string => {
  const label = labelOf(item);
  return label === null ? '' : flatText(spokenIn(label));
};
/**
 * Whether a press on `node` is on a pointer-only button in a label, which is out of the Tab order and unknown to a screen reader: the press is
 * the button's, and not the item's.
 */
export const onButton = (node: Element): boolean => node.closest('button[tabindex="-1"][aria-hidden="true"]') !== null;
/** Whether there are items in it now: false for a leaf, an empty branch and one that is not loaded. */
export const holdsItems = (item: Element): boolean => {
  const group = groupOf(item);
  return group !== null && hasItem(group);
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

/** Whether the item or anything around it, up to the tree, is `hidden`. */
export const isHidden = (tree: Element, item: Element): boolean => {
  for (let at: Element | null = item; at !== null && at !== tree; at = at.parentElement) if (at.hasAttribute('hidden')) return true;
  return false;
};

/**
 * Focus on `item`, or where it cannot be reached on the branch around it that can, else on the next item that can, else
 * on the last. A filter that shows nothing leaves no item: the tree itself then holds it, so it is never on the body.
 */
export const focusNear = (wired: Wired, item: Element): void => {
  const { tree } = wired;
  const list = wired.visible();
  let to: Element | undefined;
  for (let at: Element | null = item; to === undefined && at !== null && at !== tree; at = at.parentElement) to = list.find((other) => other === at);
  // eslint-disable-next-line no-bitwise -- compareDocumentPosition answers in the platform's own bitmask; 4: DOCUMENT_POSITION_FOLLOWING
  to ??= list.find((other) => (item.compareDocumentPosition(other) & 4) !== 0) ?? list[list.length - 1];
  if (to !== undefined) wired.roving?.focus(to);
  else if (wired.text !== '') {
    if (!tree.hasAttribute('tabindex')) {
      tree.setAttribute('tabindex', '-1');
      wired.parked = true;
    }
    tree.focus();
  }
};

/** Writes only where it differs: a value written again still restyles, which a 5,000-item tree pays at every change. */
export const put = (node: Element, name: string, value: string): void => {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
};
/** An option or a word written on the host, by its name on the tag. `"false"` on the page's own list is off, as a framework writes it. */
export const told = ({ host, way }: Wired, name: string): string | null => {
  const text = host.getAttribute(way.prefix + name);
  return way.prefix !== '' && text === 'false' ? null : text;
};
