/**
 * **The resize entry's sheet**: the handle at the end of its header.
 *
 * In a layer inside the table's, `vera.resize`, which the rules of `vera` itself win over whichever sheet came first: a stuck
 * header cell keeps its `sticky`, and holds a handle as well as a `relative` one does.
 */
import { BORDER, FOCUS } from '@verajs/components-utils';
import { at, NARROW, OFF, STACKED } from '../selectors.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraTableResizeLook$';

const HEADER = '>thead>tr>th:has([data-vera-part="resize"])';
const RESIZE = '>thead>tr>th [data-vera-part="resize"]';

export const LOOK =
  '@layer vera{@layer resize{' +
  `${at(HEADER)}{position:relative}` +
  `${at(RESIZE)}{position:absolute;inset-block:0;inset-inline-end:0;box-sizing:border-box;inline-size:9px;border:0 solid ${BORDER};border-inline-end-width:2px}` +
  `${at(`${RESIZE}:is(:hover,:active):not([aria-disabled="true"])`)}{border-color:${FOCUS}}` +
  `${at(`${RESIZE}:focus-visible`)}{border-color:${FOCUS};outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `@media (pointer:coarse){${at(RESIZE)}{inline-size:24px}}` +
  /** A stacked table has no columns to resize. */
  `${NARROW}{${at(RESIZE, STACKED)}{display:none}}` +
  `@media print{${at(RESIZE)}{visibility:hidden}}` +
  `:where([data-vera-look="none"]){${OFF}:none}@container style(${OFF}:none){${at(HEADER)},${at(RESIZE)}{all:revert-layer}}` +
  /** What the drag needs of the engine, with the look off too: a finger on the handle does not scroll, and no text is selected. */
  `:where([data-vera-table]${RESIZE}){touch-action:none;user-select:none;-webkit-user-select:none;cursor:col-resize}` +
  `:where([data-vera-table]${RESIZE}[aria-disabled="true"]){cursor:default}}}`;
