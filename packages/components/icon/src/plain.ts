/**
 * **The `./plain` entry: development's checks of your own `<svg data-vera-icon>`, and nothing else.** An icon needs no script: the `<svg>`, what a screen reader is told of it
 * and `icon.css` are all of it. So this file does nothing in production, and is there so that every plain form is imported the same way.
 */
import { watchIcons } from './icon/checks.js';

/** Development: looks at the icons of `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => {
  if (__DEV__) watchIcons(root);
};

if (__DEV__ && typeof document !== 'undefined') adopt(document);
