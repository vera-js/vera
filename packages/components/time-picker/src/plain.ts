/**
 * **The `./plain` entry: your own `<div data-vera-time-picker>` around a time input as a list of times for it, with no element of ours and no core.** The look is `time-picker.css`, which
 * the page links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './time-picker/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. An engine with no popovers keeps the input as it is. */
export const adopt = (root: Document | ShadowRoot): void =>
  void adoptMarked(root, {
    key: '_$veraTimePickerPlain$',
    heard: 'vera-time-picker-heard',
    mark: 'data-vera-time-picker',
    serve: (host) => (typeof host.showPopover === 'function' ? serve(host, '[data-vera-time-picker]', 'data-vera-') : () => {}),
  });

if (typeof document !== 'undefined') adopt(document);
