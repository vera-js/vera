/**
 * **The `./plain-filter` entry: `./plain` with rows that are filtered as one types**, in place of it. Imported after the plain entry it can change nothing, since the page is served, and
 * development says so (`data-grid-filter-too-late`).
 */
import { diagnostic } from '@verajs/shared-utils';
import { filtering } from './data-grid/filter.js';
import { adoptGrids } from './data-grid/mark.js';
import { PROSE } from './diagnostics.js';

type Root = (Document | ShadowRoot) & { _$veraDataGridFilters$?: boolean };

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => {
  if (adoptGrids(root, filtering)) (root as Root)._$veraDataGridFilters$ = true;
  else if (__DEV__ && !(root as Root)._$veraDataGridFilters$) console.warn(diagnostic('data-grid', '[data-vera-data-grid]', 'data-grid-filter-too-late', __DEV__ && PROSE['data-grid-filter-too-late']()));
};

if (typeof document !== 'undefined') adopt(document);
