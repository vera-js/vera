/**
 * **<vera-combobox>'s two rule sets**, adopted into the host's own root, keyed on the element's own marks (never the
 * tag, so `defineAs` looks the same) and at zero specificity, so any rule of the page wins.
 *
 * - **Kept under `data-vera-look="none"`**: the list scrolls inside itself, never the page with it. Where it is placed and
 *   how tall it may be is written by `@vera-hooks/anchor` while it is open.
 * - **The look**, dropped by it. The input keeps the page's own look, or the one `<vera-input>` gives it.
 *
 * The active row is told by its fill and by an edge at its start, and in forced colors, which drop fills, by the system's
 * own pair.
 */
import { ACCENT, BORDER, BORDER_CONTROL, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraComboboxLook$';

const LOOKED = ':not([data-vera-look="none"],[data-vera-look="none"] *)';
const part = (name: string, more = ''): string => `:where([data-vera-combobox="${name}"]${LOOKED}${more})`;
const HIDDEN = '[hidden]:not([hidden="until-found"])';

export const LOOK =
  ':where([data-vera-combobox="list"]){box-sizing:border-box;max-block-size:20em;max-inline-size:calc(100vi - 16px);overflow:auto;overscroll-behavior:contain}' +
  `:where([data-vera-combobox-host]${LOOKED}){display:inline-flex;align-items:center;gap:4px}` +
  `${part('trigger')}{display:inline-grid;place-items:center;flex:none;box-sizing:border-box;min-inline-size:max(24px,2em);min-block-size:max(24px,2em);margin:0;padding:0;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG};font:inherit;cursor:pointer;touch-action:manipulation}` +
  `${part('trigger', ':enabled:hover')}{background:${HOVER}}` +
  `${part('trigger', ':disabled')}{opacity:.5;cursor:default}` +
  `${part('trigger', ':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${part('list')}{padding:4px;border:1px solid ${BORDER};border-radius:${RADIUS};background:${SURFACE};color:${FG};box-shadow:${SHADOW};font:inherit;text-align:start;list-style:none}` +
  `${part('option')}{box-sizing:border-box;min-block-size:24px;padding:6px 8px;border-inline-start:3px solid transparent;border-radius:calc(${RADIUS} - 4px);cursor:default;user-select:none;overflow-wrap:anywhere}` +
  `${part('option', ':hover')}{background:${HOVER}}` +
  `${part('option', '[aria-selected="true"]')}{background:${HOVER};border-inline-start-color:${ACCENT}}` +
  `${part('option', '[aria-disabled="true"]')}{color:${FG_MUTED};text-decoration:line-through}` +
  `${part('option-label')}{display:block;color:${FG_MUTED};font-size:.85em}` +
  `${part('more')}{display:block;padding:6px 8px;color:${FG_MUTED};font-size:.85em}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `${part('list')}{transition:opacity 120ms ease}` +
  `@starting-style{${part('list', ':popover-open')}{opacity:0}}}` +
  '@media (forced-colors:active){' +
  `${part('trigger', ':disabled')}{opacity:1;color:GrayText;border-color:GrayText}` +
  `${part('trigger', ':focus-visible')}{outline-color:CanvasText}` +
  `${part('list')}{border-color:CanvasText}` +
  `${part('option')}{border-inline-start-color:Canvas}` +
  `${part('option', '[aria-disabled="true"]')}{color:GrayText}` +
  `${part('option', '[aria-selected="true"]')}{forced-color-adjust:none;background:Highlight;color:HighlightText;border-inline-start-color:Highlight}` +
  /** The row's color, not the muted one: it is drawn on the system's highlight. */
  `${part('option', '[aria-selected="true"]')} :where([data-vera-combobox="option-label"]){color:HighlightText}}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  `:where([data-vera-combobox-host]${HIDDEN},[data-vera-combobox]${HIDDEN}){display:none}`;
