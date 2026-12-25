/** **What a selecting tree submits, read from its items and chosen again by value**: the tag's field (`form.ts`) and the page's own (`plain-form.ts`). */
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { holdsItems, labelOf } from './items.js';

/** The attribute an item's value is in: under the tag, and under a list of the page's own. */
export type ValueName = 'data-value' | 'data-vera-value';
/** What an item submits: that attribute's value, else its label's text. */
const valueOf = (item: Element, by: ValueName): string => item.getAttribute(by) ?? (labelOf(item)?.textContent ?? '').trim();

/** The attribute that says of an item whether it is chosen, by the tree's `selection`; null where nothing is chosen. */
export type Mark = 'aria-selected' | 'aria-checked' | null;
export const markOf = (selection: string | null): Mark =>
  selection === 'checkbox' ? 'aria-checked' : selection === 'single' || selection === 'multiple' ? 'aria-selected' : null;

/** The items that can be sent, or only the chosen ones, in document order. A branch of checkboxes is sent by its items. */
const itemsIn = (tree: Element, mark: Mark, chosen = false): Iterable<Element> => {
  if (mark === null) return [];
  const items = tree.querySelectorAll(chosen ? `li[${mark}="true"]` : `li[${mark}]`);
  return mark === 'aria-checked' ? [...items].filter((item) => !holdsItems(item)) : items;
};
/** The chosen items' values, in document order. */
export const valuesIn = (tree: Element, mark: Mark, by: ValueName): string[] => [...itemsIn(tree, mark, true)].map((item) => valueOf(item, by));

/** Development: a chosen item with no value of its own. `once` is what is told once. */
export const warnText = (once: HTMLElement, tree: Element, mark: Mark, by: ValueName, subject: string): void => {
  if (__DEV__ && [...itemsIn(tree, mark, true)].some((item) => !item.hasAttribute(by))) warnOnce('tree', subject, 'tree-value-from-text', __DEV__ && PROSE['tree-value-from-text'](by), once);
};
/** Development: a reset and a restore find items by value, so a value two items share chooses both: the form submits values. */
export const warnTwice = (once: HTMLElement, tree: Element, mark: Mark, by: ValueName, subject: string): void => {
  const seen = new Set<string>();
  for (const item of itemsIn(tree, mark)) {
    const value = valueOf(item, by);
    if (__DEV__ && seen.has(value)) return warnOnce('tree', subject, 'tree-value-twice', __DEV__ && PROSE['tree-value-twice'](value, by), once);
    seen.add(value);
  }
};

/**
 * Chooses exactly the items with the values `state` lists, as JSON (no `beforetreeselect`/`treeselect`: a form's reset and restore fire no `change`). Answers whether it was such a list. The
 * branches of a tree with checkboxes follow by the next microtask, as they do whatever writes `aria-checked`.
 * A branch served `mixed` and not loaded keeps that unless it is chosen: nobody here knows which of its items are checked.
 */
export const chooseValues = (tree: Element, selection: string | null, by: ValueName, state: string): boolean => {
  let values: unknown;
  try {
    values = JSON.parse(state);
  } catch {
    return false;
  }
  if (!Array.isArray(values)) return false;
  const wanted = new Set(values.map(String));
  const chosen = new Set<Element>();
  const mark = markOf(selection);
  const missing = new Set(wanted);
  for (const item of itemsIn(tree, mark))
    if (wanted.has(valueOf(item, by))) {
      chosen.add(item);
      missing.delete(valueOf(item, by));
    }
  /** A value no item has now may be a branch's that was sent before it was loaded: it stood for everything in it. */
  if (mark === 'aria-checked' && missing.size > 0)
    for (const branch of tree.querySelectorAll('li')) {
      if (!holdsItems(branch) || !missing.has(valueOf(branch, by))) continue;
      for (const item of branch.querySelectorAll('li')) if (!holdsItems(item)) chosen.add(item);
    }
  if (selection === 'single') for (const extra of [...chosen].slice(1)) chosen.delete(extra);
  if (mark !== null) for (const item of itemsIn(tree, mark)) if (chosen.has(item) || item.getAttribute(mark) !== 'mixed') item.setAttribute(mark, String(chosen.has(item)));
  return true;
};
