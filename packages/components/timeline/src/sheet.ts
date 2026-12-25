/**
 * **The timeline's look, one rule set**, on the `<ol>` the author writes (`data-vera-timeline`): events down a line.
 *
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; a marker's rule weighs its one
 *   pseudo-element. `data-vera-look="none"` on the list drops the look. Only its own items are served: a list inside one is the author's.
 * - **The state is the author's**: `aria-current` on the item, or `data-vera-status="complete"` or `"error"`. Each has its own sign
 *   (a filled disc, a check, an exclamation mark) as well as its color. The signs are silent: alternative text is empty, and
 *   the declaration without it comes first, for an engine that refuses the other whole.
 * - **`data-vera-align="alternate"`** puts every other event on the other side where the LIST has 40em, not the window: the list is
 *   the size container and its items ask it. A size container takes no width from its content, so only that value makes it one.
 * - A line runs from one marker's end to its own item's end, under no marker, so nothing here needs a `z-index`.
 */
import { ACCENT, BORDER_CONTROL, DANGER, either, SURFACE, TICK } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraTimelineLook$';

const at = (inside = '', more = ''): string => `:where([data-vera-timeline]:not([data-vera-look="none"])${more}${inside})`;
const ALTERNATE = either('data-vera-align', '="alternate"');
const CURRENT = '>li[aria-current]:not([aria-current="false"])';
const COMPLETE = `>li${either('data-vera-status', '="complete"')}`;
const ERROR = `>li${either('data-vera-status', '="error"')}`;
const SIZE = '1.25em';
const GONE = '[hidden]:not([hidden="until-found"])';
/** Counted among the events that show. */
const EARLIER = `:nth-last-child(n+2 of :not(${GONE}))`;
const LAST = `:nth-last-child(1 of :not(${GONE}))`;
/** From the middle line to an event's text. */
const GAP = `calc(${SIZE} / 2 + 1em)`;
const side = (n: string): string => at(`>li:nth-child(${n} of :not(${GONE}))`, ALTERNATE);

export const LOOK =
  `${at()}{margin:0;padding:0;list-style:none}` +
  `${at('>li')}{position:relative;box-sizing:border-box;min-block-size:${SIZE};padding-block-end:1.5em;padding-inline-start:calc(${SIZE} + .75em)}` +
  `${at(`>li${LAST}`)}{padding-block-end:0}` +
  `${at('>li')}::before{content:"";position:absolute;inset-block-start:0;inset-inline:0 auto;box-sizing:border-box;inline-size:${SIZE};block-size:${SIZE};display:grid;place-items:center;` +
  `border:2px solid ${BORDER_CONTROL};border-radius:50%;background:${SURFACE};font-weight:700;line-height:1}` +
  `${at(`>li${EARLIER}`)}::after{content:"";position:absolute;inset-block:${SIZE} 0;inset-inline:calc(${SIZE} / 2 - 1px) auto;inline-size:2px;background:${BORDER_CONTROL}}` +
  `${at(CURRENT)}::before{border-color:${ACCENT};background:${ACCENT}}` +
  `${at(COMPLETE)}::before{content:"";border-color:${ACCENT};background:${TICK},${SURFACE};color:${ACCENT}}` +
  `${at(`${COMPLETE}${EARLIER}`)}::after{background:${ACCENT}}` +
  `${at(ERROR)}::before{content:"!";content:"!" / "";border-color:${DANGER};background:${SURFACE};color:${DANGER}}` +
  `${at('', ALTERNATE)}{container:vera-timeline/inline-size}` +
  '@container vera-timeline (inline-size>=40em){' +
  `${side('n')}{inline-size:50%}` +
  `${side('odd')}{padding-inline:0 ${GAP};text-align:end}` +
  /** Alignment is inherited: a list inside an event is the author's. */
  `${at('>li :is(ul,ol)', ALTERNATE)}{text-align:start}` +
  `${side('odd')}::before{inset-inline:auto calc(${SIZE} / -2)}` +
  `${side('odd')}::after{inset-inline:auto -1px}` +
  `${side('even')}{margin-inline-start:50%;padding-inline:${GAP} 0}` +
  `${side('even')}::before{inset-inline:calc(${SIZE} / -2) auto}` +
  `${side('even')}::after{inset-inline:-1px auto}}` +
  /** Backgrounds go: the current one's border fills its marker instead, and the line keeps a system color. */
  `@media (forced-colors:active){${at(COMPLETE)}::before{forced-color-adjust:none;border-color:CanvasText;background-color:Canvas;color:CanvasText}${at(`${CURRENT}:not(${either('data-vera-status')})`)}::before{border:.5em double Highlight}` +
  `${at('>li')}::after{forced-color-adjust:none;background:CanvasText}}`;
