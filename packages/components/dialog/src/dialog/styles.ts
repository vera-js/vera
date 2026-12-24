/**
 * **`<vera-dialog>`'s sheet**, adopted by the element into its root (`adoptOwnSheet`, menu's and tabs' way). Every rule
 * is keyed on our mark on the author's own `<dialog>` (`[data-vera-part="dialog"]` inside `[data-vera-dialog]`) and is
 * zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 * `data-vera-look="none"` on the host drops the look and keeps the scroll lock and the placement.
 *
 * **Two sheets.** `LOCK` (the page's scroll lock) is adopted into the DOCUMENT: it styles the root element, which a sheet
 * in a shadow root cannot reach, so a dialog inside another component's shadow root still locks the page. `LOOK` is
 * adopted into the host's own root, beside the dialog it styles.
 *
 * **Placement** is the host's `placement` attribute, read by CSS alone: `end` and `start` dock the dialog to that inline
 * edge at full block size, `top` and `bottom` to the block start and end at full inline size (a drawer), each sliding in
 * from its own edge. Under 640 px a host's `placement-narrow` is its placement. **Scroll lock**: the
 * page does not scroll while a modal is open (`:has(dialog:modal)` on the root), keeps its scrollbar's room when it had a
 * scrollbar (the element marks the root `data-vera-scrolled` at open; a gutter on a page that never scrolled would move
 * it), and the dialog's own scrolling does not chain to it. **Entry** fades (or slides) in by `@starting-style` on
 * every engine; the **exit** runs where the engine can transition `display` and `overlay`, and is instant elsewhere
 * (Firefox). Reduced motion: no animation.
 */
import { lookOf } from './look.js';
import { RULES as WORKS, TAG } from './styles.structure.js';

export { GUTTER, LOCK, LOCK_SHEET } from './styles.structure.js';

export const SHEET = '_$veraDialog$';

/** What it works by last, so that a rule that places wins over the look's. */
export const RULES = lookOf(TAG) + WORKS;
