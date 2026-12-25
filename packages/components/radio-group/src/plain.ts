/**
 * **The `./plain` entry: your own `<fieldset data-vera-radio-group>` with the arrows, the states and the options of `<vera-radio-group>`, with no element of ours and no core.** The look is
 * `radio-group.css`, which the page links and which needs no script. The mark on anything else than a `<fieldset>` serves the first one in it. Importing this serves the document (its one side effect); `adopt(root)`
 * a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './radio-group/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => void adoptMarked(root, { key: '_$veraRadioGroupPlain$', heard: 'vera-radio-group-heard', mark: 'data-vera-radio-group', serve: (host) => serve(host, '[data-vera-radio-group]', (name) => host.matches(`[data-vera-${name}]:not([data-vera-${name}="false"])`)) });

if (typeof document !== 'undefined') adopt(document);
