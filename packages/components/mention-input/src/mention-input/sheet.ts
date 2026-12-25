/**
 * **<vera-mention-input>'s rules**, adopted into the host's own root, keyed on the element's own marks (never the tag, so
 * `defineAs` looks the same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. Kept under
 * `data-vera-look="none"`: the host is a positioned block, which the caret's place is written against, and the list scrolls inside itself. The field keeps
 * the page's own look.
 */
import { ACCENT, suggestionKept, suggestionLook } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraMentionInput$';
/** On the host: the tag, or the page's own box, which writes it. */
export const MARK = 'data-vera-mention-input';
/** On what is ours inside it. */
export const PART = 'data-vera-mention-input-part';

const HOST = `[${MARK}]`;
const { look, fade, forced } = suggestionLook(PART, HOST);
const HIDDEN = '[hidden]:not([hidden="until-found"])';

export const LOOK =
  look +
  fade +
  `@media (forced-colors:active){${forced}}` +
  /* From here on, what holds with the look off too. */
  `:where(${HOST}){display:block;position:relative}` +
  suggestionKept(PART) +
  /** The marks: over the field, taking no pointer, its text transparent; a mention tinted with the accent, its corners round on each line. */
  `:where([${PART}="marks"]){position:absolute;box-sizing:border-box;margin:0;border-style:solid;border-color:transparent;overflow:hidden;pointer-events:none;color:transparent}` +
  `:where([${PART}="marks"] mark){color:transparent;background:color-mix(in srgb,${ACCENT} 22%,transparent);border-radius:3px;-webkit-box-decoration-break:clone;box-decoration-break:clone}` +
  `:where([${PART}="marks"][${PART}-line]){display:flex;align-items:center}` +
  `:where(${HOST}[data-vera-look="none"] [${PART}="marks"],${HOST} [data-vera-look="none"] [${PART}="marks"]){display:none}` +
  `@media (forced-colors:active){:where([${PART}="marks"] mark){background:none;border-block-end:2px solid Highlight}}` +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where(${HOST}${HIDDEN},[${PART}]${HIDDEN}){display:none}`;
