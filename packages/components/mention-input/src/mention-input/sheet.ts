/**
 * **<vera-mention-input>'s rules**, adopted into the host's own root, keyed on the element's own marks (never the tag, so
 * `defineAs` looks the same) and at zero specificity, so any rule of the page wins. Kept under `data-vera-look="none"`: the host is a
 * positioned block, which the caret's place is written against, and the list scrolls inside itself. The field keeps the page's own look.
 */
import { suggestionLook } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraMentionInput$';
export const MARK = 'data-vera-mention';

const { kept, look, fade, forced } = suggestionLook(MARK);
const HIDDEN = '[hidden]:not([hidden="until-found"])';

export const LOOK =
  `:where([${MARK}-host]){display:block;position:relative}` +
  kept +
  look +
  fade +
  `@media (forced-colors:active){${forced}}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  `:where([${MARK}-host]${HIDDEN},[${MARK}]${HIDDEN}){display:none}`;
