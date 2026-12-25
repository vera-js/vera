/**
 * **@vera-components/avatar-group's look, one rule set**, on the list the author writes (`data-vera-avatar-group`).
 *
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"` on the
 *   list drops it.
 * - **The overlap is a cut-out**, a mask (of which only the opacity counts: `CanvasText` is an opaque color) on every item but the first, so it is right on any background. The first face is
 *   whole and each later one is cut on its leading side, so the order seen is the order read.
 * - **A mask clips a focus ring too**, so an item holding focus is whole and on top; `isolation` keeps that inside the list.
 * - The cut is a circle of the faces' size. `data-vera-shape="rounded"` cuts straight, for faces that are not circles.
 * - "+N" is the author's own `<button>` in the last item: this makes it a face's size.
 */
import { BORDER_CONTROL, either, FG, FOCUS, HOVER, RADIUS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraAvatarGroupLook$';

const at = (inside = '', more = ''): string => `:where([data-vera-avatar-group]:not([data-vera-look="none"])${more}${inside})`;
const ROUNDED = either('data-vera-shape', '="rounded"');
const GONE = '[hidden]:not([hidden="until-found"])';
/** After the first that is there: a hidden face cuts nobody. */
const LATER = `>li:nth-child(n+2 of :not(${GONE}))`;
/** What `<vera-avatar>` reads for its size, so one property sizes both; never under the 24px target of the "+N" button. */
const SIZE = 'max(24px,var(--vera-avatar-size,2.5em))';
const OVERLAP = 'var(--_vera-avatar-group-overlap)';
/** From the item's leading edge to the center of the face before it (negative is outside), and the side that edge is on. */
const CENTER = `${OVERLAP} - ${SIZE}/2`;

export const LOOK =
  `${at()}{display:flex;margin:0;padding:0;list-style:none;isolation:isolate;--_vera-avatar-group-overlap:calc(${SIZE}*.25)}` +
  `${at('>li')}{flex:none;display:grid;position:relative}` +
  `${at(LATER)}{margin-inline-start:calc(${OVERLAP}*-1);` +
  `mask:radial-gradient(circle calc(${SIZE}/2 + 2px) at calc(${CENTER}) 50%,transparent 98%,CanvasText)}` +
  `${at(`${LATER}:dir(rtl)`)}{mask:radial-gradient(circle calc(${SIZE}/2 + 2px) at calc(100% - (${CENTER})) 50%,transparent 98%,CanvasText)}` +
  `${at(LATER, ROUNDED)}{mask:linear-gradient(to right,transparent calc(${OVERLAP} + 2px),CanvasText 0)}` +
  `${at(`${LATER}:dir(rtl)`, ROUNDED)}{mask:linear-gradient(to left,transparent calc(${OVERLAP} + 2px),CanvasText 0)}` +
  `${at('>li:focus-within')}{mask:none;z-index:1}` +
  `${at('>li>button')}{box-sizing:border-box;inline-size:${SIZE};block-size:${SIZE};padding:0;border:1px solid ${BORDER_CONTROL};border-radius:50%;` +
  `background:${HOVER};color:${FG};font:inherit;font-weight:600;cursor:pointer}` +
  `${at('>li>button', ROUNDED)}{border-radius:${RADIUS}}` +
  `${at('>li>button:focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  `${at(GONE)},${at(`>li${GONE}`)}{display:none}`;
