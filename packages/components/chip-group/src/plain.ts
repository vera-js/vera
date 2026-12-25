/**
 * **The `./plain` entry: your own `<div data-vera-chip-group>` around your chips as one tab stop, with no element of ours and no core.** The look is `chip-group.css`, which the page links. Importing this serves the document (its one side effect); `adopt(root)`
 * a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './chip-group/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => void adoptMarked(root, { key: '_$veraChipGroupPlain$', heard: 'vera-chip-group-heard', mark: 'data-vera-chip-group', serve: (host) => serve(host, '[data-vera-chip-group]') });

if (typeof document !== 'undefined') adopt(document);
