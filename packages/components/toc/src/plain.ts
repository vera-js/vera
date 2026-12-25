/**
 * **The `./plain` entry: your own `<nav data-vera-toc>` with the link of the section being read marked as current, with no element of ours and no core.** The look is `toc.css`, which the page
 * links. Importing this serves the document (its one side effect); `adopt(root)`
 * a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './toc/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => void adoptMarked(root, { key: '_$veraTocPlain$', heard: 'vera-toc-heard', mark: 'data-vera-toc', serve: (host, gone) => serve(host, '[data-vera-toc]', gone) });

if (typeof document !== 'undefined') adopt(document);
