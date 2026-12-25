/**
 * **The steps' look, one rule set**, on the `<ol>` the author writes (`data-vera-steps`): where someone is in a sequence.
 *
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; a marker's rule weighs its one
 *   pseudo-element. `data-vera-look="none"` on the list drops the look.
 * - **The state is the author's**: `aria-current="step"` on the current item or the link in it, `data-vera-status="complete"` or
 *   `"error"` on an item. Each has its own sign as well as its color: a check, an exclamation mark, a filled number.
 * - **The marker is generated content**: a counter, so the numbers are right whatever is added, its alternative text empty,
 *   because a list already says "1 of 4". WebKit is said to drop the list role with `list-style: none` outside a `<nav>` (not
 *   measured), so the README's markup writes `role="list"`. The declaration without the text comes first, for an engine that
 *   refuses the other whole. `isolation` keeps the markers' `z-index`, which is over the lines, inside the list.
 * - **A note** (`data-vera-part="note"`, the author's own words in an item): "Optional", or what went wrong, smaller and muted
 *   under the step's name, in the danger color on an error step. Down the side, an item with one is a grid of two columns.
 * - **A word for a screen reader alone** (`data-vera-part="said"`), "done" on a complete step: not shown, whatever the look.
 * - `data-vera-orientation="vertical"` turns it. The line between two markers is the later one's, so the last has none after it.
 */
import { ACCENT, ACCENT_FG, BORDER_CONTROL, DANGER, either, FG, FG_MUTED, FOCUS, RADIUS, SHOWN, SURFACE, TICK } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraStepsLook$';

const at = (more = '', inside = ''): string => `:where([data-vera-steps]:not([data-vera-look="none"])${more}${inside})`;
const CURRENT = '>li:is([aria-current="step"],:has(>[aria-current="step"]))';
/** An item with that state. */
const status = (word: string): string => either('data-vera-status', `="${word}"`);
const COMPLETE = `>li${status('complete')}`;
const ERROR = `>li${status('error')}`;
const DOWN = either('data-vera-orientation', '="vertical"');
const SIZE = '1.75em';
const GONE = '[hidden]:not([hidden="until-found"])';
/** Counted among the steps that show: a hidden one at either end takes its line with it. */
const LATER = `>li:nth-child(n+2 of :not(${GONE}))`;
const EARLIER = `>li:nth-last-child(n+2 of :not(${GONE}))`;
const LAST = `>li:nth-last-child(1 of :not(${GONE}))`;
/** Complete and showing. */
const DONE = `${status('complete')}:not(${GONE})`;
/** The next step that shows after a complete one: its line is done. Up to two hidden steps in a row are passed over. */
const AFTER_DONE = `>li:is(${DONE}+*,${DONE}+${GONE}+*,${DONE}+${GONE}+${GONE}+*)`;

export const LOOK =
  `${at()}{display:flex;isolation:isolate;margin:0;padding:0;list-style:none;counter-reset:vera-step}` +
  `${at('', '>li')}{counter-increment:vera-step;position:relative;flex:1 1 0;min-inline-size:0;display:flex;flex-direction:column;align-items:center;gap:.375em;` +
  `text-align:center;color:${FG_MUTED};padding-inline:.25em}` +
  `${at('', '>li')}::before{content:counter(vera-step);content:counter(vera-step) / "";box-sizing:border-box;flex:none;z-index:1;inline-size:${SIZE};block-size:${SIZE};display:grid;place-items:center;` +
  `border:2px solid ${BORDER_CONTROL};border-radius:50%;background:${SURFACE};color:${FG};font-size:.875em;font-weight:600;line-height:1}` +
  /** The line from the marker before: from its middle to this one's, under both. */
  `${at('', LATER)}::after{content:"";position:absolute;inset-block-start:calc(${SIZE} * .4375 - 1px);inset-inline:-50% 50%;block-size:2px;background:${BORDER_CONTROL}}` +
  `${at('', COMPLETE)}::before{content:"";border-color:${ACCENT};background:${TICK},${SURFACE};color:${ACCENT}}` +
  `${at('', AFTER_DONE)}::after{background:${ACCENT}}` +
  `${at('', CURRENT)}{color:${FG};font-weight:600}` +
  `${at('', `>li>[data-vera-part="note"]${SHOWN}`)}{display:block;font-size:.8125em;font-weight:400;color:${FG_MUTED}}` +
  `${at('', `${ERROR}>[data-vera-part="note"]`)}{color:${DANGER}}` +
  `${at('', CURRENT)}::before{border-color:${ACCENT};background:${ACCENT};color:${ACCENT_FG}}` +
  `${at('', ERROR)}::before{content:"!";content:"!" / "";border-color:${DANGER};background:${SURFACE};color:${DANGER}}` +
  `${at('', '>li>:is(a,button)')}{min-block-size:24px;color:inherit;font:inherit;background:none;border:0;padding:0 .25em;border-radius:calc(${RADIUS} * .5);text-underline-offset:.2em}` +
  `${at('', '>li>button')}{text-decoration:underline;cursor:pointer}` +
  `${at('', '>li>:is(a,button):focus-visible')}{outline:2px solid ${FOCUS};outline-offset:1px}` +
  `${at(DOWN)}{flex-direction:column}` +
  `${at(DOWN, '>li')}{flex:none;flex-direction:row;text-align:start;gap:.75em;padding-inline:0;padding-block-end:1.25em}` +
  /**
   * With a note, a grid: the marker in the first column, the name and the note under it in the second. Only there, since a
   * wrapping row would put a long name of its own under the marker.
   */
  `${at(DOWN, '>li:has(>[data-vera-part="note"])')}{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 .75em;align-content:start}` +
  `${at(DOWN, '>li>[data-vera-part="note"]')}{grid-column:2}` +
  `${at(DOWN, LAST)}{padding-block-end:0}` +
  /** Down the side: from the top of the item before to this marker, the items being as tall as their text. */
  `${at(DOWN, LATER)}::after{content:none}` +
  `${at(DOWN, EARLIER)}::after{content:"";position:absolute;inset-block:calc(${SIZE} * .875) 0;inset-inline:calc(${SIZE} * .4375 - 1px) auto;inline-size:2px;block-size:auto;background:${BORDER_CONTROL}}` +
  `${at(DOWN, COMPLETE)}::after{background:${ACCENT}}` +
  /** Backgrounds go: the current one's border is thick instead, and the lines are system colors. */
  `@media (forced-colors:active){${at('', COMPLETE)}::before{forced-color-adjust:none;border-color:CanvasText;background-color:Canvas;color:CanvasText}${at('', CURRENT)}::before{border:4px double Highlight;background:Canvas;color:CanvasText}` +
  `${at('', '>li')}::after{forced-color-adjust:none;background:CanvasText}}` +
  /* From here on, what holds with the look off too. */
  /** A word for a screen reader alone. */
  ':where([data-vera-steps]>li [data-vera-part="said"]){position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([data-vera-steps]${GONE},[data-vera-steps]>li${GONE}){display:none}`;
