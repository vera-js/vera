/** **The page's own grids found by their mark**, for `./plain` and `./plain-filter`. */
import { adoptMarked } from '@verajs/components-utils';
import { gridding } from './serve.js';
import type { Extra } from '../types.js';

/** Serves `root`, once for both entries: false where one of them has it. */
export const adoptGrids = (root: Document | ShadowRoot, extra?: Extra): boolean =>
  adoptMarked(root, {
    key: '_$veraDataGridPlain$',
    heard: 'vera-data-grid-heard',
    mark: 'data-vera-data-grid',
    /** The editor's box has the mark too, for the look. */
    serve: (host, gone) => (host.getAttribute('data-vera-part') === 'editor' ? () => {} : gridding(host, { subject: '[data-vera-data-grid]', prefix: 'data-vera-', gone }, extra)),
  });
