/**
 * **The `./filter` entry: registers <vera-data-grid> with rows that are filtered as one types**, in place of `.`, which carries none of it. A grid with no
 * `data-vera-part="search"` in it is as with `.`. Imported after the plain entry it can change nothing, since the tag is taken, and development
 * says so (`data-grid-filter-too-late`).
 */
import { define } from '@verajs/core';
import { diagnostic, SHARED } from '@verajs/shared-utils';
import { filtering } from './data-grid/filter.js';
import { PROSE } from './diagnostics.js';
import { FILTERS, options, setupWith } from './element.js';
import type { DataGridCancelDetail, DataGridEditDetail, DataGridFilterDetail } from './types.js';

export type { DataGridCancelDetail, DataGridEditDetail, DataGridFilterDetail } from './types.js';

interface Taken extends CustomElementConstructor { [FILTERS]?: boolean }
const taken = customElements.get(options.tag) as Taken | undefined;
if (taken === undefined || (__DEV__ && (taken as unknown as Record<symbol, unknown>)[Symbol.for('vera.hot')] === true)) {
  define(options, setupWith(filtering));
  /** For the plain entry, which stands down to this one without a word. */
  if (__DEV__) (customElements.get(options.tag) as Taken)[FILTERS] = true;
} else if (__DEV__ && typeof console !== 'undefined') {
  if (taken[FILTERS]) console.warn(diagnostic('data-grid', `<${options.tag}>`, 'defined-twice', __DEV__ && SHARED.definedTwice('@vera-components/data-grid', 'element')));
  else console.warn(diagnostic('data-grid', `<${options.tag}>`, 'data-grid-filter-too-late', __DEV__ && PROSE['data-grid-filter-too-late']()));
}

/** The class that serves the tag: the registered one, so `instanceof` tells the truth under a stand-down. */
export const element = customElements.get(options.tag);

declare global {
  /** The tag and the events of the plain entry, which a page with this one does not import, and its own. */
  // eslint-disable-next-line no-restricted-syntax -- HTMLElementTagNameMap is the DOM library's interface; only an interface merges into it
  interface HTMLElementTagNameMap {
    'vera-data-grid': HTMLElement;
  }
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    beforecelledit: CustomEvent<DataGridEditDetail>;
    celledit: CustomEvent<DataGridEditDetail>;
    celleditcancel: CustomEvent<DataGridCancelDetail>;
    gridfilter: CustomEvent<DataGridFilterDetail>;
  }
}
