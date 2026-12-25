/**
 * **<vera-combobox>'s two rule sets**, adopted into the host's own root, keyed on the element's own marks (never the
 * tag, so `defineAs` looks the same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 *
 * - **Kept under `data-vera-look="none"`**: the list scrolls inside itself, never the page with it. Where it is placed and
 *   how tall it may be is written by `@verajs/hooks/anchor` while it is open.
 * - **The look**, dropped by it. The input keeps the page's own look, or the one `<vera-input>` gives it.
 *
 * The list's own are components-utils' `suggestionLook`, which mention-input has too.
 */
import { BORDER_CONTROL, FG, FG_MUTED, FOCUS, HOVER, lookedUnder, RADIUS, SURFACE, suggestionLook } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraComboboxLook$';

const LOOKED = lookedUnder('[data-vera-combobox]');
const part = (name: string, more = ''): string => `:where([data-vera-combobox-part="${name}"]${LOOKED}${more})`;
const LIST = suggestionLook('data-vera-combobox-part', '[data-vera-combobox]');

export const RULES =
  `:where([data-vera-combobox]${LOOKED}){display:inline-flex;align-items:center;gap:4px}` +
  `${part('trigger')}{display:inline-grid;place-items:center;flex:none;box-sizing:border-box;min-inline-size:max(24px,2em);min-block-size:max(24px,2em);margin:0;padding:0;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG};font:inherit;cursor:pointer;touch-action:manipulation}` +
  `${part('trigger', ':enabled:hover')}{background:${HOVER}}` +
  `${part('trigger', ':disabled')}{opacity:.5;cursor:default}` +
  `${part('trigger', ':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  LIST.look +
  `${part('group-label')}{display:block;padding:8px 8px 4px;color:${FG_MUTED};font-size:.85em;font-weight:600}` +
  LIST.fade +
  '@media (forced-colors:active){' +
  `${part('trigger', ':disabled')}{opacity:1;color:GrayText;border-color:GrayText}` +
  `${part('trigger', ':focus-visible')}{outline-color:CanvasText}` +
  `${LIST.forced}}` +
  /** Last, so that a rule that hides wins over a display of the look. */
  WORKS;
