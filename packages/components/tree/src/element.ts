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
import type { TreeHost, Way, Wired } from './types.js';

export type { TreeToggleDetail } from './types.js';

/** On a host: its connected tree, for the methods. Private to this copy: one class serves an element. */
const WIRED = Symbol('tree.wired');
interface Marked extends HTMLElement { [WIRED]?: Wired }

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
