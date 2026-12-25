/**
 * **The `./plain` entry: your own `<div data-vera-virtual-list data-vera-count="10000">` around a `<ul>` as a list that renders only the rows near what is seen, with no element of ours and
 * no core.** `virtual-list.css` holds the rules it works by, and the page links it. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked, type Marked, serveMarked } from '@verajs/components-utils';
import type { Served, VirtualListBlock, VirtualListRange } from './types.js';
import { NONE, serve } from './virtual-list/serve.js';

interface Own extends HTMLElement { _$virtualList$?: Served | undefined }

const LIST: Marked = {
  key: '_$veraVirtualListPlain$',
  heard: 'vera-virtual-list-heard',
  mark: 'data-vera-virtual-list',
  serve: (host: Own) => {
    /** Taken once by what serves it: a change of either serves it anew. */
    const start = (): Served => (host._$virtualList$ = serve(host, host.getAttribute('data-vera-orientation'), host.getAttribute('data-vera-columns'), '[data-vera-virtual-list]', 'data-vera-'));
    let served = start();
    const options = new MutationObserver((records) => {
      if (records.some(({ attributeName }) => attributeName === 'data-vera-orientation' || attributeName === 'data-vera-columns')) {
        served.release();
        served = start();
      } else served.refresh();
    });
    options.observe(host, { attributeFilter: ['data-vera-count', 'data-vera-estimate', 'data-vera-overscan', 'data-vera-orientation', 'data-vera-columns'] });
    return () => {
      options.disconnect();
      served.release();
      host._$virtualList$ = undefined;
    };
  },
};

/** What serves `list`, from now on where nothing does yet: a page may call in the task that adds it. */
const servedOf = (list: Own): Served | undefined => {
  serveMarked(list, LIST);
  return list._$virtualList$;
};

/** Brings a row to a place in the view. Its neighbors may not be measured yet: it is put right as they are. */
export const scrollToIndex = (list: HTMLElement, index: number, { block = 'start' }: { block?: VirtualListBlock } = {}): void => servedOf(list)?.scrollToIndex(index, block);
/** Rows went and came: the sizes of the others stay theirs, and what is seen stays in view. It writes `data-vera-count`. */
export const splice = (list: HTMLElement, at: number, removed: number, added: number): void => servedOf(list)?.splice(at, removed, added);
/** The last `virtualrange`'s detail, for a page that comes to the list late. */
export const rangeOf = (list: HTMLElement): VirtualListRange => servedOf(list)?.range() ?? { ...NONE };

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => void adoptMarked(root, LIST);

if (typeof document !== 'undefined') adopt(document);

export type { VirtualListBlock, VirtualListRange } from './types.js';
