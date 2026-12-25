/**
 * **The `./plain` entry: your own `<div data-vera-gradient-editor>` around a text field as a gradient editor, with no element of ours and no core.** The look is `gradient-editor.css`, which
 * the page links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serve } from './gradient-editor/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void =>
  void adoptMarked(root, { key: '_$veraGradientEditorPlain$', heard: 'vera-gradient-editor-heard', mark: 'data-vera-gradient-editor', serve: (host) => serve(host, '[data-vera-gradient-editor]', 'data-vera-') });

if (typeof document !== 'undefined') adopt(document);
