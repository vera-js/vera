/**
 * **<vera-sortable-list> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: what a move works by: no text selected at a press on a handle, no page scrolled by a finger on it, the held item above the others, and no scroll anchoring meanwhile; and what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraSortableListStructure$';

const ROOT = '[data-vera-sortable-list]';
const HANDLE = ' button[data-vera-part="handle"]';
const STEPS = ' button:is([data-vera-part="earlier"],[data-vera-part="later"])';

export const RULES =
  `:where(${ROOT}${HANDLE}){-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}` +
  `:where(${ROOT}[data-vera-sorting]){-webkit-user-select:none;user-select:none}` +
  `:where(${ROOT} [data-vera-lifted]){position:relative;z-index:1}` +
  /** A scroller that follows the held item, or one standing aside, as its anchor scrolls on without end. */
  `:where(${ROOT}[data-vera-sorting],${ROOT}[data-vera-sorting] *){overflow-anchor:none}` +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where(${ROOT},${ROOT}${HANDLE},${ROOT}${STEPS}):where([hidden]:not([hidden="until-found"])){display:none}`;

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  /** `!important`: a page's `button{touch-action:manipulation}` is common, and with it a touch drag scrolls the page instead. */
  `:where(${ROOT}${HANDLE}){touch-action:none!important}`;
