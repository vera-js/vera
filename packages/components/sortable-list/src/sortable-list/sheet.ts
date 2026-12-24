/**
 * **<vera-sortable-list>'s sheet**, adopted into the host's own root. The look is `:where()`, so a page's rule wins: in a document any in no layer, in a
 * shadow root any with a weight, and `data-vera-look="none"` on the host drops it. Three rules stay without it, since a drag needs them.
 *
 * The held row is told by an outline and a shadow, never by color alone; forced colors keep the outline. The rows that
 * stand aside move in 160ms, and at once for a reader who asks for less motion. An `<ol>` keeps its numbers.
 */
import { BORDER, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

export const SHEET = '_$veraSortableList$';

const ROOT = '[data-vera-sortable-list]';
const HOST = `${ROOT}:not([data-vera-look="none"])`;
const on = (selector: string): string => `:where(${HOST}${selector})`;
const HANDLE = ' button[data-vera-part="handle"]';
const STEPS = ' button:is([data-vera-part="earlier"],[data-vera-part="later"])';

/** The rules of the list and its rows: `list` is a list's selector for its name, or for either, and `item` a row's, for a state of the host. */
export const listRules = (list: (name: string) => string, item: (state?: string, more?: string) => string): string =>
  `${list(':is(ul,ol)')}{margin:0;padding:0}` +
  `${list('ul')}{list-style:none}` +
  `${list('ol')}{list-style-position:inside}` +
  `${item()}{margin-block-end:4px;padding:6px 8px;border:1px solid ${BORDER};border-radius:${RADIUS};background:${SURFACE}}` +
  `${item('[data-vera-sorting="keyboard"]')}{cursor:pointer}` +
  `${item('', '[data-vera-lifted]')}{outline:2px solid ${FOCUS};outline-offset:-1px;box-shadow:${SHADOW}}` +
  `@media (prefers-reduced-motion:no-preference){${item('[data-vera-sorting]', ':not([data-vera-lifted])')}{transition:translate 160ms ease}}` +
  `@media (forced-colors:active){${item('', '[data-vera-lifted]')}{outline-color:Highlight}}`;

export const RULES =
  `${on('')}{display:block;color:${FG}}` +
  listRules(
    (name) => on(`>${name}`),
    (state = '', more = '') => on(`${state}>:is(ul,ol)>li${more}`),
  ) +
  `${on(`${HANDLE},${HOST}${STEPS}`)}{display:inline-grid;place-items:center;box-sizing:border-box;min-inline-size:max(24px,1.75em);min-block-size:max(24px,1.75em);margin-inline-end:4px;padding:0;border:0;border-radius:${RADIUS};background:none;color:${FG_MUTED};font:inherit;vertical-align:middle}` +
  `${on(HANDLE)}{cursor:grab}` +
  `${on(STEPS)}{cursor:pointer;touch-action:manipulation}` +
  `${on(`${HANDLE}:hover,${HOST}${STEPS}:hover`)}{background:${HOVER};color:${FG}}` +
  `${on(`${HANDLE}:disabled,${HOST}${STEPS}:disabled`)}{opacity:.4;background:none;cursor:default}` +
  /** An empty handle draws two bars: borders, which forced colors keep. */
  `${on(`${HANDLE}:empty`)}::before{content:"";inline-size:1em;block-size:.375em;border-block:2px solid currentColor}` +
  `${on(`${HANDLE}:focus-visible,${HOST}${STEPS}:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${on('[data-vera-sorting="pointer"]')},${on(`[data-vera-sorting="pointer"]${HANDLE}`)}{cursor:grabbing}` +
  '@media (forced-colors:active){' +
  `${on(`${HANDLE}:focus-visible,${HOST}${STEPS}:focus-visible`)}{outline-color:CanvasText}` +
  `${on(`${HANDLE}:disabled,${HOST}${STEPS}:disabled`)}{opacity:1;color:GrayText}}` +
  /** Last: what holds with the look off too, so that a rule that hides wins over a display of the look. */
  WORKS;

export { IMPORTANT } from './sheet.structure.js';
