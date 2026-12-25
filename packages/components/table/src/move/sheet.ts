/**
 * **The move entry's sheet**: a header that can be dragged, the one that is, and the edge it would stand at.
 *
 * In a layer inside the table's, `vera.move`, which the rules of `vera` itself win over whichever sheet came first, as the resize entry's is. The line is a
 * shadow, which none of them sets: it takes no room, and needs no `position` of a header that may be stuck.
 */
import { either, FOCUS } from '@verajs/components-utils';
import { at, OFF } from '../selectors.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraTableMoveLook$';

/** A header that can be moved, in its table. */
export const HEADER = `>thead>tr>th${either('data-vera-movable')}`;
const LIFTED = `${HEADER}[data-vera-lifted]`;
const drop = (side: string): string => `>thead>tr>th[data-vera-drop="${side}"]`;

export const LOOK =
  '@layer vera{@layer move{' +
  `${at(HEADER)}{cursor:grab}` +
  `${at(LIFTED)}{cursor:grabbing;opacity:.5}` +
  `${at(drop('left'))}{box-shadow:inset 3px 0 0 ${FOCUS}}` +
  `${at(drop('right'))}{box-shadow:inset -3px 0 0 ${FOCUS}}` +
  /** Shadows go with forced colors. A border there would take room, so the whole header is outlined. */
  `@media (forced-colors:active){${at('>thead>tr>th[data-vera-drop]')}{outline:3px solid Highlight;outline-offset:-3px}}` +
  `:where([data-vera-look="none"]){${OFF}:none}@container style(${OFF}:none){${at(HEADER)},${at('>thead>tr>th[data-vera-drop]')}{all:revert-layer}}` +
  /** What the drag needs of the engine, with the look off too: a finger still scrolls the page up and down, and no text is selected. */
  `:where([data-vera-table]${HEADER}){touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none}}}`;
