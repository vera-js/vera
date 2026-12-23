/**
 * **The slider's look**, drawn on the author's own `<input type="range">` (`appearance: none`) and adopted by the element
 * into the root it renders in (`adoptOwnSheet`).
 *
 * - **Keyed on marks the element writes** (`data-vera-range`, valued with the scale, `data-vera-variant`,
 *   `data-vera-orientation`), never the tag, so `defineAs('my-range')` looks the same.
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. A pseudo-element cannot sit
 *   inside `:where()`, so those rules weigh one pseudo-element and no more. `data-vera-look="none"` drops everything.
 * - **Each engine's pseudo-element has a rule of its own**, because a selector list holding one an engine does not know is
 *   dropped whole.
 * - **The fill** is a gradient on the track between two private properties, shares of the thumb's own travel: a thumb's
 *   center runs from half a thumb inside one end to half a thumb inside the other. **The ticks** are one gradient on the
 *   input's box, behind the track, its stops written by the element. Both run along `--_vera-range-toward`, the side
 *   where the value grows, which is all that right to left and vertical change.
 * - **Two thumbs** are the two inputs, the second laid over the first by `anchor()` insets, wherever the author's markup has
 *   them. Both draw the same track and fill, and the second is clipped to its half, from the middle between the thumbs on. A
 *   clip takes the pointer as it takes the paint, so a press anywhere is on the input whose thumb is nearer, by mouse, touch
 *   or pen, with nothing listening. Of two thumbs in one place each has the half it can move toward; at an end only one can
 *   move, and it has the whole. The first needs no clip: what it draws past the middle is under the second's track and
 *   thumb, and a seam between two clips could show. An engine without `anchor()` keeps two sliders, one after the other.
 * - **No motion**: nothing here is animated, so reduced motion has nothing to turn off, and the fill never lags the thumb.
 * - **Never color alone**: the value is where the thumb is. The track's whole length and the ticks are at 3:1
 *   (`--vera-border-control`).
 * - **Forced colors** erase gradients, so the slider keeps its own drawing there, in system colors.
 */
import { ACCENT, BORDER, BORDER_CONTROL, FG, FOCUS, SHOWN, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraRangeLook$';

/** What the element writes on the input: the fill's two ends, and the ticks' stops. */
export const FROM = '--_vera-range-from';
export const TO = '--_vera-range-to';
export const TICKS = '--_vera-range-ticks';
/** Of two inputs: where the second one's half begins. Past an end, one of them has the whole. */
export const CUT = '--_vera-range-cut';

/** Of two inputs, which end each is, `low` or `high`; and the host that holds them. Written only where our look draws both. */
export const END = 'data-vera-range-end';
export const PAIR = 'data-vera-range-pair';

/** The served input, unless it opted out of the look (the host's opt-out is copied onto it). */
const on = (more = ''): string => `:where(input[data-vera-range]:not([data-vera-look="none"])${more})`;

const VERTICAL = '[data-vera-orientation="vertical"]';
const TONE = 'var(--_vera-range-tone)';
const TRACK = 'var(--_vera-range-track)';
const EDGE = 'var(--_vera-range-edge)';
const TOWARD = 'var(--_vera-range-toward)';
/** The thumb's diameter; the track is three tenths of it. */
const SIZE = 'var(--vera-range-size,var(--_vera-range-scale))';

/** Where a thumb's center is at `share`, along a box the track's length. */
const center = (share: string | number): string => `${SIZE}/2 + ${share}*(100% - ${SIZE})`;

/** The ticks' stops, for sorted shares: 2px of the edge's color at each, transparent between. */
export const tickStops = (shares: number[]): string =>
  `${shares.map((share) => `transparent 0 calc(${center(share)} - 1px),${EDGE} 0 calc(${center(share)} + 1px)`).join()},transparent 0`;

const track =
  `{box-sizing:border-box;inline-size:100%;block-size:calc(${SIZE}*.3);border:0;border-radius:999px;box-shadow:inset 0 0 0 1px ${EDGE};` +
  `background:linear-gradient(${TOWARD},${TRACK} calc(${center(`var(${FROM},-1)`)}),${TONE} 0 calc(${center(`var(${TO},0)`)}),${TRACK} 0)}`;
const thumb = (more = ''): string =>
  `{appearance:none;box-sizing:border-box;inline-size:${SIZE};block-size:${SIZE};border:2px solid ${TONE};border-radius:50%;background:var(--_vera-range-face)${more}}`;

const LOW = `[${END}="low"]`;
const HIGH = `[${END}="high"]`;
const MIDDLE = center(`var(${CUT},.5)`);
/** Clips `length` off one side (0 top, 1 right, 2 bottom, 3 left), and nothing off the others, where a focus ring reaches out. */
const clip = (side: number, length: string): string => `clip-path:inset(${[0, 1, 2, 3].map((each) => (each === side ? `calc(${length})` : '-9em')).join(' ')})`;
const ring = (pseudo: string): string => `${on(`[${END}]:focus-visible`)}::${pseudo}{outline:2px solid var(--_vera-range-ring,${FOCUS});outline-offset:2px}`;

/** Two inputs as one slider. */
const TWO =
  '@supports (anchor-name:--a){' +
  `${on(LOW)}{anchor-name:--_vera-range}` +
  /** Sides and sizes of the page and not of the text: upright, the input's own direction is not the page's. */
  `${on(HIGH)}{position:absolute;position-anchor:--_vera-range;top:anchor(top);left:anchor(left);width:anchor-size(width);height:anchor-size(height);${clip(3, MIDDLE)}}` +
  `${on(`${HIGH}:dir(rtl)`)}{${clip(1, MIDDLE)}}${on(HIGH + VERTICAL)}{${clip(2, MIDDLE)}}` +
  /** Disabled, a slider is seen through, so the low end is clipped too, or the two would add up in the second half. */
  `${on(`${LOW}:disabled`)}{${clip(1, `100% - (${MIDDLE})`)}}${on(`${LOW}:disabled:dir(rtl)`)}{${clip(3, `100% - (${MIDDLE})`)}}` +
  `${on(`${LOW}:disabled${VERTICAL}`)}{${clip(0, `100% - (${MIDDLE})`)}}` +
  /** The ring is on the thumb the keys move: around the whole slider it would not say which. A half to draw it in, at an end too (`IMPORTANT`). */
  `${on(`[${END}]:focus-visible`)}{outline:none}${ring('-webkit-slider-thumb')}${ring('-moz-range-thumb')}}`;

export const LOOK =
  `${on()}{--_vera-range-tone:${ACCENT};--_vera-range-track:${BORDER};--_vera-range-edge:${BORDER_CONTROL};--_vera-range-face:${SURFACE};` +
  `--_vera-range-scale:1.25em;--_vera-range-toward:to right;` +
  /** The input's own font is smaller than the text around it, and the sizes are in em. The box is at least a 24px target. */
  `appearance:none;-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box;font:inherit;inline-size:100%;block-size:max(24px,${SIZE});margin:0;padding:0;border:0;vertical-align:middle;` +
  `background:linear-gradient(${TOWARD},var(${TICKS},transparent 0,transparent 0)) 50%/100% 60% no-repeat}` +
  `${on('[data-vera-range="sm"]')}{--_vera-range-scale:1em}` +
  `${on('[data-vera-range="lg"]')}{--_vera-range-scale:1.5em}` +
  `${on('[data-vera-variant="neutral"]')}{--_vera-range-tone:${FG}}` +
  `${on(':dir(rtl)')}{--_vera-range-toward:to left}` +
  /** Vertical: up is more, in every page direction, so the direction here is ours and not the text's. */
  `${on(VERTICAL)}{--_vera-range-toward:to top;writing-mode:vertical-lr;direction:rtl;inline-size:10em;background-size:60% 100%}` +
  `${on()}::-webkit-slider-runnable-track${track}${on()}::-moz-range-track${track}` +
  /** WebKit and Chromium put the thumb at the track's edge; Firefox centers it. */
  `${on()}::-webkit-slider-thumb${thumb(`;margin-block-start:calc(${SIZE}*-.35)`)}${on()}::-moz-range-thumb${thumb()}` +
  /** The ring is on the whole slider: the input's own outline, which every engine draws and forced colors keep. */
  `${on(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px;border-radius:4px}` +
  `${on(':disabled')}{opacity:.5}${TWO}` +
  /** The value text's digits keep one width, so it does not shift as it counts. */
  ':where([data-vera-part="value"][data-vera-range]:not([data-vera-look="none"])){font-variant-numeric:tabular-nums}' +
  `@media (forced-colors:active){${on()}{forced-color-adjust:none;--_vera-range-tone:Highlight;--_vera-range-track:Canvas;` +
  '--_vera-range-edge:CanvasText;--_vera-range-face:ButtonFace;--_vera-range-ring:Highlight;outline-color:Highlight}' +
  `${on(':disabled')}{opacity:1;--_vera-range-tone:GrayText;--_vera-range-edge:GrayText}}` +
  /** From here on, what holds with the look off too. */
  /**
   * The host of two inputs is the block they are placed in, so what clips or scrolls it takes both, and no other slider's anchor
   * is in reach. Upright, its label can stand beside it, as one thumb's can.
   */
  '@supports (anchor-name:--a){' +
  `:where([${PAIR}]${SHOWN}){display:block;position:relative;anchor-scope:--_vera-range}` +
  `:where([${PAIR}][orientation="vertical"]${SHOWN}){display:inline-block}}`;

/** Over the cut the element writes on the input; out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT = `@supports (anchor-name:--a){${on(`${HIGH}:focus-visible`)}{${CUT}:calc((var(${FROM}) + var(${TO}))/2)!important}}`;
