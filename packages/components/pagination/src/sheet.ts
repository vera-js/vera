/**
 * **The pagination's look, one rule set**, on the `<nav>` and list of links or buttons the author writes:
 * `data-vera-pagination` is on the `<nav>`.
 *
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. `data-vera-look="none"` on the
 *   `<nav>` drops the look.
 * - **The current page** is the author's `aria-current="page"`: an edge and a heavier number, never color alone.
 * - Each target is at least 24px (2.25em on a 16px page is 36px). The numbers keep one width, so a row does not shift as
 *   the page changes. `data-orientation` is not read: a list of pages is a row, and wraps.
 */
import { ACCENT, BORDER_CONTROL, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraPaginationLook$';

const at = (inside = ''): string => `:where([data-vera-pagination]:not([data-vera-look="none"])${inside})`;
/** The list is the `<nav>`'s child and a target its item's: a list inside an item is the author's own. */
const LIST = '>:is(ol,ul)';
const ITEM = `${LIST}>li>:is(a,button)`;
/** The page size and the page to go to: a form of the author's, the `<nav>`'s child, which works with no script. */
const CONTROL = '>form :is(select,input,button)';

export const LOOK =
  `${at(LIST)}{display:flex;flex-wrap:wrap;align-items:center;gap:.25em;margin:0;padding:0;list-style:none}` +
  `${at(`${LIST}>li`)}{color:${FG_MUTED};font-variant-numeric:tabular-nums}` +
  `${at(ITEM)}{display:inline-grid;place-items:center;box-sizing:border-box;min-inline-size:max(24px,2.25em);min-block-size:max(24px,2.25em);padding-inline:.5em;` +
  `border:1px solid transparent;border-radius:${RADIUS};background:none;color:${FG};font:inherit;text-decoration:none;cursor:pointer}` +
  `${at(`${LIST}>li>:is(a[href],button:enabled):hover`)}{background:${HOVER}}` +
  `${at(`${ITEM}:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:1px}` +
  `${at(`${LIST}>li>[aria-current="page"]`)}{border-color:${ACCENT};font-weight:700}` +
  `${at(`${LIST}>li>:is(button:disabled,a:not([href]):not([aria-current]))`)}{color:${FG_MUTED};opacity:.5;cursor:default}` +
  `${at('>form')}{display:flex;flex-wrap:wrap;align-items:center;gap:.25em .75em;margin-block:.5em 0}` +
  `${at(CONTROL)}{box-sizing:border-box;min-block-size:max(24px,2.25em);padding-inline:.5em;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};` +
  `background:${SURFACE};color:${FG};font:inherit;font-variant-numeric:tabular-nums}` +
  `${at('>form input')}{inline-size:5em}` +
  `${at(`${CONTROL}:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:1px}` +
  `@media (forced-colors:active){${at(`${LIST}>li>[aria-current="page"]`)}{border-color:Highlight}}` +
  /** From here on, what holds with the look off too. */
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-pagination] :is(ol,ul,li,a,button,form)[hidden]:not([hidden="until-found"])){display:none}';
