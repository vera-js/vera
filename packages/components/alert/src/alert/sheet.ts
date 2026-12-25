/**
 * **<vera-alert>'s sheet, adopted by the element into the root it renders in** (`adoptOwnSheet`).
 *
 * - **Keyed on the mark the element writes** (`data-vera-alert`), never the tag, at zero specificity (`:where`), so a page's rule wins: in a document any in
 *   no layer, in a shadow root any with a weight. `data-vera-look="none"` drops the look; the severity word stays, since it is content.
 * - **The severity word is the alt text of empty generated content**, as kbd says its symbols: never shown, never copied,
 *   and no node of ours in the author's markup, so nothing a framework renders or hydrates is disturbed. On the heading
 *   when there is one, so it is part of the heading's text and of the name the heading gives the box.
 * - **Color is never the only sign**: the edge is colored, the word is said, and the author's own text says what happened.
 */
import { ACCENT, BORDER, DANGER, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SUCCESS, SURFACE, WARNING } from '@verajs/components-utils';
import { MOVES, ON } from './mark.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraAlertLook$';

/** The motion's time and curve, each a public property: `--vera-alert-duration`, `--vera-alert-easing`. */
const TIME = 'var(--vera-alert-duration,.2s)';
const MOTION = `${TIME} var(--vera-alert-easing,ease)`;
/** How far a closing alert travels toward its inline end: its own width by default; a negative one goes the other way. */
const FAR = 'var(--vera-alert-distance,100%)';
const CLOSE = '[data-vera-part="close"]';

/**
 * The severity's color, under the name the tag has it by and under the page's own (`./plain`): on a page with both, this sheet comes after `alert.css` and is of its weight, so what it says of the
 * edge above would take a plain alert's color.
 */
const of = (word: string): string => `:where(${ON}:is([variant="${word}"],[data-vera-variant="${word}"]))`;

export const LOOK =
  `:where(${ON}:not([hidden])){--_vera-alert-edge:${BORDER};display:block;position:relative;box-sizing:border-box;` +
  `padding:.75em 1em;border:1px solid ${BORDER};border-inline-start:4px solid var(--vera-alert-accent,var(--_vera-alert-edge));border-radius:${RADIUS};` +
  `background:${SURFACE};color:${FG};overflow-wrap:anywhere}` +
  `${of('info')}{--_vera-alert-edge:${ACCENT}}` +
  `${of('success')}{--_vera-alert-edge:${SUCCESS}}` +
  `${of('warning')}{--_vera-alert-edge:${WARNING}}` +
  `${of('danger')}{--_vera-alert-edge:${DANGER}}` +
  `:where(${ON}:has(>${CLOSE})){padding-inline-end:3em}` +
  `:where(${ON})>:where(h1,h2,h3,h4,h5,h6){margin:0;font-size:1em;line-height:inherit}` +
  `:where(${ON})>:where(p,ul,ol){margin-block:.25em 0}` +
  `:where(${ON})>:where(p):where(:first-child){margin-block-start:0}` +
  `:where(${ON})>:where(${CLOSE}){position:absolute;inset-block-start:.5em;inset-inline-end:.5em;box-sizing:border-box;` +
  `min-inline-size:24px;min-block-size:24px;padding:.25em .5em;border:0;border-radius:${RADIUS};background:none;` +
  `color:${FG_MUTED};font:inherit;line-height:1;cursor:pointer}` +
  `:where(${ON})>:where(${CLOSE}:hover){background:${HOVER}}` +
  `:where(${ON})>:where(${CLOSE}:focus-visible){outline:2px solid ${FOCUS};outline-offset:1px}` +
  /**
   * Motion: one added after the page, or shown again, comes in with a short slide; a closed one goes out toward its inline
   * end and gives back its height, so what follows it moves up by layout. The height is the element's one measurement, at
   * close (`--_vera-alert-height`). Under reduced motion, or with `data-vera-motion="none"`, it changes at once.
   */
  '@media (prefers-reduced-motion:no-preference){' +
  `:where(${MOVES}){--_vera-alert-moves:1;transition:opacity ${MOTION},translate ${MOTION}}` +
  `@starting-style{:where(${MOVES}[data-vera-alert-entering]){opacity:0;translate:0 .5rem}}` +
  `:where(${MOVES}[data-vera-alert-leaving]){opacity:0;translate:${FAR} 0;overflow:hidden;animation:vera-alert-collapse ${MOTION} ${TIME} both}` +
  `:where(${MOVES}[data-vera-alert-leaving]:dir(rtl)){translate:calc(-1*${FAR}) 0}` +
  '@keyframes vera-alert-collapse{from{block-size:var(--_vera-alert-height)}' +
  'to{block-size:0;margin-block:0 var(--_vera-alert-rest,0px);padding-block:0;border-block-width:0}}}' +
  `@media (forced-colors:active){:where(${ON}){border-color:CanvasText}}` +
  /* From here on, what holds with the look off too. */
  ':where([data-vera-alert-word])::before{content:"" / attr(data-vera-alert-word) " "}';

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  /** The two layouts read at close (the element's `restOf`): collapsed as the motion ends, then gone. */
  `${ON}[data-vera-alert-measure]{overflow:hidden!important;block-size:0!important;margin-block:0!important;` +
  'padding-block:0!important;border-block-width:0!important;transition:none!important;animation:none!important}' +
  `${ON}[data-vera-alert-measure="gone"]{display:none!important}`;
