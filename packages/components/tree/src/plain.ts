/**
 * **The `./plain` entry: your own nested `<ul data-vera-tree>` or `<ol>` as a tree view, with no element of ours and no core.** The look is `tree.css`, which the page links. Importing this
 * serves the document (its one side effect); `adopt(root)` a shadow root. The tag's methods are functions here, with the list first.
 */
import { adoptMarked, type Begin, type Marked, serveMarked } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { expandItem, moveInto as moveItemsInto } from './tree/calls.js';
import { filterTree } from './tree/filter.js';
import { renameItem } from './tree/rename.js';
import { serve } from './tree/serve.js';
import { undress } from './tree/undress.js';
import type { TreeMayMove, Wired } from './types.js';

interface Own extends HTMLElement { _$veraTreeWired$?: Wired | undefined; _$veraTreeMayMove$?: TreeMayMove | null }
/** One of the served tree's own: run now, and again when an option changes. */
type Run = { fn: Parameters<Begin>[0]; end: (() => void) | void | undefined };

const TREE: Marked = {
  key: '_$veraTreePlain$',
  heard: 'vera-tree-heard',
  mark: 'data-vera-tree',
  serve: (list: Own) => {
    if (list.localName !== 'ul' && list.localName !== 'ol') {
      if (__DEV__) console.warn(diagnostic('tree', '[data-vera-tree]', 'tree-no-list', __DEV__ && PROSE['tree-no-list']()));
      return () => {};
    }
    const option = (name: string): string | null => {
      const text = list.getAttribute(`data-vera-${name}`);
      return text === 'false' ? null : text;
    };
    const runs: Run[] = [];
    serve(list, list, (fn) => void runs.push({ fn, end: fn() }), {
      subject: '[data-vera-tree]',
      prefix: 'data-vera-',
      selection: () => option('selection'),
      movable: () => option('movable'),
      acceptsFiles: () => option('accepts-files'),
      /** `aria-expanded` on the item says it, in the markup. */
      isOpen: () => null,
      mayMove: () => list._$veraTreeMayMove$,
      keep: (wired) => {
        list._$veraTreeWired$ = wired;
      },
    });
    const stop = (): void => {
      for (const run of runs) run.end?.();
    };
    const options = new MutationObserver(() => {
      stop();
      for (const run of runs) run.end = run.fn();
    });
    options.observe(list, { attributeFilter: ['data-vera-selection', 'data-vera-movable', 'data-vera-accepts-files'] });
    return () => {
      options.disconnect();
      stop();
      list._$veraTreeWired$ = undefined;
      undress(list);
    };
  },
};

/** What serves `list`, from now on where nothing does yet: a page may call in the task that adds it. */
const wiredOf = (list: Own): Wired | undefined => {
  serveMarked(list, TREE);
  return list._$veraTreeWired$;
};

/** Shows the items whose label holds `text` and the branches around them; answers how many match. Empty: no filter. */
export const filter = (list: HTMLElement, text = ''): number => {
  const wired = wiredOf(list);
  return wired === undefined ? 0 : filterTree(wired, String(text));
};
/** Opens a field for the item's name; answers whether it is open. */
export const rename = (list: HTMLElement, item: Element): boolean => {
  const wired = wiredOf(list);
  return wired !== undefined && renameItem(wired, item);
};
/** Opens or closes a branch; answers whether it is as asked. */
export const expand = (list: HTMLElement, item: Element, open = true): boolean => expandItem(wiredOf(list), item, open);
/** Moves items into a branch, or to the top level for null, in front of `before` or to the end; answers whether they moved. */
export const moveInto = (list: HTMLElement, items: Iterable<Element>, to: Element | null, before?: Element | null): boolean => moveItemsInto(wiredOf(list), items, to, before);
/** Gives the tree a drag that began outside it, in its `dragstart`; answers whether the tree took it. */
export const takeDrag = (list: HTMLElement, event: DragEvent, data: unknown, may: (to: Element | null, before: Element | null) => boolean = () => true): boolean =>
  wiredOf(list)?.takeDrag?.(event, data, may) ?? false;
/** Whether a person may move items there is `may`'s word, by a drag or by the keys; null: wherever they can go. */
export const allowMoves = (list: HTMLElement, may: TreeMayMove | null): void => {
  (list as Own)._$veraTreeMayMove$ = may;
};

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => void adoptMarked(root, TREE);

if (typeof document !== 'undefined') adopt(document);

export type { Checks, RenameField, Sifted, TreeDropDetail, TreeFilesDetail, TreeIsOpen, TreeLoadDetail, TreeMayMove, TreeMoveDetail, TreeReason, TreeRenameDetail, TreeRenameEndDetail, TreeSelectDetail, TreeSelectKind, TreeToggleDetail, Way, Wired } from './types.js';
