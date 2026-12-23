/**
 * **<vera-time-picker>'s two rule sets**, adopted into the host's own root, keyed on the element's own marks (never the
 * tag, so `defineAs` looks the same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 *
 * - **Kept under `data-vera-look="none"`**: the list is under the input, from its start, flipping where it does not fit and
 *   scrolling within itself; and the engine's own picker button is not shown beside ours, where an engine lets a page hide it.
 * - **The look**, dropped by it. The input keeps the page's own look, or the one `<vera-input>` gives it.
 *
 * Nothing is told by color alone: the chosen time is filled and bold, and one that cannot be chosen is struck through.
 */
import { ACCENT, ACCENT_FG, BORDER, BORDER_CONTROL, crossedRules, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraTimePickerLook$';

const LOOKED = ':not([data-vera-look="none"],[data-vera-look="none"] *)';
const HOST = `:where([data-vera-time-picker-host]${LOOKED})`;
const part = (name: string, more = ''): string => `:where([data-vera-time-picker="${name}"]${LOOKED}${more})`;

export const LOOK =
  `${HOST}{display:inline-flex;align-items:center;gap:4px}` +
  `${part('trigger')}{display:inline-grid;place-items:center;flex:none;box-sizing:border-box;inline-size:max(24px,2em);block-size:max(24px,2em);margin:0;padding:0;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG};font:inherit;cursor:pointer}` +
  `${part('trigger', ':enabled:hover')}{background:${HOVER}}` +
  `${part('trigger', ':disabled')}{opacity:.5;cursor:default}` +
  `${part('trigger', ':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${part('popup')}{min-inline-size:8em;padding:4px;border:1px solid ${BORDER};border-radius:${RADIUS};background:${SURFACE};color:${FG};box-shadow:${SHADOW};font:inherit;font-variant-numeric:tabular-nums}` +
  `${part('option')}{box-sizing:border-box;min-block-size:24px;padding:4px 8px;border-radius:calc(${RADIUS} / 2);cursor:pointer;user-select:none}` +
  /** `:focus` too: after a press on the button an engine need not show the focus a script moved. */
  `${part('option', ':is(:hover,:focus)')}{background:${HOVER}}` +
  `${part('option', '[aria-disabled="true"]')}{color:${FG_MUTED};text-decoration:line-through;cursor:default}` +
  `${part('option', '[aria-selected="true"]')}{background:${ACCENT};color:${ACCENT_FG};font-weight:700}` +
  /** Inside the box: the list would clip it outside. */
  `${part('option', ':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `${part('option', '[aria-selected="true"]:focus-visible')}{outline-color:${ACCENT_FG};outline-offset:-4px}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `${part('popup')}{transition:opacity 120ms ease}` +
  `@starting-style{${part('popup', ':popover-open')}{opacity:0}}}` +
  '@media (forced-colors:active){' +
  `${part('trigger', ':disabled')}{opacity:1;color:GrayText;border-color:GrayText}` +
  `${part('trigger', ':focus-visible')},${part('option', ':focus-visible')}{outline-color:CanvasText}` +
  `${part('popup')}{border-color:CanvasText}` +
  `${part('option', '[aria-disabled="true"]')}{color:GrayText}` +
  `${part('option', '[aria-selected="true"]')}{forced-color-adjust:none;background:Highlight;color:HighlightText}` +
  `${part('option', '[aria-selected="true"]:focus-visible')}{outline-color:HighlightText}}` +
  /** From here on, what holds with the look off too. */
  /** `inset:auto` waits for the engine's support: without it the popover keeps the platform's own centered place. */
  '@supports (position-anchor:--a){:where([data-vera-time-picker="popup"]){position:fixed;inset:auto;margin:4px 0;position-anchor:var(--_vera-time-picker-anchor);' +
  /** The second by the popover's own direction: the first reads the page's, which a part of it may differ from. An engine without `self-` keeps the first. */
  'position-area:block-end span-inline-end;position-area:self-block-end span-self-inline-end;position-try-fallbacks:flip-block,flip-inline,flip-block flip-inline}' +
  /** It runs the other way than the page. */
  `${crossedRules('[data-vera-time-picker="popup"]', 'block-end')}}` +
  ':where([data-vera-time-picker="popup"]){box-sizing:border-box;max-inline-size:calc(100vi - 8px);max-block-size:min(20em,100dvb - 8px);overflow:auto;overscroll-behavior:contain}' +
  ':where([data-vera-time-picker="input"])::-webkit-calendar-picker-indicator{display:none}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-time-picker-host][hidden]:not([hidden="until-found"]),[data-vera-time-picker="trigger"][hidden]:not([hidden="until-found"])){display:none}';
