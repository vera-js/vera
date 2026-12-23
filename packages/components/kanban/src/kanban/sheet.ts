/**
 * **<vera-kanban>'s sheet**, adopted into the host's own root. The look is `:where()`, so a page's rule wins: in a document any in no layer, in a shadow root
 * any with a weight, and `data-vera-look="none"` on the host drops it. What a drag needs stays without it: the handle's touch rules, the lifted card above
 * the others, no snapping while one is held, and a height for an empty column, which has no place otherwise.
 *
 * A column over its limit is told by its border's style too, never by color alone.
 */
import { BORDER, DANGER, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';

export const SHEET = '_$veraKanban$';

const ROOT = '[data-vera-kanban]';
const HOST = `${ROOT}:not([data-vera-look="none"])`;
const on = (selector: string): string => `:where(${HOST}${selector})`;
const COLUMN = ' :is(ul,ol)[data-column]';
const CARD = `${COLUMN}>li:not([data-vera-part="empty"])`;
const HANDLE = ' button[data-vera-part="handle"]';

export const LOOK =
  /** Across only: the rows that make room at the end of the highest column would bring a bar up and down. The room under it is theirs. */
  `${on('')}{display:flex;align-items:flex-start;gap:12px;padding:4px 4px 3em;overflow:auto hidden;scroll-snap-type:x proximity;color:${FG}}` +
  `${on('>*')}{flex:1 0 min(17em,85%);box-sizing:border-box;min-inline-size:0;scroll-snap-align:start}` +
  `${on(COLUMN)}{box-sizing:border-box;margin:0;padding:6px;list-style:none;border:1px solid ${BORDER};border-radius:${RADIUS}}` +
  `${on(`${COLUMN}[data-vera-over]`)}{border:2px dashed ${DANGER};padding:5px}` +
  `${on(CARD)}{margin-block-end:6px;padding:6px 8px;border:1px solid ${BORDER};border-radius:${RADIUS};background:${SURFACE}}` +
  `${on(`${COLUMN}>[data-vera-part="empty"]`)}{padding:6px 8px;color:${FG_MUTED}}` +
  `${on(HANDLE)}{display:inline-grid;place-items:center;box-sizing:border-box;min-inline-size:max(24px,1.75em);min-block-size:max(24px,1.75em);margin-inline-end:4px;padding:0;border:0;border-radius:${RADIUS};background:none;color:${FG_MUTED};font:inherit;vertical-align:middle;cursor:grab}` +
  `${on(`${HANDLE}:hover`)}{background:${HOVER};color:${FG}}` +
  `${on(`${HANDLE}:disabled`)}{opacity:.4;background:none;cursor:default}` +
  /** An empty handle draws two bars: borders, which forced colors keep. */
  `${on(`${HANDLE}:empty`)}::before{content:"";inline-size:1em;block-size:.375em;border-block:2px solid currentColor}` +
  `${on(`${HANDLE}:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${on('[data-vera-sorting="pointer"]')},${on(`[data-vera-sorting="pointer"]${HANDLE}`)}{cursor:grabbing}` +
  `${on(`[data-vera-sorting="keyboard"]${COLUMN}`)}{cursor:pointer}` +
  `${on(`[data-vera-sorting]${COLUMN}[data-closed]:not(:has([data-vera-lifted]))`)}{opacity:.6;cursor:not-allowed}` +
  `${on(`${CARD}[data-vera-lifted]`)}{outline:2px solid ${FOCUS};outline-offset:-1px;box-shadow:${SHADOW}}` +
  `@media (prefers-reduced-motion:no-preference){${on(`[data-vera-sorting]${CARD}:not([data-vera-lifted])`)}{transition:translate 160ms ease}}` +
  '@media (forced-colors:active){' +
  `${on(`${CARD}[data-vera-lifted]`)}{outline-color:Highlight}` +
  `${on(`${HANDLE}:focus-visible`)}{outline-color:CanvasText}` +
  `${on(`${HANDLE}:disabled`)}{opacity:1;color:GrayText}}` +
  /** From here on, what holds with the look off too. */
  `:where(${ROOT}${HANDLE}){-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}` +
  `:where(${ROOT}[data-vera-sorting]){-webkit-user-select:none;user-select:none}` +
  `:where(${ROOT} [data-vera-lifted]){position:relative;z-index:1}` +
  /** A scroller that follows the held card, or one standing aside, as its anchor scrolls on without end. */
  `:where(${ROOT}[data-vera-sorting],${ROOT}[data-vera-sorting] *){overflow-anchor:none}` +
  `:where(${ROOT}${COLUMN}){min-block-size:3em}` +
  /** The author's "no cards" row goes while a card is there. */
  `:where(${ROOT}${COLUMN}:has(>li:not([data-vera-part="empty"]))>[data-vera-part="empty"]){display:none}` +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where(${ROOT},${ROOT}${HANDLE}):where([hidden]:not([hidden="until-found"])){display:none}`;

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  /** `!important`: a page's `button{touch-action:manipulation}` is common, and with it a touch drag scrolls the page instead. */
  `:where(${ROOT}${HANDLE}){touch-action:none!important}` +
  `:where(${ROOT}[data-vera-sorting]){scroll-snap-type:none!important}`;
