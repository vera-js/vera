/**
 * **The separator's look, one rule set**, on what the author writes (`data-vera-separator`), keyed on our mark, never a bare
 * `<hr>`, at zero specificity (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"`
 * drops it.
 *
 * - **Across is the native `<hr>`**, which is a separator to assistive technology already, horizontal by default: no role is
 *   written. The engine's own `<hr>` is an inset, two-tone 2px groove; ours is one 1px line in the shared border token (every
 *   library read draws 1px, in its border color).
 * - **`data-vera-separator="vertical"`** on any element is a rule up the line it sits in, at least a line tall, beside the
 *   writing direction (`border-inline-start`). Its role is the author's: `role="separator" aria-orientation="vertical"`, or
 *   `role="none"` when it only decorates.
 * - **With words in it** (an element, not an `<hr>`, that holds text: "or") the line runs either side of them, a 1em arm at least.
 * - **Forced colors** draw the line in the system's color, which a border is given there by the engine.
 */
import { BORDER, FG_MUTED, SHOWN } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraSeparatorLook$';

const MARK = '[data-vera-separator]:not([data-vera-look="none"],[data-vera-look="none"] *)';
const at = (more = ''): string => `:where(${MARK}${more})`;
/** Words in it: not an `<hr>` (which holds none) and not vertical. */
const WORDS = at(':not(hr,[data-vera-separator="vertical"])');

export const LOOK =
  /** The element first: `[mark]hr` is no selector, and an engine drops the whole rule. */
  `:where(hr${MARK}){box-sizing:border-box;block-size:0;margin:1em 0;border:0;border-block-start:1px solid ${BORDER};color:inherit}` +
  `${at(`[data-vera-separator="vertical"]${SHOWN}`)}{display:inline-block;align-self:stretch;box-sizing:border-box;inline-size:0;min-block-size:1lh;` +
  `margin:0 .5em;vertical-align:middle;border:0;border-inline-start:1px solid ${BORDER}}` +
  `${at(`:not(hr,[data-vera-separator="vertical"])${SHOWN}`)}{display:flex;align-items:center;gap:.75em;margin:1em 0;color:${FG_MUTED};font-size:.875em}` +
  `${WORDS}::before,${WORDS}::after{content:"";flex:1 1 1em;min-inline-size:1em;border-block-start:1px solid ${BORDER}}`;
