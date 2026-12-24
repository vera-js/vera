/**
 * **The `./plain` entry: your own `<div data-vera-combobox>` around an `<input list>` and its `<datalist>` as a text field with suggestions, with no element of ours and no core.** The look is
 * `combobox.css`, which the page links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './combobox/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. An engine with no popovers keeps its own datalist. */
export const adopt = (root: Document | ShadowRoot): void =>
  void adoptMarked(root, {
    key: '_$veraComboboxPlain$',
    heard: 'vera-combobox-heard',
    mark: 'data-vera-combobox',
    serve: (host, gone) => (typeof host.showPopover === 'function' ? serve(host, '[data-vera-combobox]', 'data-vera-', gone) : () => {}),
  });

if (typeof document !== 'undefined') adopt(document);

export type * from './types.js';
