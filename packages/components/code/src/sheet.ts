/**
 * **Code's look, one rule set**, on what the author writes: `data-vera-code` on a `<code>`, `<samp>` or `<pre>`, or on a box of
 * prose, where it styles every `code`, `samp` and `pre` inside. Keyed on our mark, at zero specificity (`:where`), so a page's rule wins: in a document any
 * in no layer, in a shadow root any with a weight; `data-vera-look="none"` drops it.
 *
 * - **Inline code is a quiet tint**, from the text's own color, with no edge: the bordered, raised box is a key (`<kbd>`, kbd's
 *   keycap look), so the two never read as one at the same size. Its size is the libraries' 87.5%, rounded to a whole pixel
 *   where the engine has `round()` (Web Awesome's), so a monospace face does not land between pixels; it wraps anywhere
 *   (`break-spaces`, Primer's), so a long name never pushes the page sideways. Its pieces on two lines are not each rounded: with
 *   `box-decoration-break: clone` Chromium 159 broke the name without counting the end padding each piece then has, and it stood
 *   3px past its box.
 * - **A block** (`pre`) scrolls sideways instead of wrapping, keeps its spaces, a tab is two, and the shared radius; the
 *   `code` inside it is the block's text, not a second tint.
 * - **One monospace stack** (components-utils' `MONO`), which otp-input's boxes use too.
 * - **A transparent edge**, which forced colors draw, keeps the code bounded there, where a fill is painted away.
 */
import { FG, MONO, RADIUS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraCodeLook$';

const OFF = ':not([data-vera-look="none"],[data-vera-look="none"] *)';
/** Inline code: marked itself, or in a marked box, never inside a block. */
const INLINE = `:where(:is(code,samp)[data-vera-code]${OFF},[data-vera-code]${OFF} :is(code,samp):not(pre *))`;
const BLOCK = `:where(pre[data-vera-code]${OFF},[data-vera-code]${OFF} pre)`;
const TINT = `color-mix(in srgb,${FG} 8%,transparent)`;

export const LOOK =
  `${INLINE},${BLOCK}{font-family:${MONO};font-size:.875em;font-size:round(.875em,1px)}` +
  `${INLINE}{padding:.125em .3em;border:1px solid transparent;border-radius:calc(${RADIUS} * .5);background:${TINT};white-space:break-spaces;overflow-wrap:anywhere}` +
  `${BLOCK}{box-sizing:border-box;margin:1em 0;padding:1em;border:1px solid transparent;border-radius:${RADIUS};background:${TINT};overflow-x:auto;white-space:pre;tab-size:2;line-height:1.5}` +
  /** From here on, what holds with the look off too. */
  ':where(pre[data-vera-code] code,[data-vera-code] pre code){font-size:1em;padding:0;border:0;background:none}';
