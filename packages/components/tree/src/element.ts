/**
 * **<vera-tree>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * A tree view over the author's own nested lists, wired in place (the APG tree pattern, its file-directory shape). The
 * host's first `<ul>` is the tree, each `<li>` an item, each nested `<ul>` its group. An item's label is its first child
 * element that is not a list: a `<span>` or an `<a href>` (a link keeps its href; `tabindex="-1"` takes it out of the Tab
 * order, since the item holds the focus, and Enter clicks it). Served as written it is a readable nested list of links.
 * After the script: the roles, `aria-level`, `aria-posinset` and `aria-setsize` on every item (kept current as items
 * change), one tab stop moved by the arrows and typeahead, Right and Left to open, close and move between parent and
 * child (swapped right to left), collapsed groups `hidden="until-found"` where the engine has it, so find-in-page opens
 * them, and lazy branches loaded by a cancelable `treeload`. `selection="checkbox"` puts a checkbox on each item
 * (`tree/checks.ts`). Three methods, which run nothing until they are
 * called: `filter(text)` (`tree/filter.ts`), `rename(item)` (`tree/rename.ts`) and `moveInto(items, to, before)` (`tree/move.ts`, which also has the drag
 * and the keys of a `movable` tree).
 */
import { effect } from '@verajs/core';
import { adoptOwnSheet, type Begin, createRanging, latePart, nextId, words } from '@verajs/components-utils';
import { diagnostic, reportUncaught } from '@verajs/shared-utils';
import { rovingFocus } from '@verajs/hooks/roving-focus';
import { createTypeahead } from '@verajs/hooks/typeahead';
import { announce } from '@verajs/hooks/announce';
import { PROSE } from './diagnostics.js';
import { CHECKS_LOOK, CHECKS_SHEET } from './tree/checks-styles.js';
import { serveChecks } from './tree/checks.js';
import { filterTree, settleFocus, sift, unsift } from './tree/filter.js';
import { expanded, focusNear, groupOf, hasItem, isHidden, labelOf, nameOf, onButton, openable, opens, put } from './tree/items.js';
import { moveItems, serveMove } from './tree/move.js';
import { renameItem } from './tree/rename.js';
import { LOOK, SHEET } from './tree/styles.js';
import type { TreeIsOpen, TreeLoadDetail, TreeMayMove, TreeReason, TreeSelectDetail, TreeSelectKind, Wired } from './types.js';

export interface TreeHost extends HTMLElement {
  selection: string | null;
  /** Shows the items whose label holds `text` and the branches around them; answers how many match. Empty: no filter. */
  filter(text?: string): number;
  /** Opens a field for the item's name; answers whether it is open. */
  rename(item: Element): boolean;
  /** Opens or closes a branch; answers whether it is as asked. */
  expand(item: Element, open?: boolean): boolean;
  movable: string | null;
  /** Yours: whether a person may move `items` there, by a drag or by the keys. Absent: wherever they can go. `moveInto` does not ask it. */
  mayMove?: TreeMayMove | null;
  /** Yours: whether a folder with no `aria-expanded` starts open. Asked once for each, before it is drawn; `undefined`, or no function: as it would be. */
  isOpen?: TreeIsOpen | null;
  acceptsFiles: string | null;
  /**
   * Moves items into a branch, or to the top level for null: in front of `before`, an item directly there, or to the end for null; answers whether they
   * moved. With no `before` it is the branch that is meant: they go to its end, and one that is in it already stays where it is.
   */
  moveInto(items: Iterable<Element>, to: Element | null, before?: Element | null): boolean;
  /** Gives the tree a drag that began outside it, in its `dragstart`; answers whether the tree took it. */
  takeDrag(event: DragEvent, data: unknown, may?: (to: Element | null, before: Element | null) => boolean): boolean;
}

/** On a host: its connected tree, for the methods. Private to this copy: one class serves an element. */
const WIRED = Symbol('tree.wired');
type Marked = HTMLElement & { [WIRED]?: Wired };

/** The tag, the element's declared attributes and its methods, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-tree',
  attributes: ['selection', 'movable', 'accepts-files'],
  ownsChildren: true,
  methods: {
    filter(this: TreeHost, text = ''): number {
      const wired = (this as Marked)[WIRED];
      return wired === undefined ? 0 : /*@__NOINLINE__*/ filterTree(wired, String(text));
    },
    rename(this: TreeHost, item: Element): boolean {
      const wired = (this as Marked)[WIRED];
      return wired !== undefined && renameItem(wired, item);
    },
    expand(this: TreeHost, item: Element, open = true): boolean {
      const wired = (this as Marked)[WIRED];
      if (wired?.toggle === undefined || item === wired.tree || !wired.tree.contains(item) || openable(item) === null) return false;
      wired.toggle(item, open, 'script');
      return expanded(item) === open;
    },
    moveInto(this: TreeHost, items: Iterable<Element>, to: Element | null, before?: Element | null): boolean {
      const wired = (this as Marked)[WIRED];
      return wired !== undefined && moveItems(wired, [...items], { to, before: before ?? null, stays: before === undefined, placed: !!before }, 'script');
    },
    takeDrag(this: TreeHost, event: DragEvent, data: unknown, may: (to: Element | null, before: Element | null) => boolean = () => true): boolean {
      return (this as Marked)[WIRED]?.takeDrag?.(event, data, may) ?? false;
    },
  },
} as const;

export type TreeToggleDetail = { item: Element; expanded: boolean; reason: TreeReason };

/** `hidden="until-found"` where the engine has it: the event, and the `content-visibility` it hides with (tabs' rule). */
const UNTIL_FOUND =
  typeof HTMLElement !== 'undefined' && 'onbeforematch' in HTMLElement.prototype && typeof CSS !== 'undefined' && CSS.supports('content-visibility', 'hidden');

/** The nearest `<li>` from a record's neighbor, past whitespace text and comments. */
const sibling = (node: Node | null, way: 'nextSibling' | 'previousSibling'): Element | null => {
  while (node !== null && !(node.nodeType === 1 && (node as Element).localName === 'li')) node = node[way];
  return node as Element | null;
};

export const listOf = (host: Element): HTMLElement | null => host.querySelector<HTMLElement>(':scope > ul, :scope > ol');

export const setup = (host: TreeHost) => {
  host.setAttribute('data-vera-tree', '');
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK);
      /** Its own sheet, so a page without one pays for none of its rules. */
      if (host.selection === 'checkbox') adoptOwnSheet(host, CHECKS_SHEET, CHECKS_LOOK);
    },
    { timing: 'layout' },
  );

  const tree = listOf(host);
  if (tree === null) /*@__NOINLINE__*/ wait(host);
  else serve(host, tree, effect);
};

/** With no list yet: its own function, so a tree that has one makes no closure for this. */
const wait = (host: TreeHost): void =>
  /*@__NOINLINE__*/ latePart(
    effect,
    host,
    () => listOf(host),
    (tree, begin) => serve(host, tree, begin),
    () => {
      if (__DEV__) console.warn(diagnostic('tree', '<vera-tree>', 'tree-no-list', __DEV__ && PROSE['tree-no-list']()));
    },
  );

/** `begin` is core's `effect` in a setup, and one that starts at once after it (`latePart`). */
const serve = (host: TreeHost, tree: HTMLElement, begin: Begin): void => {
  const id = nextId('vtr');
  /** The host's own window: a tree adopted into another document makes its events and its observer there, as move and rename do. */
  const win = (host.ownerDocument.defaultView ?? globalThis) as Window & typeof globalThis;
  tree.setAttribute('role', 'tree');
  tree.setAttribute('data-vera-part', 'tree');
  for (const name of ['aria-label', 'aria-labelledby']) {
    const value = host.getAttribute(name);
    if (value !== null && !tree.hasAttribute(name)) tree.setAttribute(name, value);
  }
  if (__DEV__ && !tree.hasAttribute('aria-label') && !tree.hasAttribute('aria-labelledby'))
    console.warn(diagnostic('tree', '<vera-tree>', 'tree-no-label', __DEV__ && PROSE['tree-no-label']()));

  /** Each development warning once per element. */
  const said = new Set<string>();
  const first = (code: string): boolean => !said.has(code) && !!said.add(code);

  /** The items `isOpen` was asked about, made for the first. */
  let asked: WeakSet<Element> | undefined;
  /** Those it opened, to be loaded once the element listens. */
  const opened: Element[] = [];
  /** Whether an item with no `aria-expanded` starts open: the page's answer the first time, else `otherwise`. */
  const opensAs = (item: Element, otherwise: boolean): string => {
    let open: boolean | null | undefined;
    if (host.isOpen != null && !(asked ??= new WeakSet()).has(item)) {
      asked.add(item);
      try {
        open = host.isOpen(item);
      } catch (error) {
        /** The page's fault, no function among them, and heard as one: once, not for every folder. The tree is wired all the same. */
        if (first('tree-is-open'))
          reportUncaught(error, __DEV__ ? diagnostic('tree', '<vera-tree>', 'tree-is-open', __DEV__ && PROSE['tree-is-open']()) : '[vera] tree-is-open');
      }
      if (open) opened.push(item);
    }
    return String(!!(open ?? otherwise));
  };

  /**
   * The roles, the position attributes and the collapsed groups, over the whole tree: run at setup and after every
   * change to it. One pass per level, siblings counted once.
   */
  const wire = (list: Element, level: number) => {
    const siblings: Element[] = [];
    for (const child of list.children) if (child.localName === 'li') siblings.push(child);
    const size = String(siblings.length);
    /** An item arriving after setup (a lazy branch's, one the page appends) says "not selected" like its siblings. */
    const selecting = host.selection === 'single' || host.selection === 'multiple';
    /** Read once a pass: a link's own address is a parse. */
    const here = host.ownerDocument.location?.href;
    for (let index = 0; index < siblings.length; index++) {
      const item = siblings[index];
      if (!item.id) item.id = nextId(`${id}-${level}-${index}-`);
      put(item, 'role', 'treeitem');
      if (selecting && !item.hasAttribute('aria-selected')) item.setAttribute('aria-selected', 'false');
      put(item, 'aria-level', String(level));
      put(item, 'aria-posinset', String(index + 1));
      put(item, 'aria-setsize', size);
      const label = labelOf(item);
      if (label === null) {
        if (__DEV__ && first('tree-item-no-label'))
          console.warn(diagnostic('tree', '<vera-tree>', 'tree-item-no-label', __DEV__ && PROSE['tree-item-no-label']()));
      } else {
        put(label, 'data-vera-part', 'label');
        if (label.localName === 'a') put(label, 'tabindex', '-1');
        else if (__DEV__ && label.localName === 'button' && first('tree-button-label'))
          console.warn(diagnostic('tree', '<vera-tree>', 'tree-button-label', __DEV__ && PROSE['tree-button-label']()));
        /** And taken off where the address changed since (a page's `pushState`), at the next pass. */
        if (label.localName === 'a') {
          if ((label as HTMLAnchorElement).href === here) put(item, 'aria-current', 'page');
          else if (item.getAttribute('aria-current') === 'page') item.removeAttribute('aria-current');
        }
      }
      const group = groupOf(item);
      if (group === null) {
        item.removeAttribute('aria-expanded');
        continue;
      }
      put(group, 'role', 'group');
      /** Nothing to open: a leaf to the eye. Its group is not hidden, so the first item to come is seen; the branch is open then. */
      if (!opens(group)) {
        item.removeAttribute('aria-expanded');
        group.removeAttribute('hidden');
        continue;
      }
      if (!item.hasAttribute('aria-expanded')) item.setAttribute('aria-expanded', opensAs(item, true));
      if (expanded(item)) group.removeAttribute('hidden');
      else if (!group.hasAttribute('hidden')) group.setAttribute('hidden', UNTIL_FOUND ? 'until-found' : '');
      wire(group, level + 1);
    }
  };
  wire(tree, 1);

  /**
   * The items a user can reach now, in document order: every item not inside a collapsed group, not `hidden` and not
   * inside one that is. The first list, at connect, is made without reading `hidden` on every item (`skip` looks then).
   */
  const visible = (): HTMLElement[] => {
    const out: HTMLElement[] = [];
    const walk = (list: Element) => {
      for (const child of list.children) {
        if (child.localName !== 'li' || (wired.roving !== undefined && child.hasAttribute('hidden'))) continue;
        out.push(child as HTMLElement);
        const group = groupOf(child);
        if (group !== null && expanded(child)) walk(group);
      }
    };
    walk(tree);
    return out;
  };
  const parentOf = (item: Element): HTMLElement | null => (item.parentElement === tree ? null : (item.parentElement?.closest('li') as HTMLElement | null) ?? null);

  const typeahead = createTypeahead();
  const wired: Wired = { host, tree, visible, wire, first, toggle: undefined, takeDrag: undefined, roving: undefined, text: '', sifted: null, kept: null, parked: false, field: null, pressed: '' };
  (host as Marked)[WIRED] = wired;

  /**
   * The item that holds focus, so a removal moves focus only when it took the focused item with it (focus on the body
   * alone says nothing: a page with nothing focused is not a tree that lost its item). Kept on a blur with no new
   * target, since a removed element's blur, where an engine fires one, has none. Out here with the tab stop: the effect
   * runs again when an attribute it reads changes, and the user is still where they were.
   */
  let held: Element | null = null;
  let stop: HTMLElement | null = null;
  /** Whether the last run of the effect served checkboxes. A tree that only leaves the page keeps its `aria-checked`. */
  let checking = false;

  begin(() => {
    /**
     * Skipped: at connect, where `visible` has not read `hidden`, an item that is hidden or inside one. The hook asks it up
     * to the first item that is not, to place the tab stop, so a tree pays no read per item. From then on `visible` leaves
     * such items out and nothing is skipped: an item is an `<li>`, which is never natively disabled, and an `aria-disabled`
     * one is reachable as the APG asks. Passing `skip` also keeps the hook's default (`matches(':disabled')`) out of a
     * server render, where the SSR DOM refuses that pseudo-class and the tree's markup would be empty.
     */
    const roving = rovingFocus(tree, {
      items: visible,
      orientation: 'vertical',
      skip: (item) => wired.roving === undefined && /*@__NOINLINE__*/ isHidden(tree, item),
      onMove: (item) => {
        if (leaving !== null) stretch(item, 'keyboard', leaving);
        else range.end();
      },
    });
    wired.roving = roving;
    if (stop !== null) roving.refresh(stop);
    /** A filter outlives a run of this effect (the selection changed, the tree moved to another window). */
    if (wired.text !== '') {
      sift(wired, true);
      settleFocus(wired);
    }
    const selecting = host.selection === 'single' || host.selection === 'multiple';
    /** A tree that stops selecting drops every aria-selected, so it says nothing of selection (NVDA's "not selected"). */
    if (selecting) {
      for (const item of tree.querySelectorAll('li')) if (!item.hasAttribute('aria-selected')) item.setAttribute('aria-selected', 'false');
    } else for (const item of tree.querySelectorAll('li[aria-selected]')) item.removeAttribute('aria-selected');
    const checks = host.selection === 'checkbox' ? /*@__NOINLINE__*/ serveChecks(wired) : null;
    if (checks === null && checking) for (const item of tree.querySelectorAll('li[aria-checked]')) item.removeAttribute('aria-checked');
    checking = checks !== null;
    /** aria-multiselectable follows the attribute, so a tree switched to multiple says so. A checkbox tree is one too (the APG's). */
    if (host.selection === 'multiple' || checks !== null) tree.setAttribute('aria-multiselectable', 'true');
    else tree.removeAttribute('aria-multiselectable');

    /** An open lazy branch: its empty group asks the author for its items, and the item is busy until they arrive. */
    const load = (item: Element) => {
      const group = groupOf(item);
      if (group === null || !expanded(item) || !group.hasAttribute('data-vera-lazy') || group.querySelector('li') !== null) return;
      if (host.dispatchEvent(new win.CustomEvent('treeload', { detail: { item } satisfies TreeLoadDetail, bubbles: true, cancelable: true }))) item.setAttribute('aria-busy', 'true');
    };
    const toggle = (item: Element, open: boolean, reason: TreeReason) => {
      const group = openable(item);
      /** By the text: an item the page has just put in has none yet, and is not closed by that. */
      if (group === null || item.getAttribute('aria-expanded') === String(open)) return;
      item.setAttribute('aria-expanded', String(open));
      if (open) group.removeAttribute('hidden');
      else {
        /** Collapsing a branch that holds focus moves focus to the branch (the tree's rule). */
        if (group.contains(host.ownerDocument.activeElement)) roving.focus(item);
        group.setAttribute('hidden', UNTIL_FOUND ? 'until-found' : '');
        /** A wait ends with the branch closed: opened again, a lazy one asks again. */
        item.removeAttribute('aria-busy');
      }
      roving.refresh();
      host.dispatchEvent(new win.CustomEvent('treetoggle', { detail: { item, expanded: open, reason } satisfies TreeToggleDetail, bubbles: true }));
      load(item);
    };

    wired.toggle = toggle;

    const chosen = (): Element[] => [...tree.querySelectorAll('li[aria-selected="true"]')];
    /** The choice is now `items`, unless the page cancels. Only what differs is written: a held Shift+Down comes many times a second. */
    const commit = (items: Element[], reason: TreeReason, kind: TreeSelectKind, from: Element | null = null) => {
      const detail = { items, reason, kind, from } satisfies TreeSelectDetail;
      if (!host.dispatchEvent(new win.CustomEvent('beforetreeselect', { detail, bubbles: true, cancelable: true }))) return;
      const now = new Set(items);
      for (const other of chosen()) if (!now.delete(other)) other.setAttribute('aria-selected', 'false');
      for (const item of now) item.setAttribute('aria-selected', 'true');
      host.dispatchEvent(new win.CustomEvent('treeselect', { detail, bubbles: true }));
    };
    /** An item that is `aria-disabled`, or inside one that is, keeps the choice it has, but where `single` lets only one be chosen. */
    const fixed = (item: Element): boolean => item.closest('li[aria-disabled="true"]') !== null;
    const range = createRanging<Element>(chosen);
    const choose = (item: Element, reason: TreeReason, add: boolean) => {
      if (!selecting || fixed(item)) return;
      range.start(item);
      /** A press that starts the choice anew leaves a fixed item as it is: the user could not get it back. */
      const next = host.selection === 'multiple' ? chosen().filter((other) => add || fixed(other)) : [];
      const on = !(add && item.getAttribute('aria-selected') === 'true');
      const others = next.filter((other) => other !== item);
      commit(on ? [...others, item] : others, reason, add ? 'toggle' : 'one');
    };
    /** The range to `item`, which is the last of the event's items. `left` is the item a key with Shift held moved from. */
    const stretch = (item: Element, reason: TreeReason, left?: Element) => {
      const had = chosen();
      const items = new Set(had);
      for (const [each, on] of range.to(visible(), item, left)) {
        if (fixed(each)) continue;
        if (on) items.add(each);
        else items.delete(each);
      }
      if (items.size === had.length && had.every((each) => items.has(each))) return;
      if (items.delete(item) || !fixed(item)) items.add(item);
      commit([...items], reason, 'range', range.from());
    };
    /** The item a key with Shift held is leaving. In the capture phase: the roving hook, which moves focus, hears the key before `onKey`. */
    let leaving: Element | null = null;
    const onShift = (event: KeyboardEvent) => {
      const item = event.target as Element;
      leaving = event.shiftKey && host.selection === 'multiple' && item.getAttribute('role') === 'treeitem' ? item : null;
    };
    /** Else a pointer-only button takes the focus from the item that has it, and with Shift the engine selects the text from the last press to this one. */
    const onMouseDown = (event: MouseEvent) => {
      if (onButton(event.target as Element)) event.preventDefault();
      else if (event.shiftKey && (host.selection === 'multiple' || checks !== null) && (event.target as Element).closest('[data-vera-part="label"]') !== null) event.preventDefault();
    };

    const onKey = (event: KeyboardEvent) => {
      const item = event.target as Element;
      if (item.getAttribute?.('role') !== 'treeitem' || !tree.contains(item)) return;
      /** The key that closed a rename is still held: it is not this item's, and not the page's. */
      if (event.repeat && event.key === wired.pressed) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      wired.pressed = '';
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'a' && (host.selection === 'multiple' || checks !== null)) {
        event.preventDefault();
        if (checks !== null) checks.all();
        /** A fixed item out of sight keeps its choice too: the user could not get it back. */
        else commit([...chosen().filter(fixed), ...visible().filter((each) => !fixed(each))], 'keyboard', 'all');
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      /** The APG's: every closed branch beside this one opens. Before the typeahead, which would take it for a letter. */
      if (event.key === '*') {
        event.preventDefault();
        for (const other of item.parentElement?.children ?? []) if (other.localName === 'li' && openable(other) !== null && !expanded(other)) toggle(other, true, 'keyboard');
        return;
      }
      const rtl = item.matches(':dir(rtl)');
      const key = rtl && event.key === 'ArrowLeft' ? 'ArrowRight' : rtl && event.key === 'ArrowRight' ? 'ArrowLeft' : event.key;
      const group = openable(item);
      if (key === 'ArrowRight') {
        event.preventDefault();
        if (group === null) return;
        if (!expanded(item)) toggle(item, true, 'keyboard');
        else {
          const child = visible().find((other) => other.parentElement === group);
          if (child) roving.focus(child);
        }
      } else if (key === 'ArrowLeft') {
        event.preventDefault();
        if (group !== null && expanded(item)) toggle(item, false, 'keyboard');
        else {
          const parent = parentOf(item);
          if (parent) roving.focus(parent);
        }
      } else if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        const label = labelOf(item);
        if (key === 'Enter' && label?.localName === 'a') (label as HTMLElement).click();
        else if (key === ' ' && event.shiftKey && host.selection === 'multiple') stretch(item, 'keyboard');
        else if (checks !== null || selecting) {
          /** A held key would choose and unchoose in turn. */
          if (event.repeat) return;
          if (checks !== null) checks.press(item, 'keyboard', key === ' ' && event.shiftKey);
          else choose(item, 'keyboard', key === ' ');
        }
        else if (group !== null && !event.repeat) toggle(item, !expanded(item), 'keyboard');
      } else if (key.length === 1 && key !== ' ') {
        const all = visible();
        const index = typeahead.type(key, event.timeStamp, all.map((other) => ({ label: nameOf(other) })), Math.max(0, all.indexOf(item as HTMLElement)));
        if (index >= 0) roving.focus(all[index]);
      } else if (key === 'F2' && host.hasAttribute('renamable')) {
        event.preventDefault();
        renameItem(wired, item);
      }
    };

    /**
     * How far before the label's content a press is, in pixels, and 0 for one that is not: a branch has its chevron there, and a
     * checkbox tree its boxes. By the content's box, since a pseudo-element is no target. Without the look the content begins at the
     * label's own padding, and there is no chevron to press.
     */
    const aheadOf = (label: Element, { clientX }: MouseEvent): number => {
      const box = label.getBoundingClientRect();
      /** A click a script made has its place at 0, outside the label. */
      if (box.width === 0 || clientX < box.left || clientX > box.right) return 0;
      const content = host.ownerDocument.createRange();
      content.selectNodeContents(label);
      const { left, right, width } = content.getBoundingClientRect();
      /** Nothing of it is drawn: there is no before. */
      if (width === 0) return 0;
      return Math.max(0, label.matches(':dir(rtl)') ? clientX - right : left - clientX);
    };
    /**
     * A press on an item's label: a branch's label toggles it (a link navigates instead); a selecting tree chooses. On a branch's
     * chevron it toggles in every tree, or a pointer could not open a branch that is chosen or followed by a press. In a checkbox tree
     * a link's text is followed and checks nothing, since going to look at an item must not change it: its box does.
     */
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element;
      const item = target.closest('li');
      if (item === null || !tree.contains(item) || onButton(target)) return;
      const label = labelOf(item);
      if (label === null || !label.contains(target)) return;
      roving.focus(item as HTMLElement);
      /** detail 0: a click no pointer made (Enter's click on a link label, a screen reader's), so the reason is the key. */
      const reason: TreeReason = event.detail === 0 ? 'keyboard' : 'pointer';
      const modified = event.shiftKey || event.ctrlKey || event.metaKey || event.altKey;
      const ahead = reason === 'pointer' && (checks !== null || (!modified && (selecting || label.localName === 'a') && openable(item) !== null)) ? aheadOf(label, event) : 0;
      /** A leaf has no chevron: all that is before its content is its box's. */
      const box = checks !== null && ahead > 0 && (openable(item) === null || checks.onBox(label, ahead));
      if (ahead > 0 && !box) {
        event.preventDefault();
        toggle(item, !expanded(item), reason);
        return;
      }
      if (checks !== null) {
        if (label.localName === 'a') {
          if (!box && !event.shiftKey) return;
          event.preventDefault();
        }
        checks.press(item, reason, event.shiftKey);
        return;
      }
      if (event.shiftKey && host.selection === 'multiple') {
        /** On a link it would open a window too. */
        event.preventDefault();
        stretch(item, reason);
      } else if (selecting) choose(item, reason, host.selection === 'multiple' && (event.ctrlKey || event.metaKey));
      else if (label.localName !== 'a' && openable(item) !== null) toggle(item, !expanded(item), reason);
    };

    /** Find-in-page reached a collapsed branch: every closed ancestor opens (the browser has already shown the group). */
    const onMatch = (event: Event) => {
      let item = (event.target as Element).closest('li');
      while (item && tree.contains(item)) {
        if (groupOf(item)?.contains(event.target as Node) && !expanded(item)) toggle(item, true, 'find');
        item = item.parentElement?.closest('li') ?? null;
      }
    };

    /**
     * Items added, removed or moved: the positions again. A removed item that held focus hands it to the next sibling,
     * else the previous, else the parent (the tree's rule; read from the records, since the neighbors are only there).
     * A lazy group that gained items stops being busy, says how many arrived, and gives its first one focus if the
     * branch had it. A page that takes `data-vera-lazy` off an empty group says that nothing will come, which ends the wait too.
     */
    const observer = new win.MutationObserver((records) => {
      const doc = host.ownerDocument;
      /** Answers the item that takes the focus: the first new one, where the branch had it. */
      const loaded = (branch: Element, group: Element): HTMLElement | null => {
        branch.removeAttribute('aria-busy');
        announce(host, words(host, 'loaded-message', ['{count} item', '{count} items'], { count: group.querySelectorAll(':scope > li').length }));
        return doc.activeElement === branch ? group.querySelector<HTMLElement>(':scope > li') : null;
      };
      let handoff: HTMLElement | null = null;
      let lists = false;
      for (const { type, target } of records) {
        if (type === 'childList') {
          lists = true;
          continue;
        }
        /** Our own removal, when items came, is heard here too: the wait is over by then. */
        const group = target as Element;
        const branch = group.closest('li');
        if (branch === null || groupOf(branch) !== group) continue;
        const lazy = group.hasAttribute('data-vera-lazy');
        if (!lazy && branch.getAttribute('aria-busy') === 'true') handoff = loaded(branch, group) ?? handoff;
        if (hasItem(group)) continue;
        /** With nothing in it the mark is what makes it one to open: off, it is a leaf, and put on one it is a closed branch that asks when it is opened. */
        lists = true;
        if (lazy && !branch.hasAttribute('aria-expanded')) branch.setAttribute('aria-expanded', opensAs(branch, false));
      }
      if (!lists && handoff === null) return;
      /** Where focus goes: the neighbor, else the parent (kept apart, since a later record in the batch can remove the neighbor too). */
      let lost: Element | null = null;
      let parent: Element | null = null;
      let dropped = false;
      for (const record of records) {
        if (record.type !== 'childList') continue;
        for (const node of record.removedNodes) {
          /** An item the page took out or moved closes its rename, and keeps nothing: nobody left the field. */
          if (wired.field !== null && node.contains(wired.field.input) && !wired.field.focused()) wired.field.close();
          if (held !== null && node.nodeType === 1 && (node === held || node.contains(held)) && (doc.activeElement === doc.body || doc.activeElement === null)) {
            lost = sibling(record.nextSibling, 'nextSibling') ?? sibling(record.previousSibling, 'previousSibling');
            parent = (record.target as Element).closest('li');
            dropped = true;
            held = null;
          }
        }
        const lazy = record.target as Element;
        if (lazy.hasAttribute?.('data-vera-lazy') && lazy.querySelector(':scope > li')) {
          lazy.removeAttribute('data-vera-lazy');
          const branch = lazy.closest('li');
          if (branch) {
            handoff = loaded(branch, lazy) ?? handoff;
          }
        }
      }
      /**
       * The whole tree again, not only the records' lists: one pass of attribute writes per item. The observer watches the
       * subtree's child lists, so a page that rewrites a label's text node also pays this pass; narrowing it to the
       * records' lists is the step if a large tree with live labels shows the cost.
       */
      wire(tree, 1);
      if (wired.text !== '') sift(wired, false);
      roving.refresh();
      /** The first of the arrivals that can be reached: the author may have hidden the first one. */
      if (handoff !== null) {
        const group = handoff.parentElement;
        handoff = visible().find((other) => other.parentElement === group) ?? null;
      }
      const next = !dropped ? handoff : lost?.isConnected ? lost : parent?.isConnected && tree.contains(parent) ? parent : (visible()[0] ?? null);
      if (next) focusNear(wired, next);
      else if (wired.text !== '') settleFocus(wired);
      for (const item of opened.splice(0)) load(item);
    });

    const onFocusIn = (event: FocusEvent) => {
      held = (event.target as Element).closest?.('li') ?? null;
    };
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget !== null && !tree.contains(event.relatedTarget as Node)) held = null;
    };
    /** Run again when the focus has left: there is nothing to hand on. */
    if (held !== null && !held.contains((tree.getRootNode() as Document | ShadowRoot).activeElement)) held = null;
    const hear = (on: boolean): void => {
      const method = (on ? 'addEventListener' : 'removeEventListener') as 'addEventListener';
      tree[method]('focusin', onFocusIn);
      tree[method]('focusout', onFocusOut);
      tree[method]('keydown', onShift, true);
      tree[method]('keydown', onKey);
      tree[method]('mousedown', onMouseDown);
      tree[method]('click', onClick);
      host[method]('beforematch', onMatch);
    };
    hear(true);
    observer.observe(tree, { childList: true, subtree: true, attributeFilter: ['data-vera-lazy'] });
    /** Heard from here on, so items the page puts in while it is asked end the wait. */
    for (const item of opened.splice(0)) load(item);
    return () => {
      observer.disconnect();
      checks?.release();
      wired.field?.close();
      unsift(wired);
      wired.roving = undefined;
      wired.toggle = undefined;
      hear(false);
      stop = tree.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]');
      roving.release();
    };
  });
  begin(() => (host.movable === null && host.acceptsFiles === null ? undefined : serveMove(wired)));
};
