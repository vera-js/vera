/**
 * **<vera-scheduler>'s sheet**, adopted into the host's own root. The look is `:where()`, so a page's rule wins: in a document any in no layer, in a shadow
 * root any with a weight, and `data-vera-look="none"` on the host drops it. What a view is stays without it: the days that are not on show, and the month's
 * seven columns.
 *
 * In a month the date in the corner is drawn from `data-vera-date`, and the day's heading is kept for a reader who does not see the grid: the page's headings
 * and ours then look alike, whatever the page wrote in its own. Nothing is told by color alone: today's date is also bold and underlined, a day that takes
 * nothing has a dashed edge, and an event that was cut has one too.
 */
import { FIELD } from './days.js';
import { ACCENT, BORDER, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SHOWN, SURFACE } from '@verajs/components-utils';

export const SHEET = '_$veraScheduler$';

const ROOT = '[data-vera-scheduler]';
const HOST = `${ROOT}:not([data-vera-look="none"])`;
const LIST = '>:is(ol,ul)[data-vera-days]';
const DAY = `${LIST}>li[data-day]`;
const MONTH = '[data-vera-view="month"]';
const AGENDA = '[data-vera-view="agenda"]';
const on = (selector: string): string => `:where(${HOST}${selector})`;

export const LOOK =
  `${on('>[data-vera-part="place"]')}{border:2px dashed ${FOCUS};border-radius:${RADIUS}}` +
  `${on('>[data-vera-part="box"]')}{border:1px solid ${ACCENT};background:${HOVER};opacity:.6}` +
  `${on('')}{color:${FG}}` +
  `${on(LIST)},${on(`${DAY}>:is(ol,ul)`)}{margin:0;padding:0;list-style:none}` +
  `${on(`${MONTH}${LIST}`)}{flex:1 0 auto;grid-auto-rows:minmax(7em,1fr);border:1px solid ${BORDER};border-radius:${RADIUS};overflow:hidden}` +
  `${on(`${MONTH}>[data-vera-part="weekdays"]`)}{padding:0 1px 4px;font-size:.8em;text-align:center;color:${FG_MUTED}}` +
  `${on(`${MONTH}>[data-vera-part="weekdays"]>span`)}{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}` +
  /** Hairlines by the cells' own start edges; those on the first column and row lie under the list's. */
  `${on(`${MONTH}${DAY}${SHOWN}`)}{display:flex;flex-direction:column;box-sizing:border-box;min-inline-size:0;padding:4px;border:0 solid ${BORDER};border-block-start-width:1px;border-inline-start-width:1px;border-inline-end-width:var(--_vera-scheduler-end,0);margin:-1px 0 0 -1px}` +
  `${on(`${MONTH}${DAY}:dir(rtl)`)}{margin:-1px -1px 0 0}` +
  `${on(`${MONTH}${DAY}`)}::before{content:attr(data-vera-date);content:attr(data-vera-date)/"";flex:none;box-sizing:border-box;block-size:calc(var(--_vera-scheduler-date) - 4px);font-size:.85em;line-height:1.6;font-variant-numeric:tabular-nums}` +
  /** WCAG 2.5.8's 24px. Seen where it can be pressed: under a pointer, with the focus in the day, and always where nothing hovers. */
  `${on(`${DAY}>[data-vera-part="add"]`)}{box-sizing:border-box;min-inline-size:24px;min-block-size:24px;padding:0;border:0;border-radius:${RADIUS};background:${HOVER};color:${FG};font:inherit;line-height:1;cursor:pointer}` +
  `${on(`${MONTH}${DAY}>[data-vera-part="add"]`)}{position:absolute;inset-block-start:2px;inset-inline-end:2px}` +
  `@media (hover:hover){${on(`${MONTH}${DAY}:not(:hover,:focus-within)>[data-vera-part="add"]`)}{opacity:0}}` +
  /** No height of its own: a full day scrolls, and its week stays as high as the others. */
  `${on(`${MONTH}${DAY}>:is(ol,ul)`)}{flex:1 0 0;block-size:0;min-block-size:0;margin-block-start:calc(var(--_vera-scheduler-bars,0)*var(--_vera-scheduler-row));overflow:hidden auto;scrollbar-width:thin}` +
  /** Below the bars there is still an event to see and to press. */
  `${on(`${MONTH}${DAY}>:is(ol,ul):has(>li:not([data-vera-bar],[hidden]))`)}{min-block-size:max(24px,var(--_vera-scheduler-row))}` +
  `${on(`${MONTH}${DAY}>:is(ol,ul)>li`)}{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}` +
  `${on(`${MONTH}${DAY}[data-vera-beside]`)}{color:${FG_MUTED}}` +
  `${on(`${DAY}[aria-current="date"]`)}::before,${on(`${AGENDA}${DAY}[aria-current="date"]>:is(h2,h3,h4,h5,h6)`)}{font-weight:700;text-decoration:underline 2px;text-underline-offset:.2em;color:${ACCENT}}` +
  `${on(`${DAY}[data-vera-unavailable]`)}{background:${HOVER}}` +
  `${on(`${MONTH}${DAY}[data-vera-unavailable]`)}::before{text-decoration:line-through}` +
  `${on(`${AGENDA}${DAY}`)}{margin-block-end:1em}` +
  `${on(`${AGENDA}${DAY}>:is(h2,h3,h4,h5,h6)`)}{margin:0 0 .25em;font-size:1em}` +
  `${on(`${DAY}>:is(ol,ul)>li[data-vera-cut]`)}{opacity:.6;outline:1px dashed currentColor;outline-offset:-1px}` +
  /** Under a finger, which no picture of it goes along with. */
  `${on(`${DAY}>:is(ol,ul)>li[data-vera-lifted]`)}{opacity:.6;outline:2px solid ${ACCENT};outline-offset:-2px}` +
  /** Inside the event's own box, so a day that scrolls shows all of it. */
  `${on(`${DAY}>:is(ol,ul)>li[data-vera-picked]`)}{box-shadow:inset 0 0 0 2px ${ACCENT}}` +
  `${on(`${DAY}[data-vera-drop]`)}{outline:2px dashed ${FOCUS};outline-offset:-2px}` +
  `${on(`${DAY}:focus-visible`)},${on(`${MONTH}${DAY} :focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `${on(`${MONTH}${DAY}>:is(ol,ul)>li[data-vera-bar]`)}{padding-inline:4px;border:1px solid ${BORDER};border-inline-start:3px solid ${ACCENT};border-radius:${RADIUS};background:${SURFACE};color:${FG}}` +
  '@media (forced-colors:active){' +
  /** Shadows are not drawn there. */
  `${on(`${DAY}>:is(ol,ul)>li[data-vera-picked]`)}{outline:2px solid Highlight;outline-offset:-2px}` +
  `${on(`${DAY}[data-vera-drop]`)}{outline-color:Highlight}` +
  `${on(`${DAY}:focus-visible`)},${on(`${MONTH}${DAY} :focus-visible`)}{outline-color:CanvasText}` +
  `${on(`${DAY}[data-vera-unavailable]`)}{color:GrayText}}` +
  /* From here on, what holds with the look off too. */
  `:where(${ROOT}${SHOWN}){display:block;position:relative}` +
  `:where(${ROOT}>:is([data-vera-part="place"],[data-vera-part="box"])){position:absolute;box-sizing:border-box;pointer-events:none;z-index:3}` +
  `:where(${ROOT}${MONTH}${LIST}${SHOWN}){display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}` +
  /** In rem: the date, the bars and the room the lists keep for them are in nodes of three font sizes. */
  `:where(${ROOT}${MONTH}${DAY}){--_vera-scheduler-date:1.75rem;--_vera-scheduler-row:var(--vera-scheduler-row,1.6rem);position:relative}` +
  /** The edge of `resizable` stands in it, without the look too. */
  `:where(${ROOT}${MONTH}${DAY}>:is(ol,ul)>li){position:relative}` +
  `:where(${ROOT}${MONTH}>[data-vera-part="weekdays"]){display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}` +
  /** A host with a height of its own shares it among the weeks. */
  `${on(MONTH + SHOWN)}{display:flex;flex-direction:column}` +
  /** The page's buttons straight in the host: a column would stretch each to the calendar's width. */
  `${on(`${MONTH}>:is(button,[data-vera-part="previous"],[data-vera-part="next"],[data-vera-part="today"])`)}{align-self:flex-start}` +
  `${on(`${MONTH}${DAY}>:is(h2,h3,h4,h5,h6)`)},:where(${ROOT} :is([data-vera-part="cut"],[data-vera-part="picked"])){position:absolute;inline-size:1px;block-size:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}` +
  /**
   * An event over days: the page's own node out of its day's list, over the days to its week's end, in a line that every day under it keeps free. Its box is the
   * day's, so the list that scrolls does not cut it off.
   */
  `:where(${ROOT}${MONTH}${DAY}>:is(ol,ul)>li[data-vera-bar]){position:absolute;z-index:1;box-sizing:border-box;inset-block-start:calc(var(--_vera-scheduler-date) + var(--_vera-scheduler-line)*var(--_vera-scheduler-row));inset-inline-start:0;inline-size:calc(var(--_vera-scheduler-span)*100%);block-size:var(--_vera-scheduler-row)}` +
  /** A finger that holds an event selects no text of it: the selection comes about 200 ms after the event is lifted. A field in it is one all the same. */
  `@media (any-pointer:coarse){:where(${ROOT}[movable]${DAY}>:is(ol,ul)>li){-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}` +
  `:where(${ROOT}[movable]${DAY}>:is(ol,ul)>li :is(${FIELD})){-webkit-user-select:auto;user-select:auto}}` +
  `:where(${ROOT} [data-vera-own="later"]){cursor:pointer}` +
  /** The end edge: 8 px, as `length.ts` reads it. A pseudo-element, so that nothing is in the page's nodes; over the link, which would be pressed there. */
  `:where(${ROOT}[resizable]${MONTH}${DAY}>:is(ol,ul)>li:is([data-vera-ends],:not([data-vera-bar])))::after{content:"";position:absolute;inset-block:0;inset-inline-end:0;inline-size:8px;cursor:ew-resize}`;

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  /** An agenda is the days that hold something. */
  `${ROOT}${LIST}>[data-vera-out],${ROOT}${AGENDA}${LIST}>[data-vera-own]{display:none!important}`;
