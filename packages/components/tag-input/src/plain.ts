/**
 * **The `./plain` entry: your own `<fieldset data-vera-tag-input>` of checkboxes and a text input as a tag field, with no element of ours and no core.** The look is `tag-input.css`, which
 * the page links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './tag-input/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void =>
  void adoptMarked(root, { key: '_$veraTagInputPlain$', heard: 'vera-tag-input-heard', mark: 'data-vera-tag-input', serve: (host, gone) => serve(host, '[data-vera-tag-input]', 'data-vera-', gone) });

if (typeof document !== 'undefined') adopt(document);
