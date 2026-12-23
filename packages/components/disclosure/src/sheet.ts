/**
 * **The disclosure's look, one rule set**, adopted once into the document when the package is imported (and into a shadow
 * root by `adopt(root)`), on the `<details>` the author writes. There is no script after the sheet: the browser opens and
 * closes it, finds text inside a closed one, and keeps one open at a time among those with the same `name`.
 *
 * - **Keyed on our marks**: `data-vera-disclosure` on a `<details>` (valued `box` for an edge around it), or
 *   `data-vera-accordion` on what holds several, whose direct `<details>` children are served. Never a bare `details`.
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; a pseudo-element's rule weighs
 *   that one pseudo-element. `data-vera-look="none"` on a `<details>` or on the accordion drops the look.
 * - **The chevron is a box's two borders**, turned when open, so it is never the engine's triangle beside ours and takes the
 *   text's color, forced colors included. It points down when closed and up when open, the same in every direction.
 * - **The height moves only where the engine animates to `auto`** (`interpolate-size`) and has `::details-content`; elsewhere
 *   it opens at once. Clipped only while the height moves, or a focus ring at the content's edge would be cut: opening, the clip
 *   goes when the height has ended (a discrete property flips halfway through its own duration, so it has none, only a delay);
 *   closing, it is there at once. `flow-root` holds the content's margins in, which collapse out of an open one and not out of a
 *   closed one. Reduced motion opens at once.
 */
import { BORDER, FG, FOCUS, HOVER, RADIUS, SHOWN } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraDisclosureLook$';

const GROUP = '[data-vera-accordion]:not([data-vera-look="none"])';
/** A served `<details>`, in `state`, then something inside it. */
const served = (state = '', inside = ''): string =>
  `:where(:is(details[data-vera-disclosure],${GROUP}>details):not([data-vera-look="none"])${state}${inside})`;
const SUMMARY = '>summary';

export const LOOK =
  `${served('', `${SUMMARY}${SHOWN}`)}{display:flex;align-items:center;justify-content:space-between;gap:.75em;box-sizing:border-box;min-block-size:24px;` +
  `padding:.625em .75em;border-radius:${RADIUS};color:${FG};font-weight:600;cursor:pointer;list-style:none}` +
  `${served('', SUMMARY)}::-webkit-details-marker{display:none}` +
  /** A heading in the summary is the author's, and keeps its level: only its margins and size would break the row. */
  `${served('', `${SUMMARY}>:is(h2,h3,h4,h5,h6)`)}{margin:0;font:inherit}` +
  `${served('', SUMMARY)}::after{content:"";flex:none;box-sizing:border-box;inline-size:.5em;block-size:.5em;margin:0 .25em;` +
  'border:solid currentColor;border-width:0 .125em .125em 0;transform:translateY(-25%) rotate(45deg)}' +
  `${served('[open]', SUMMARY)}::after{transform:translateY(25%) rotate(225deg)}` +
  `${served('', `${SUMMARY}:hover`)}{background:${HOVER}}` +
  `${served('', `${SUMMARY}:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${served('[data-vera-disclosure="box"]')}{border:1px solid ${BORDER};border-radius:${RADIUS}}` +
  `:where(${GROUP}){border:1px solid ${BORDER};border-radius:${RADIUS}}` +
  /** After one that shows: a hidden first one leaves the edge to the group's own. */
  `:where(${GROUP}>details:not([data-vera-look="none"],[hidden])~details){border-block-start:1px solid ${BORDER}}` +
  `${served('', '>:not(summary)')}{margin-inline:.75em}` +
  `@media (prefers-reduced-motion:no-preference){${served('', SUMMARY)}::after{transition:transform .16s ease}` +
  '@supports (interpolate-size:allow-keywords) and selector(::details-content){' +
  `${served()}{interpolate-size:allow-keywords}` +
  `${served()}::details-content{display:flow-root;block-size:0;overflow-y:clip;transition:block-size .16s ease,content-visibility .16s allow-discrete}` +
  `${served('[open]')}::details-content{block-size:auto;overflow-y:visible;transition:block-size .16s ease,content-visibility .16s allow-discrete,overflow-y 0s .16s allow-discrete}}}` +
  `@media (forced-colors:active){${served('', `${SUMMARY}:focus-visible`)}{outline-color:Highlight}}`;
