/**
 * **The `./plain` entry: your own `<div data-vera-file-input>` around a file input as its drop zone, with the list of the chosen files, and no element of ours and no core.** The look is
 * `file-input.css`, which the page links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './file-input/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void =>
  void adoptMarked(root, { key: '_$veraFileInputPlain$', heard: 'vera-file-input-heard', mark: 'data-vera-file-input', serve: (host, gone) => serve(host, '[data-vera-file-input]', 'data-vera-', gone) });

if (typeof document !== 'undefined') adopt(document);

export type * from './types.js';
