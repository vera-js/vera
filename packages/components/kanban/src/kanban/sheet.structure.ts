/**
 * **<vera-kanban> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: what a move works by: no text selected at a press on a handle, no page scrolled by a finger on it, the held card above the others, no scroll anchoring and no snapping meanwhile, a least height for a column, and what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraKanbanStructure$';

const ROOT = '[data-vera-kanban]';
const COLUMN = ' :is(ul,ol)[data-column]';
const HANDLE = ' button[data-vera-part="handle"]';

export const RULES =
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
