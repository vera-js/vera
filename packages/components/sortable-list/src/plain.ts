/**
 * **The `./plain` entry: your own `<ul data-vera-sortable-list>` or `<ol>`, put in order by its user, with no element of ours and no core.** The look is `sortable-list.css`, which the
 * page links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './sortable-list/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void =>
  void adoptMarked(root, { key: '_$veraSortableListPlain$', heard: 'vera-sortable-list-heard', mark: 'data-vera-sortable-list', serve: (host) => serve(host, '[data-vera-sortable-list]', 'data-vera-') });

if (typeof document !== 'undefined') adopt(document);
