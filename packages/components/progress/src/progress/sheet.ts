/**
 * **The bar's and the ring's look, one rule set**, drawn on the author's own `<progress>` (`appearance: none`) and
 * adopted by the element into the root it renders in (`adoptOwnSheet`).
 *
 * - **Keyed on marks the element writes** (`data-vera-progress`, valued with the scale, `data-vera-variant`,
 *   `data-vera-shape`), never the tag, so `defineAs('my-progress')` looks the same.
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. A pseudo-element cannot sit
 *   inside `:where()`, so those rules weigh one pseudo-element and no more. `data-vera-look="none"` drops everything.
 * - **The bar's length is the engine's own**: `::-webkit-progress-value` on Chromium and WebKit, `::-moz-progress-bar`
 *   on Firefox, each in a rule of its own, because a selector list holding one an engine does not know is dropped whole.
 *   They mirror under rtl by themselves. No transition: a bar updated many times a second would lag behind its value.
 * - **The ring** is a conic gradient on the bar's own box, its angle from the private property the element writes, cut
 *   to a ring by a mask; the engines' pseudo-elements are made transparent.
 * - **The buffer** is a second layer of the track, the tone mixed into it, as long as the share the element writes (none
 *   by default, so a bar with no `buffer` draws nothing more). Right to left it starts at the right. The ring has none.
 * - **Indeterminate** (`:indeterminate`, the platform's) is a segment that slides, or a ring that turns. **Reduced
 *   motion** keeps "busy" visible and unlike any value: a segment in the middle of the bar, or a ring in three equal
 *   parts, that pulses slowly.
 * - **Never color alone**: `danger` is also cut by stripes, the bar's whole length keeps an edge at 3:1
 *   (`--vera-border-control`) whatever its track's color, and indeterminate differs by shape.
 * - **Forced colors** erase gradient backgrounds, so the bar keeps its own drawing there, in system colors.
 */
import { ACCENT, BORDER, BORDER_CONTROL, DANGER, FG, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraProgressLook$';

/** The served bar, unless it opted out of the look (the host's opt-out is copied onto it). */
const on = (more = ''): string => `:where(progress[data-vera-progress]:not([data-vera-look="none"])${more})`;

/**
 * Beside each motion, the animation of nothing by which the script hears a bar of the page's own (`sheet.plain.ts`): an `animation` is one property, and on a page with a tag too this sheet comes last.
 * None where that sheet is not.
 */
const HEARD = 'var(--_vera-progress-heard,none)';
const RING = '[data-vera-shape="circle"]';
const TONE = 'var(--_vera-progress-tone)';
const GAP = 'var(--_vera-progress-gap)';
const TRACK = 'var(--_vera-progress-track)';
const FILL = 'var(--_vera-progress-fill)';
const SIZE = 'var(--vera-progress-size,var(--_vera-progress-scale))';
/** The buffered part of the track: the tone mixed into it, from the start to the share the element writes. */
const BUFFERED = `linear-gradient(color-mix(in oklab,${TONE} 30%,${TRACK}),color-mix(in oklab,${TONE} 30%,${TRACK})) 0 0/calc(var(--_vera-progress-buffer,0)*100%) 100% no-repeat`;

/** What each engine paints over the bar's own background: the track, which is ours, and the value. */
const parts = (more: string, value: string): string =>
  `${on(more)}::-webkit-progress-bar{background:transparent}` +
  `${on(more)}::-webkit-progress-value{background:${value};border-radius:inherit}` +
  `${on(more)}::-moz-progress-bar{background:${value};border-radius:inherit}`;

/** The cuts through `danger`'s fill, on the bar and on the ring: the tone seen without its color. */
const STRIPES = `repeating-linear-gradient(135deg,${TONE} 0 .4em,${GAP} .4em .55em)`;
const NOTCHES = `repeating-conic-gradient(${GAP} 0 5deg,transparent 0 24deg)`;

/** The sliding segment: 40% of the bar. A position is a share of the 60% left, so it slides from before 0% to past 100%. */
const SEGMENT = `${FILL} 50% 0/40% 100% no-repeat ${TRACK}`;
/** A ring's paint: the cuts over `image`. */
const ring = (image: string): string => `background:var(--_vera-progress-notch),${image}`;

export const RULES =
  `${on()}{--_vera-progress-tone:${ACCENT};--_vera-progress-gap:${SURFACE};--_vera-progress-track:${BORDER};` +
  `--_vera-progress-fill:linear-gradient(${TONE},${TONE});--_vera-progress-notch:linear-gradient(transparent,transparent);--_vera-progress-scale:.5em;` +
  `appearance:none;-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box;inline-size:100%;block-size:${SIZE};margin:0;border:0;vertical-align:middle;` +
  `overflow:hidden;border-radius:999px;background:${BUFFERED},${TRACK};box-shadow:inset 0 0 0 1px ${BORDER_CONTROL}}` +
  `${on(`:dir(rtl):not(:indeterminate,${RING})`)}{background-position:100% 0}` +
  `${on('[data-vera-progress="sm"]')}{--_vera-progress-scale:.25em}` +
  `${on('[data-vera-progress="lg"]')}{--_vera-progress-scale:.875em}` +
  `${on('[data-vera-variant="neutral"]')}{--_vera-progress-tone:${FG}}` +
  `${on('[data-vera-variant="danger"]')}{--_vera-progress-tone:${DANGER};--_vera-progress-fill:${STRIPES};--_vera-progress-notch:${NOTCHES}}` +
  parts('', FILL) +
  `${on(':indeterminate')}{background:${SEGMENT};animation:vera-progress-slide 1.6s linear infinite,${HEARD}}` +
  `${on(':indeterminate:dir(rtl)')}{animation-direction:reverse}` +
  parts(':indeterminate', 'transparent') +
  /** The ring: the size token is its diameter, and the stroke an eighth of it. */
  `${on(RING)}{--_vera-progress-scale:2.5em;inline-size:${SIZE};border-radius:50%;box-shadow:none;` +
  `${ring(`conic-gradient(${TONE} calc(var(--_vera-progress-at,0)*1turn),${TRACK} 0)`)};` +
  `mask:radial-gradient(farthest-side,transparent calc(75% - .5px),Canvas 75%)}` +
  `${on(`${RING}[data-vera-progress="sm"]`)}{--_vera-progress-scale:1.5em}` +
  `${on(`${RING}[data-vera-progress="lg"]`)}{--_vera-progress-scale:4em}` +
  parts(RING, 'transparent') +
  `${on(`${RING}:indeterminate`)}{${ring(`conic-gradient(${TONE} 90deg,${TRACK} 0)`)};animation:vera-progress-turn 1s linear infinite,${HEARD}}` +
  '@keyframes vera-progress-slide{from{background-position:-66.67% 0}to{background-position:166.67% 0}}' +
  '@keyframes vera-progress-turn{to{transform:rotate(1turn)}}' +
  '@keyframes vera-progress-pulse{50%{opacity:.35}}' +
  /** The value text's digits keep one width, so it does not shift as it counts. */
  ':where([data-vera-part="value"][data-vera-progress]:not([data-vera-look="none"])){font-variant-numeric:tabular-nums}' +
  `@media (prefers-reduced-motion:reduce){${on(':indeterminate')}{animation:vera-progress-pulse 2s ease-in-out infinite,${HEARD}}` +
  `${on(`${RING}:indeterminate`)}{${ring(`repeating-conic-gradient(${TONE} 0 60deg,${TRACK} 0 120deg)`)}}}` +
  `@media (forced-colors:active){${on()}{forced-color-adjust:none;--_vera-progress-tone:Highlight;--_vera-progress-gap:Canvas;` +
  '--_vera-progress-track:Canvas;box-shadow:inset 0 0 0 1px CanvasText}' +
  /** A ring has no edge to show its whole, so its track is the system's muted color instead. */
  `${on(RING)}{--_vera-progress-track:GrayText;box-shadow:none}}`;
