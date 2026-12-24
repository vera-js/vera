/**
 * **`selection="checkbox"`: a checkbox on every item, and a branch that says what its items come to.** The state is in
 * the author's markup and nowhere else: `aria-checked` on each item, `true`, `false` or, on a branch, `mixed`.
 *
 * - **An item with no items in it has a state of its own; a branch has its items'.** All checked is `true`, none is `false`, else
 *   `mixed`, and every item counts, a disabled or hidden one too, so a branch never says more than is so.
 * - **An item that says nothing takes the state of the branch it is in.** One rule for a served branch that says `true`, for the
 *   items of a lazy branch checked before they came, and for one added later. What an item says itself wins over its branch.
 * - **A press reaches what the user can change**: not an item that is `hidden`, by the author or a filter, nor one inside it, nor a
 *   disabled one. The items of a closed branch are reached: closed, the branch is what stands for them.
 *
 * What a script writes is heard by an observer of its own, and our own writes are taken out of its records.
 */
import type { Checks, TreeReason, TreeSelectDetail, TreeSelectKind, Wired } from '../types.js';
import { expanded, groupOf, holdsItems, put } from './items.js';

const CHECKED = 'aria-checked';
const isChecked = (item: Element): boolean => item.getAttribute(CHECKED) === 'true';

/** What items come to with one more of them; null: none yet. */
const join = (sum: string | null, state: string): string => (sum === null || sum === state ? state : 'mixed');

/** Writes the state of an item and of everything in it, and answers it. `around` is what the branch it is in says. */
const settle = (item: Element, around: boolean): string => {
  const said = item.getAttribute(CHECKED);
  const mine = said === null ? around : said === 'true';
  const group = groupOf(item);
  let state: string | null = null;
  for (const child of group?.children ?? []) if (child.localName === 'li') state = join(state, settle(child, mine));
  /** A branch that is not loaded may be served `mixed`: only the server knows what is in it. */
  state ??= said === 'mixed' && group?.hasAttribute('data-vera-lazy') ? said : String(mine);
  put(item, CHECKED, state);
  return state;
};

/** Everything in a branch as a script wrote the branch, but for what it wrote itself (`said`) and what is in that. */
const spread = (item: Element, state: string, said: ReadonlySet<Element>): void => {
  for (const child of groupOf(item)?.children ?? [])
    if (child.localName === 'li' && !said.has(child)) {
      put(child, CHECKED, state);
      spread(child, state, said);
    }
};

/** Adds the items a press on `item` can change: the ones with no items in them, not hidden and not disabled. */
const reach = (item: Element, out: Element[]): void => {
  if (item.hasAttribute('hidden') || item.getAttribute('aria-disabled') === 'true') return;
  if (!holdsItems(item)) out.push(item);
  else for (const child of groupOf(item)?.children ?? []) if (child.localName === 'li') reach(child, out);
};
/** The same for several, none of them inside a disabled item. */
const reachAll = (items: Iterable<Element>): Element[] => {
  const out: Element[] = [];
  for (const item of items) if (item.localName === 'li' && item.closest('li[aria-disabled="true"]') === null) reach(item, out);
  return out;
};

/** Serves the checkboxes until `release`. */
export const serveChecks = (wired: Wired): Checks => {
  const { host, tree } = wired;
  const win = (host.ownerDocument.defaultView ?? globalThis) as Window & typeof globalThis;
  /** The item pressed last, where a range begins. */
  let anchor: Element | null = null;

  const settleAll = (): void => {
    for (const item of tree.children) if (item.localName === 'li') settle(item, false);
  };
  /**
   * One item and what is in it, then the branches around it: up only as far as a state changes, reading in each branch its own
   * items and no further than the first that makes it `mixed`.
   */
  const settleFrom = (item: Element): void => {
    settle(item, false);
    for (let list = item.parentElement; list !== null && list !== tree; ) {
      const branch = list.parentElement;
      if (branch?.localName !== 'li') return;
      let state: string | null = null;
      for (const child of list.children) {
        if (child.localName === 'li') state = join(state, child.getAttribute(CHECKED) ?? 'false');
        if (state === 'mixed') break;
      }
      if (state === null || branch.getAttribute(CHECKED) === state) return;
      branch.setAttribute(CHECKED, state);
      list = branch.parentElement;
    }
  };

  /** Items that came, went or moved, and what a script wrote. */
  const hear = (records: readonly MutationRecord[]): void => {
    if (records.length === 0) return;
    const said = new Set<Element>();
    let lists = false;
    for (const { type, target } of records) {
      if (type === 'childList') lists = true;
      else if ((target as Element).localName === 'li' && tree.contains(target)) said.add(target as Element);
    }
    for (const item of said) {
      const state = item.getAttribute(CHECKED);
      /** Taken off an item that is there already it is an unchecked one, whatever its branch says. */
      if (state === null) item.setAttribute(CHECKED, 'false');
      else if (state !== 'mixed') spread(item, state, said);
    }
    if (lists || said.size > 1) settleAll();
    else for (const item of said) settleFrom(item);
    observer.takeRecords();
  };
  const observer = new win.MutationObserver(hear);

  /** `items`, as `reach` answers them, are checked or not, unless the page cancels. `inside` is the one item they are all in, where there is one. */
  const commit = (items: readonly Element[], on: boolean, reason: TreeReason, kind: TreeSelectKind, inside: Element | null, from: Element | null = null): void => {
    const changing = new Set(items.filter((item) => isChecked(item) !== on));
    if (changing.size === 0) return;
    const after = [...tree.querySelectorAll(`li[${CHECKED}]`)].filter((item) => (changing.has(item) ? on : isChecked(item) && !holdsItems(item)));
    const detail = { items: after, reason, kind, from } satisfies TreeSelectDetail;
    if (!host.dispatchEvent(new win.CustomEvent('beforetreeselect', { detail, bubbles: true, cancelable: true }))) return;
    /** What the page changed in the event is settled first, since the records of our own writes are dropped below. */
    hear(observer.takeRecords());
    for (const item of changing) item.setAttribute(CHECKED, String(on));
    if (inside === null) settleAll();
    else settleFrom(inside);
    observer.takeRecords();
    host.dispatchEvent(new win.CustomEvent('treeselect', { detail, bubbles: true }));
  };

  settleAll();
  observer.observe(tree, { childList: true, subtree: true, attributeFilter: [CHECKED] });
  return {
    press: (item, reason, ranged) => {
      hear(observer.takeRecords());
      const shown: Element[] = ranged ? wired.visible() : [];
      const from = anchor;
      const start = from === null ? -1 : shown.indexOf(from);
      const end = shown.indexOf(item);
      anchor = item;
      if (start !== -1 && end !== -1) {
        /** An open branch is left to its own items: checked for itself it would take the ones below the range too. */
        const range = shown.slice(Math.min(start, end), Math.max(start, end) + 1).filter((each) => !(expanded(each) && holdsItems(each)));
        commit(reachAll(range), true, reason, 'range', null, from);
        return;
      }
      const items = reachAll([item]);
      /** By what can be changed and not by the branch's state: with a disabled item unchecked in it, it is `mixed` for good. */
      commit(items, items.some((each) => !isChecked(each)), reason, 'toggle', item);
    },
    all: () => {
      hear(observer.takeRecords());
      commit(reachAll(tree.children), true, 'keyboard', 'all', null);
    },
    onBox: (label, ahead) => {
      const gap = parseFloat(win.getComputedStyle(label).columnGap) || 0;
      /** With the look off there is no box, and its width is no number: nothing is on it. */
      return ahead <= parseFloat(win.getComputedStyle(label, '::after').width) + 1.5 * gap;
    },
    release: () => observer.disconnect(),
  };
};
