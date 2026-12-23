/**
 * **The textarea's look, one rule set**, adopted once into the document when the package is imported (and into a
 * shadow root by `adopt(root)`), on the `<textarea>` the author writes: there is no element of ours around it, so the
 * textarea stays the form's own (name, reset, restore, validity, autofill, `<fieldset disabled>`, all native).
 *
 * - **Keyed on our mark** (`textarea[data-vera-textarea]`), never a bare `textarea`, so a page's other textareas are
 *   untouched. The mark's value is the scale: `sm` and `lg` around the page's size, anything else `md`.
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"` on the
 *   textarea or around it drops the look.
 * - **Input's look, one family**: the same hairline border, radius, surface, text and focus tokens, the same danger edge
 *   on `aria-invalid="true"` (which `<vera-field>` sets while it shows an error) or `:user-invalid`, the same disabled
 *   fade, reduced motion and forced colors. `font: inherit`, because a textarea does not inherit the page's font.
 * - **Resize is vertical**: a horizontal drag breaks the layout around the box (the survey's Carbon and Primer default).
 *
 * **Auto-grow is `data-vera-autosize`, CSS only** (`field-sizing: content`: Chrome 123, Firefox 152, Safari 26.2), so it
 * costs no script per textarea and fights no resize observer. Under it the engine ignores `rows`, so the floor is
 * restated as rules: `rows="1"` to `rows="10"` (2, the HTML default, when there is none) as that many lines of content.
 * The width is the text's too, so an empty one was one letter wide: at least 20 letters, as wide as `cols` makes one with none.
 * Those rules set `box-sizing: content-box`, so `min-block-size` counts lines only, whatever the padding and border,
 * and they hold under `data-vera-look="none"` too: the grow is behavior, not look. The box-sizing is `textarea[…]`
 * (0,1,1), not zero specificity, because a page's `*, ::before, ::after { box-sizing: border-box }` would otherwise turn
 * the floor into lines minus padding: in a shadow root always, in a document where that reset is in a layer named before `vera`
 * (one in no layer wins). The floors are `:where`, so a page's class sets its own. A content box is wider
 * than its `width` by its padding and border, so `width: 100%` would overflow: `max-inline-size` is the room there is
 * (`stretch`, by each engine's older name too). A `rows` outside 1–10 gets no floor rule: write `min-block-size: <n>lh` on it.
 * A cap is the author's: `max-block-size: 8lh` scrolls past eight lines (overflow is never touched).
 *
 * **No resize handle under auto-grow**: a drag writes an inline `height`, and from then on the box no longer grows
 * (headed Chromium 159 and Firefox 159: dragged to 87px, then eight lines of text left it at 87px and scrolling). A
 * handle that silently ends the growth is worse than none.
 */

import { BORDER_CONTROL, DANGER, FG, FG_MUTED, FOCUS, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraTextareaLook$';

/** The served textarea, unless it or anything around it opted out of the look, in `state`. */
const served = (more = ''): string => `:where(textarea[data-vera-textarea]:not([data-vera-look="none"],[data-vera-look="none"] *)${more})`;

/** The floor for `rows="n"` under auto-grow: n lines of content (2 with no `rows`, the HTML default). */
const floor = (rows: number): string => `:where(textarea[data-vera-autosize][rows="${rows}"]){min-block-size:${rows}lh}`;

const ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const LOOK =
  `${served()}{box-sizing:border-box;margin:0;padding:.5em .75em;vertical-align:top;resize:vertical;` +
  `border-style:solid;border-width:max(.0625em,1px);border-color:${BORDER_CONTROL};border-radius:${RADIUS};` +
  `background:${SURFACE};color:${FG};font:inherit;line-height:1.5;transition:border-color .15s,outline-color .15s}` +
  `${served('[data-vera-textarea="sm"]')}{font-size:.875em}` +
  `${served('[data-vera-textarea="lg"]')}{font-size:1.125em}` +
  `${served()}::placeholder{color:${FG_MUTED};opacity:1}` +
  `${served(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${served(':is([aria-invalid="true"],:user-invalid)')}{border-color:${DANGER}}` +
  `${served(':disabled')}{opacity:.5;cursor:not-allowed;resize:none}` +
  `@media (prefers-reduced-motion:reduce){${served()}{transition:none}}` +
  `@media (forced-colors:active){${served(':focus-visible')}{outline-color:Highlight}}` +
  /** From here on, what holds with the look off too. */
  'textarea[data-vera-autosize]{field-sizing:content;box-sizing:content-box;resize:none}' +
  ':where(textarea[data-vera-autosize]){max-inline-size:-moz-available;max-inline-size:-webkit-fill-available;max-inline-size:stretch}' +
  ':where(textarea[data-vera-autosize]){min-inline-size:min(20ch,100%)}' +
  ':where(textarea[data-vera-autosize]:not([rows])){min-block-size:2lh}' +
  ROWS.map(floor).join('');
