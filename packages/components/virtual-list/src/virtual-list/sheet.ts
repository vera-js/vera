/**
 * **<vera-virtual-list>'s sheet**, adopted into the host's own root. It has no look: the rows are the author's. These are
 * the rules the list needs, and `:where()` keeps them under the page's own.
 *
 * The rows stay in normal flow between two spacers, the list's own `::before` and `::after`. Their heights come from
 * properties on the list: changed as padding the engines' scroll anchoring is off for that change, and the view jumps; changed
 * here it is not (Chromium 159, Firefox 159 and WebKit 27).
 */
export const SHEET = '_$veraVirtualList$';

const ROOT = '[data-vera-virtual-list]';
const LIST = `${ROOT}>[data-vera-virtual-rows]`;

export const RULES =
  `:where(${ROOT}){display:block;overflow:auto;position:relative}` +
  `:where(${LIST}){position:relative;margin:0;padding:0;list-style:none}` +
  `:where(${LIST})::before,:where(${LIST})::after{content:"";display:block;overflow-anchor:none;block-size:var(--_vera-virtual-before)}` +
  `:where(${LIST})::after{block-size:var(--_vera-virtual-after)}` +
  /** Out of the flow, at its own place: a row with focus that is far from what is seen. */
  `:where(${LIST}>[data-vera-kept]){position:absolute;inset-inline:0;inset-block-start:var(--_vera-virtual-at)}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  `:where(${ROOT}[hidden]:not([hidden="until-found"])){display:none}`;
