/**
 * **<vera-avatar>'s look, one rule set**, adopted by the element into the root it renders in (`adoptOwnSheet`).
 *
 * - **Keyed on marks the element writes, never the tag**, so `defineAs('my-avatar')` looks the same: the host carries
 *   `data-vera-avatar-host`, the author's `<img>` `data-vera-avatar` (valued loading, loaded or failed), and the
 *   fallback `data-vera-avatar-fallback` (valued with its hue). The status dot is the author's own part, a child of
 *   the host. Every selector is zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight;
 *   `data-vera-look="none"` on the host drops all of it, on one node drops that node's.
 * - **`scale` and `shape` are read here, from the host's attributes**: no script runs when they change.
 * - **A failed picture is transparent, never removed or hidden**: it keeps its box and its `alt`, so it goes on naming
 *   the avatar, and one with `loading="lazy"` still loads when its `src` is mended (an engine never loads a lazy
 *   picture that has no box).
 * - **`aspect-ratio: 1` on the picture** keeps it square under a page's `img { height: auto }`, which beats this sheet.
 * - **The hue is a rule per hue, not an inline style**: a strict CSP refuses a `style` attribute.
 * - **The status is told by shape as well as by color**: a disc, a crescent, a bar across, a ring.
 */
import { ACCENT, DANGER, FG_MUTED, HOVER, RADIUS, SHOWN, SURFACE } from '@verajs/components-utils';
import { HUES } from './initials.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraAvatarLook$';

/** The host, unless it opted out of the look; `more` is an attribute of it. */
const HOST = '[data-vera-avatar-host]:not([data-vera-look="none"])';
const host = (more = ''): string => `:where(${HOST}${more})`;
/** The three things in it, unless the host or that node opted out. */
const inside = (node: string): string => `:where(${HOST} ${node}:not([data-vera-look="none"]))`;
const picture = (state = ''): string => inside(`img[data-vera-avatar${state}]`);
const fallback = (hue = ''): string => inside(`[data-vera-avatar-fallback${hue}]`);
const status = (kind = ''): string => inside(`> [data-vera-part="status"]${kind}`);

const SIZE = 'var(--_vera-avatar-size)';
const CORNER = 'border-radius:var(--_vera-avatar-radius)';
/** The gap drawn in the dot, by the colors that forced colors replaces. */
const HOLE = 'var(--_vera-avatar-hole)';
const DOT = 'var(--_vera-avatar-dot)';

export const LOOK =
  `${host(':not([hidden])')}{display:inline-block}` +
  `${host()}{position:relative;flex:none;vertical-align:middle;inline-size:${SIZE};block-size:${SIZE};` +
  '--_vera-avatar-size:var(--vera-avatar-size,2.5em);--_vera-avatar-radius:var(--vera-avatar-radius,50%)}' +
  `${host('[scale="sm"]')}{--_vera-avatar-size:calc(var(--vera-avatar-size,2.5em)*.8)}` +
  `${host('[scale="lg"]')}{--_vera-avatar-size:calc(var(--vera-avatar-size,2.5em)*1.4)}` +
  `${host('[shape="circle"]')}{--_vera-avatar-radius:50%}` +
  `${host('[shape="rounded"]')}{--_vera-avatar-radius:${RADIUS}}` +
  `${host('[shape="square"]')}{--_vera-avatar-radius:0}` +
  `${inside(`img[data-vera-avatar]${SHOWN}`)}{display:block;box-sizing:border-box;inline-size:${SIZE};block-size:${SIZE};max-inline-size:none;aspect-ratio:1;` +
  `object-fit:cover;overflow:hidden;${CORNER}}` +
  `${picture('="loading"')}{background:${HOVER}}` +
  `${picture('="failed"')}{opacity:0}` +
  /** A click lands on what is under it, so a link around the picture stays a link when the picture fails. */
  `${fallback()}{position:absolute;inset:0;display:grid;place-items:center;box-sizing:border-box;overflow:hidden;pointer-events:none;` +
  `${CORNER};font-size:calc(${SIZE}*.4);font-weight:600;line-height:1;white-space:nowrap;text-transform:uppercase;` +
  `-webkit-user-select:none;user-select:none;background:var(--vera-avatar-bg,${HOVER});color:var(--vera-avatar-fg,${FG_MUTED})}` +
  `${inside('[data-vera-avatar-fallback]:not([data-vera-avatar-fallback=""])')}{` +
  'background:var(--vera-avatar-bg,light-dark(oklch(.92 .05 var(--_vera-avatar-hue)),oklch(.33 .06 var(--_vera-avatar-hue))));' +
  'color:var(--vera-avatar-fg,light-dark(oklch(.38 .09 var(--_vera-avatar-hue)),oklch(.9 .05 var(--_vera-avatar-hue))))}' +
  Array.from({ length: HUES }, (_, hue) => `${fallback(`="${hue}"`)}{--_vera-avatar-hue:${(hue * 360) / HUES}}`).join('') +
  `${inside('[data-vera-avatar-fallback]>svg')}{inline-size:1.5em;block-size:1.5em}` +
  /**
   * The dot's text is the author's words for a screen reader, moved out of the dot's box and cut off by it. `z-index` keeps
   * the dot over the fallback, which is positioned too and written after the author's dot, so it painted over it.
   */
  `${status()}{position:absolute;z-index:1;inset-block-end:0;inset-inline-end:0;box-sizing:border-box;` +
  `inline-size:max(10px,calc(${SIZE}*.28));block-size:max(10px,calc(${SIZE}*.28));border-radius:50%;` +
  'overflow:hidden;white-space:nowrap;text-indent:200%;' +
  `--_vera-avatar-hole:${SURFACE};--_vera-avatar-dot:var(--vera-avatar-status,${ACCENT});background:${DOT};box-shadow:0 0 0 2px ${HOLE}}` +
  `${status('[data-status="away"]')}{background:radial-gradient(circle at 25% 25%,${HOLE} 50%,transparent 52%),${DOT}}` +
  `${status('[data-status="busy"]')}{--_vera-avatar-dot:var(--vera-avatar-status,${DANGER});` +
  `background:linear-gradient(${HOLE},${HOLE}) center/60% 22% no-repeat,${DOT}}` +
  `${status('[data-status="offline"]')}{--_vera-avatar-dot:var(--vera-avatar-status,${FG_MUTED});background:${HOLE};border:2px solid ${DOT}}` +
  `@media (forced-colors:active){${fallback()}{border:1px solid CanvasText}` +
  `${status()}{forced-color-adjust:none;--_vera-avatar-hole:Canvas;--_vera-avatar-dot:CanvasText}}`;
