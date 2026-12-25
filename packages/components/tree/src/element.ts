/**
 * **<vera-tree>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 */
import { effect } from '@verajs/core';
import { adoptOwnSheet, latePart } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { expandItem, moveInto } from './tree/calls.js';
import { CHECKS_LOOK, CHECKS_SHEET } from './tree/checks-styles.js';
import { filterTree } from './tree/filter.js';
import { renameItem } from './tree/rename.js';
import { serve } from './tree/serve.js';
import { LOOK, SHEET } from './tree/styles.js';
import type { TreeIsOpen, TreeMayMove, Way, Wired } from './types.js';

export type { TreeToggleDetail } from './types.js';

/** The element, with its methods and its properties. */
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
      return expandItem((this as Marked)[WIRED], item, open);
    },
    moveInto(this: TreeHost, items: Iterable<Element>, to: Element | null, before?: Element | null): boolean {
      return moveInto((this as Marked)[WIRED], items, to, before);
    },
    takeDrag(this: TreeHost, event: DragEvent, data: unknown, may: (to: Element | null, before: Element | null) => boolean = () => true): boolean {
      return (this as Marked)[WIRED]?.takeDrag?.(event, data, may) ?? false;
    },
  },
} as const;

export const listOf = (host: Element): HTMLElement | null => host.querySelector<HTMLElement>(':scope > ul, :scope > ol');

/** The tag's: its options are its declared attributes, which an effect that reads them follows, and its functions are its properties. */
const wayOf = (host: TreeHost): Way => ({
  subject: '<vera-tree>',
  prefix: '',
  selection: () => host.selection,
  movable: () => host.movable,
  acceptsFiles: () => host.acceptsFiles,
  isOpen: () => host.isOpen,
  mayMove: () => host.mayMove,
  keep: (wired) => {
    (host as Marked)[WIRED] = wired;
  },
});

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
  else serve(host, tree, effect, wayOf(host));
};

/** With no list yet: its own function, so a tree that has one makes no closure for this. */
const wait = (host: TreeHost): void =>
  /*@__NOINLINE__*/ latePart(
    effect,
    host,
    () => listOf(host),
    (tree, begin) => serve(host, tree, begin, wayOf(host)),
    () => {
      if (__DEV__) console.warn(diagnostic('tree', '<vera-tree>', 'tree-no-list', __DEV__ && PROSE['tree-no-list']()));
    },
  );
