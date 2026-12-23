/**
 * **The stat's look, one rule set**, on the `<dl data-vera-stat>` the author writes: each figure a `<div>` holding its label
 * (`<dt>`), its value (`<dd>`) and, if it has one, its change (`<dd data-vera-part="change" data-vera-trend="up">`). A
 * definition list is what a label and its value are (Chakra's, the one library read with a stat). Keyed on our mark, at zero
 * specificity (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"` drops it.
 *
 * - **The figures sit in a row** that wraps, each at least 10em wide; in a card they need no padding of their own.
 * - **The label is small and muted, the value large** (1.5em, 600) with tabular digits, so a value that updates does not
 *   jiggle (Chakra's figures are proportional).
 * - **The change says its direction by shape as well as color**: an arrow drawn as a clipped box, not a glyph (a generated
 *   non-ASCII character costs every engine a font lookup), up and down and a bar for flat. The arrow is decoration; the
 *   change's own text ("+4%") is what is read, so it must say its sign.
 * - **Up is good by default**, success; `data-vera-sense="inverse"` on the change (or the list) makes up bad, for a cost or an
 *   error rate. Flat is muted.
 */
import { DANGER, FG_MUTED, SHOWN, SUCCESS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraStatLook$';

const STAT = 'dl[data-vera-stat]:not([data-vera-look="none"],[data-vera-look="none"] *)';
const at = (more: string): string => `:where(${STAT}${more})`;
const CHANGE = '>div>dd[data-vera-part="change"]';
const trend = (name: string): string => `[data-vera-trend="${name}"]`;
/** Inverse: on the change itself, or on the list. */
const inverse = (name: string): string =>
  `:where(${STAT}>div>dd[data-vera-part="change"]${trend(name)}[data-vera-sense="inverse"],dl[data-vera-stat][data-vera-sense="inverse"]:not([data-vera-look="none"],[data-vera-look="none"] *)${CHANGE}${trend(name)})`;

export const LOOK =
  `${at(SHOWN)}{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(10em,100%),1fr));gap:1.5em;margin:0}` +
  `${at(`>div${SHOWN}`)}{display:flex;flex-direction:column;gap:.25em;min-inline-size:0}` +
  `${at('>div>dt')}{color:${FG_MUTED};font-size:.875em}` +
  `${at('>div>dd')}{margin:0;font-size:1.5em;font-weight:600;line-height:1.2;font-variant-numeric:tabular-nums}` +
  `${at(CHANGE + SHOWN)}{--_vera-stat-tone:${FG_MUTED};display:inline-flex;align-items:center;gap:.3em;color:var(--_vera-stat-tone);font-size:.875em;font-weight:500}` +
  `${at(`${CHANGE}${trend('up')}`)}{--_vera-stat-tone:${SUCCESS}}` +
  `${at(`${CHANGE}${trend('down')}`)}{--_vera-stat-tone:${DANGER}}` +
  `${inverse('up')}{--_vera-stat-tone:${DANGER}}` +
  `${inverse('down')}{--_vera-stat-tone:${SUCCESS}}` +
  `${at(`${CHANGE}:is(${trend('up')},${trend('down')},${trend('flat')})`)}::before{content:"";flex:none;inline-size:.6em;block-size:.6em;background:currentColor}` +
  `${at(`${CHANGE}${trend('up')}`)}::before{clip-path:polygon(50% 5%,100% 90%,0 90%)}` +
  `${at(`${CHANGE}${trend('down')}`)}::before{clip-path:polygon(0 10%,100% 10%,50% 95%)}` +
  `${at(`${CHANGE}${trend('flat')}`)}::before{block-size:.15em}` +
  `@media (forced-colors:active){${at(`${CHANGE}`)}::before{forced-color-adjust:none;background:CanvasText}}`;
