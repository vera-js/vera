/**
 * **The `./plain` entry: your own `<div data-vera-date-picker>` around a date input, or a range's two, with a calendar for them.** No element of ours is around the input; the calendar in the
 * popover is `<vera-calendar>`, registered through its own package. The look is `date-picker.css`, which the page links. Importing this serves the document; `adopt(root)` a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import './calendar.js';
import { serve } from './date-picker/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. An engine with no popovers keeps the input as it is. */
export const adopt = (root: Document | ShadowRoot): void =>
  void adoptMarked(root, {
    key: '_$veraDatePickerPlain$',
    heard: 'vera-date-picker-heard',
    mark: 'data-vera-date-picker',
    serve: (host) => (typeof host.showPopover === 'function' ? serve(host, '[data-vera-date-picker]', 'data-vera-') : () => {}),
  });

if (typeof document !== 'undefined') adopt(document);
