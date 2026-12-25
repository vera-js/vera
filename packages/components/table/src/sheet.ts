/**
 * **The table's look, one rule set**, on the `<table>` the author writes (`data-vera-table`) and the wrapper around it
 * (`data-vera-table-scroll`).
 *
 * - **Zero specificity** (`:where`), so a page's rule wins, a `:where()` one too, in a shadow root as well: this sheet has its own `@layer vera` there. A sort sign's
 *   rule weighs its one pseudo-element. `data-vera-look="none"` on the table drops the look and keeps the behavior. Only its own cells are served: a table in a cell is the
 *   author's.
 * - **No rule sets `display` on a table, a section, a row or a cell** but where the author asks for a stacked one: in an engine
 *   that ties roles to it, that would take the table away from a screen reader. So a stacked table is one whose every part
 *   says its role (`stacked.ts`), and any other stays a table. It is measured by its wrapper, not the screen: what is
 *   narrow is the room it has. One gives a closed detail row a row's own, where scripting is off.
 * - **Separate borders at no spacing**, because a collapsed border belongs to the table and stays behind when a cell sticks.
 * - **The sort sign** is drawn in the button with empty alternative text: both triangles where the column can be sorted, one
 *   where it is (a shape, never color alone). The declaration without the text comes first, for an engine that refuses the other.
 * - **Sticky**: the `<thead>` itself, and the first cell of each row. Stuck cells take their row's background, so each row has an
 *   opaque one: a stripe is painted over the surface, since a page's hover color may let text through. `isolation` keeps the `z-index`es inside the table.
 * - **Stripes** count the rows that show: a hidden row and a detail row are skipped.
 * - **The sign of a row's expand button** is a plus or a minus, which reads the same right to left, with no alternative text:
 *   `aria-expanded` says it.
 */
import { ACCENT, BORDER, drawn, either, FG, FG_MUTED, FOCUS, HOVER, SURFACE, UP_DOWN } from '@verajs/components-utils';
import { at, NARROW, OFF, STACKED } from './selectors.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraTableLook$';

const CELL = '>:is(thead,tbody,tfoot)>tr>:is(td,th)';
const SORT = '>thead>tr>th [data-vera-part="sort"]';
/** The button that shows a row's detail rows. */
const EXPAND = '>tbody>tr [data-vera-part="expand"]';
/** Both buttons, in one state. */
const buttons = (state = ''): string => `${at(SORT + state)},${at(EXPAND + state)}`;
const sorted = (direction: string): string => `>thead>tr>th[aria-sort="${direction}"] [data-vera-part="sort"]`;
const DISABLED = ':is(:disabled,[aria-disabled="true"])';
const HEADER = either('data-vera-sticky', '~="header"');
const COLUMN = either('data-vera-sticky', '~="column"');
const ALL = either('data-vera-borders', '="all"');
const SHOWS = ':not([hidden])';
const LABEL = `${CELL}:is([data-vera-cell-label],[data-label])`;
/** A row's first cell that shows: the page may hide a column. */
const FIRST = `${CELL}:nth-child(1 of :not([hidden]))`;
/** CSS's escape for a new line, inside a string. */

const RULES =
  `:where([data-vera-table-scroll]){position:relative;overflow:auto;max-inline-size:100%}` +
  /** Only then: a container takes no width from what is in it. */
  `:where([data-vera-table-scroll]:has(>[data-vera-table]${either('data-vera-stacked')})){container:vera-table/inline-size}` +
  /** Inside the edge: the wrapper's own box may be cut by what is around it. */
  `:where([data-vera-table-scroll]:focus-visible){outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `@media print{:where([data-vera-table-scroll]){overflow:visible}}` +
  `${at()}{isolation:isolate;border-collapse:separate;border-spacing:0;inline-size:100%;color:${FG}}` +
  `${at('>caption')}{padding-block:.5em;font-weight:600;text-align:start}` +
  `${at(CELL)}{padding:.5em .75em;border:0 solid ${BORDER};border-block-end-width:1px;text-align:start;vertical-align:top}` +
  `${at(CELL, either('data-vera-density', '="compact"'))}{padding:.25em .5em}` +
  `${at(CELL, either('data-vera-density', '="comfortable"'))}{padding:.75em 1em}` +
  `${at('>thead>tr>th')}{vertical-align:bottom}` +
  `${at('>:is(thead,tbody,tfoot)>tr>th')},${at('>tfoot>tr>td')}{font-weight:600}` +
  `${at(`${CELL}${either('data-vera-numeric')}`)}{text-align:end;font-variant-numeric:tabular-nums}` +
  `${at(CELL, either('data-vera-borders', '="none"'))}{border-width:0}` +
  `${at(CELL, ALL)}{border-inline-end-width:1px}` +
  `${at('', ALL)}{border:0 solid ${BORDER};border-block-start-width:1px;border-inline-start-width:1px}` +
  `${at('>:is(thead,tbody,tfoot)>tr', either('data-vera-sticky'))}{background:${SURFACE}}` +
  `${at('>tbody>tr:nth-child(even of :not([hidden],[data-vera-part="detail"]))', either('data-vera-zebra'))}{background:linear-gradient(${HOVER},${HOVER}) ${SURFACE}}` +
  `${at('>tbody>tr:has([data-vera-part="row-check"]:checked)')}{background:color-mix(in srgb,${ACCENT} 12%,${SURFACE})}` +
  `${at('>thead', HEADER)}{position:sticky;inset-block-start:0;z-index:2}` +
  /** A focused control is not left under the stuck header; a taller one than this needs the page's own margin. */
  `${at('>tbody :is(a,button,input,select,textarea,[tabindex])', HEADER)}{scroll-margin-block-start:3.5em}` +
  `${at(FIRST, COLUMN)}{position:sticky;inset-inline-start:0;z-index:1;border-inline-end-width:1px;background:inherit}` +
  `${buttons()}{display:inline-flex;align-items:center;gap:.375em;box-sizing:border-box;min-inline-size:24px;min-block-size:24px;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:inherit;text-decoration:none;cursor:pointer}` +
  `${buttons(':hover')}{text-decoration:underline;text-underline-offset:.2em}` +
  `${buttons(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${buttons(DISABLED)}{color:${FG_MUTED};text-decoration:none;cursor:default}` +
  `${at(SORT)}::after{flex:none;${drawn(UP_DOWN, '1em')};inline-size:.5em;opacity:.6}` +
  `${at(sorted('ascending'))}::after{background:linear-gradient(currentColor 50%,#0000 0);opacity:1}` +
  `${at(sorted('descending'))}::after{background:linear-gradient(#0000 50%,currentColor 0);opacity:1}` +
  `${at(EXPAND)}::before{content:"+";content:"+" / "";flex:none;inline-size:1em;text-align:center}` +
  `${at(`${EXPAND}[aria-expanded="true"]`)}::before{content:"";inline-size:.5em;margin-inline:.25em;border-block-start:.09em solid}` +
  /** Stripes and a row's tint go with every other background, so each row keeps a line; the checked box says which is selected. */
  `@media (forced-colors:active){${at(CELL)}{border-color:CanvasText;border-block-end-width:1px}${buttons(DISABLED)}{color:GrayText}}` +
  /**
   * Stacked: each row a block, each cell a line of it under its column's name, which has no alternative text, since the
   * cell's header is read with it. The header's buttons and boxes stay in reach, in a line above the rows; a header with
   * neither is clipped, so it still heads its column for a screen reader.
   */
  `${NARROW}{` +
  `${at('', STACKED + SHOWS)},${at(`>:is(caption,thead,tbody,tfoot)${SHOWS}`, STACKED)},${at(`>:is(thead,tbody,tfoot)>tr${SHOWS}`, STACKED)},${at(CELL + SHOWS, STACKED)}{display:block}` +
  `${at('', STACKED)}{max-inline-size:100%;border-width:0}` +
  `${at('>:is(tbody,tfoot)>tr', STACKED)}{padding-block:.5em;border-block-end:1px solid ${BORDER}}` +
  `${at(CELL, STACKED)}{position:static;padding:.25em .75em;border-width:0;text-align:start}` +
  `${at(LABEL, STACKED)}::before{content:attr(data-vera-cell-label);content:attr(data-vera-cell-label) / "";display:block;color:${FG_MUTED};font-size:.875em;font-weight:400}` +
  /** One served by the name before, until the next minor version. */
  `${at(`${CELL}[data-label]:not([data-vera-cell-label])`, STACKED)}::before{content:attr(data-label);content:attr(data-label) / ""}` +
  `${at(`>thead>tr>:is(td,th)${SHOWS}`, STACKED)}{display:inline-block}` +
  `${at('>thead>tr>:not(:has(a,button,input,select))', STACKED)}{position:absolute;inline-size:1px;block-size:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}` +
  /** On paper nothing scrolls or sticks; the browser repeats the `<thead>` on each page by itself. */
  `@media print{${at('>thead')},${at(FIRST)}{position:static}${at('>:is(thead,tbody,tfoot)>tr')}{break-inside:avoid}` +
  `${at('>thead>tr>th:not([aria-sort="ascending"],[aria-sort="descending"]) [data-vera-part="sort"]')}::after,${at(EXPAND)}::before{content:none}}` +
  /** Last: the buttons' display above would win over the engine's own rule for `hidden`. */
  ':where([data-vera-table] :is([data-vera-part="sort"],[data-vera-part="expand"])[hidden]:not([hidden="until-found"])){display:none}';

/**
 * Every part the look styles, once: each rule above narrows one of these by the table's own attributes or a state, so
 * reverting these reverts them all, and an element the layer does not style is left as it was. The wrapper's rules and
 * a hidden button's are not the look's and stay, as with the switch on the table.
 */
const OWN = [
  at(), at('>:is(caption,thead,tbody,tfoot)'), at('>:is(thead,tbody,tfoot)>tr'), at(CELL), `${at(LABEL)}::before`,
  at('>tbody :is(a,button,input,select,textarea,[tabindex])'), at(SORT), `${at(SORT)}::after`, at(EXPAND), `${at(EXPAND)}::before`,
];

/**
 * With no script nothing opens a closed detail row, so it shows, and the button that would open it goes; one that submits is
 * the server's. Only the sheet as a file says this to anyone. After the switch, so a page with the look off has it too.
 */
const UNSCRIPTED =
  '@media (scripting:none){:where([data-vera-table]>tbody>tr[data-vera-part="detail"][hidden]){display:table-row}' +
  ':where([data-vera-table]>tbody>tr [data-vera-part="expand"][type="button"]){display:none}}';

export const LOOK =
  `@layer vera{${RULES}:where([data-vera-look="none"]){${OFF}:none}@container style(${OFF}:none){${OWN.join(',')}{all:revert-layer}}${UNSCRIPTED}}`;
