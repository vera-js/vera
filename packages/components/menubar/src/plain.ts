/**
 * **The `./plain` entry: your own `<div data-vera-menubar>` over your own buttons and menus, with no element of ours and no core.** The menus are `@vera-components/menu/plain`'s, which the
 * page imports. The look is `menubar.css`, which it links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked } from '@verajs/components-utils';
import { serveBar } from './menubar/serve.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void =>
  void adoptMarked(root, { key: '_$veraMenubarPlain$', heard: 'vera-menubar-heard', mark: 'data-vera-menubar', serve: (host) => serveBar(host, '[data-vera-menubar]') });

if (typeof document !== 'undefined') adopt(document);
