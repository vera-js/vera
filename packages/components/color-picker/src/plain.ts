/**
 * **The `./plain` entry: your own `<div data-vera-color-picker>` around a text field as a color picker, with no element of ours and no core.** The look is
 * `color-picker.css`, which the page links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './color-picker/serve.js';
import { HSV } from './color-picker/space.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => {
  void adoptMarked(root, { key: '_$veraColorPickerPlain$', heard: 'vera-color-picker-heard', mark: 'data-vera-color-picker', serve: (host) => serve(host, '[data-vera-color-picker]', 'data-vera-', () => HSV) });
};

if (typeof document !== 'undefined') adopt(document);
