/**
 * **The breadcrumb's look, one rule set**, on the `<nav>` and list the author writes: `data-vera-breadcrumb` is on the `<nav>`.
 *
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; a separator's rule weighs its
 *   one pseudo-element. `data-vera-look="none"` on the `<nav>` drops the look.
 * - **The separator is generated content with empty alternative text**, so a screen reader hears the links and no slashes. The
 *   declaration without the text comes first, for an engine that refuses the other whole.
 *   The default is a chevron drawn by borders, which turns with the writing direction; `data-vera-divider="slash"` is a slash.
 * - **The current page** is the author's `aria-current="page"`: heavier and never color alone.
 */
import { FG, FG_MUTED, FOCUS, RADIUS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraBreadcrumbLook$';

const at = (inside = ''): string => `:where([data-vera-breadcrumb]:not([data-vera-look="none"])${inside})`;
/** The list is the `<nav>`'s child and a link its item's: a list inside an item is the author's own. */
const LIST = '>:is(ol,ul)';
/** After the first that shows. */
const LATER = `${LIST}>li:nth-child(n+2 of :not([hidden]:not([hidden="until-found"])))`;

export const LOOK =
  `${at(LIST)}{display:flex;flex-wrap:wrap;align-items:center;gap:.25em;margin:0;padding:0;list-style:none}` +
  `${at(`${LIST}>li`)}{display:inline-flex;align-items:center;gap:.25em;min-inline-size:0;color:${FG_MUTED}}` +
  `${at(`${LIST}>li>a`)}{display:inline-flex;align-items:center;min-block-size:24px;padding-inline:.25em;border-radius:calc(${RADIUS} * .5);color:inherit;text-underline-offset:.2em}` +
  `${at(`${LIST}>li>a:hover`)}{color:${FG}}` +
  `${at(`${LIST}>li>a:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:1px}` +
  `${at(`${LIST}>li>[aria-current="page"]`)}{color:${FG};font-weight:600;text-decoration:none;padding-inline:.25em}` +
  `${at(`:not([data-vera-divider],[data-separator])${LATER}`)}::before{content:"";flex:none;box-sizing:border-box;inline-size:.4em;block-size:.4em;margin-inline:.25em;` +
  'border:solid currentColor;border-width:1.5px 1.5px 0 0;transform:rotate(45deg)}' +
  `${at(`:not([data-vera-divider],[data-separator])${LATER}:dir(rtl)`)}::before{transform:rotate(45deg) scale(-1)}` +
  `${at(`:is([data-vera-divider="slash"],[data-separator="slash"])${LATER}`)}::before{content:"/";content:"/" / ""}` +
  /* From here on, what holds with the look off too. */
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-breadcrumb] :is(ol,ul,li,a)[hidden]:not([hidden="until-found"])){display:none}';
