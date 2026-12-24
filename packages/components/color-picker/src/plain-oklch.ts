/**
 * **The `./plain-oklch` entry: your own `<div data-vera-color-picker>` around a text field, with an OKLCH area where it asks for `data-vera-space="oklch"`, in place of `./plain`, which carries none of that.** The look is
 * `color-picker.css`, which the page links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked, adoptRules } from '@verajs/components-utils';
import { OKLCH, RULES } from './color-picker/oklch.js';
import { serve } from './color-picker/serve.js';
import { HSV } from './color-picker/space.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => {
  const first = adoptMarked(root, { key: '_$veraColorPickerPlain$', heard: 'vera-color-picker-heard', mark: 'data-vera-color-picker', serve: (host) => serve(host, '[data-vera-color-picker]', 'data-vera-', (name) => (name === 'oklch' ? OKLCH : HSV)) });
  if (first) adoptRules(root, RULES);
};

if (typeof document !== 'undefined') adopt(document);
