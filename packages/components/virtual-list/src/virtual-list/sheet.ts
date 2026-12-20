/**
 * **<vera-virtual-list>'s sheet**, adopted into the host's own root. It has no look: the rows are the author's. These are
 * the rules the list needs, and `:where()` keeps them under the page's own.
 *
 * The rows stay in normal flow between two spacers, the list's own `::before` and `::after`. Their heights come from
 * properties on the list.
 */
import { SHOWN } from '@verajs/components-utils';

export const SHEET = '_$veraVirtualList$';

const ROOT = '[data-vera-virtual-list]';
const LIST = `${ROOT}>[data-vera-virtual-rows]`;
/** The element's mark of its axis: its own, as an attribute the page writes may be one it does not take (columns across). */
const ACROSS = `${ROOT}[data-vera-virtual-axis="across"]>[data-vera-virtual-rows]`;
const GRID = `${ROOT}[data-vera-virtual-axis="grid"]>[data-vera-virtual-rows]`;

export const RULES =
  `:where(${ROOT}){display:block;overflow:auto;overflow-anchor:none;position:relative}` +
  `:where(${LIST}){position:relative;margin:0;padding:0;list-style:none}` +
  `:where(${LIST})::before,:where(${LIST})::after{content:"";display:block;block-size:var(--_vera-virtual-before)}` +
  `:where(${LIST})::after{block-size:var(--_vera-virtual-after)}` +
  /** Out of the flow, at its own place: a row with focus that is far from what is seen. */
  `:where(${LIST}>[data-vera-kept]){position:absolute;inset-inline:0;inset-block-start:var(--_vera-virtual-at)}` +
  /**
   * Across, and in a grid, the spacers are the list's padding along the axis, written inline by the element so a page's reset of a
   * list's padding does not take them: as items they would have the page's `gap` beside them, which no size counts. The kept row at its place along the axis.
   */
  `:where(${ACROSS},${GRID})::before,:where(${ACROSS},${GRID})::after{content:none}` +
  `:where(${ACROSS}${SHOWN}){display:flex}:where(${ACROSS}>*){flex:none}` +
  `:where(${ACROSS}>[data-vera-kept]){inset-inline:auto;inset-block:0;inset-inline-start:var(--_vera-virtual-at)}` +
  /** A grid: the items in columns of one share each, the page's `gap` between them. */
  `:where(${GRID}${SHOWN}){display:grid;grid-template-columns:repeat(var(--_vera-virtual-columns,1),minmax(0,1fr))}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  `:where(${ROOT}[hidden]:not([hidden="until-found"])){display:none}`;
