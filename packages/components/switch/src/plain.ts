/**
 * **The `./plain` entry: development's checks of your own `<input type="checkbox" role="switch" data-vera-switch>`, and nothing else.** A switch needs no script: the
 * input, its role and `switch.css` are all of it. So this file does nothing in production, and is there so that every plain form is imported the same way.
 */
import { listenIn } from '@verajs/components-utils';
import { watchMarks } from './switch/checks.js';

/** Development: looks at the switches of `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => {
  if (__DEV__ && listenIn(root, '_$veraSwitchPlain$', [], () => {})) watchMarks(root);
};

if (__DEV__ && typeof document !== 'undefined') adopt(document);
