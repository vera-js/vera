/**
 * **The `./plain` entry: your own `<div data-vera-mention-input>` around a `<textarea>` or a text input and its `<datalist>`, with names and tags while typing, and no element of ours and no
 * core.** The look is `mention-input.css`, which the page links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './mention-input/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. An engine with no popovers keeps the field as it is. */
export const adopt = (root: Document | ShadowRoot): void =>
  void adoptMarked(root, {
    key: '_$veraMentionInputPlain$',
    heard: 'vera-mention-input-heard',
    mark: 'data-vera-mention-input',
    serve: (host, gone) => (typeof host.showPopover === 'function' ? serve(host, '[data-vera-mention-input]', 'data-vera-', gone) : () => {}),
  });

if (typeof document !== 'undefined') adopt(document);

export type { MentionQueryDetail, MentionSelectDetail } from './types.js';
