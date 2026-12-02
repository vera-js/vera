/**
 * **The breadcrumb's look, one rule set**, on the `<nav>` and list the author writes: `data-vera-breadcrumb` is on the `<nav>`.
 *
 * - **Zero specificity** (`:where`), so any rule a page writes wins; a separator's rule weighs its one pseudo-element.
 *   `data-vera-look="none"` on the `<nav>` drops the look.
 * - **The separator is generated content with empty alternative text**, so a screen reader hears the links and no slashes.
 *   The default is a chevron drawn by borders, which turns with the writing direction; `data-separator="slash"` is a slash.
 * - **The current page** is the author's `aria-current="page"`: heavier and never color alone.
 */
import { FG, FG_MUTED, FOCUS, RADIUS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraBreadcrumbLook$';

const at = (inside = ''): string => `:where([data-vera-breadcrumb]:not([data-vera-look="none"])${inside})`;
const LATER = ' :is(ol,ul)>li+li';

export const LOOK =
  `${at(' :is(ol,ul)')}{display:flex;flex-wrap:wrap;align-items:center;gap:.25em;margin:0;padding:0;list-style:none}` +
  `${at(' :is(ol,ul)>li')}{display:inline-flex;align-items:center;gap:.25em;min-inline-size:0;color:${FG_MUTED}}` +
  `${at(' li>a')}{display:inline-flex;align-items:center;min-block-size:24px;padding-inline:.25em;border-radius:calc(${RADIUS} * .5);color:inherit;text-underline-offset:.2em}` +
  `${at(' li>a:hover')}{color:${FG}}` +
  `${at(' li>a:focus-visible')}{outline:2px solid ${FOCUS};outline-offset:1px}` +
  `${at(' [aria-current="page"]')}{color:${FG};font-weight:600;text-decoration:none;padding-inline:.25em}` +
  `${at(`:not([data-separator])${LATER}`)}::before{content:"";flex:none;box-sizing:border-box;inline-size:.4em;block-size:.4em;margin-inline:.25em;` +
  'border:solid currentColor;border-width:1.5px 1.5px 0 0;transform:rotate(45deg)}' +
  `${at(`:not([data-separator])${LATER}:dir(rtl)`)}::before{transform:rotate(45deg) scale(-1)}` +
  `${at(`[data-separator="slash"]${LATER}`)}::before{content:"/" / ""}`;
