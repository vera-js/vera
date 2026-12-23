/**
 * **The sheet of the views with hours**, adopted by them alone. The layout is by what the view marks (`data-vera-own="hours"` in the list), not by its name, so a
 * page may give the view any. In rem, so the hours grow with the reader's type. The list itself scrolls, both ways where it is narrow; the strip of whole days and
 * the hours' names stay.
 */
import { ACCENT, BG, BORDER, FG_MUTED, RADIUS, SHOWN, SURFACE } from '@verajs/components-utils';

export const WEEK_SHEET = '_$veraSchedulerWeek$';

const LIST = '[data-vera-scheduler]>[data-vera-days]:has(>[data-vera-own="hours"])';
const DAY = `${LIST}>li[data-day]`;
const EVENT = `${DAY}>:is(ol,ul)>li`;
const GUTTER = `${LIST}>[data-vera-own="hours"]`;
const look = (selector: string): string => `:where(${selector.replace('[data-vera-scheduler]', '[data-vera-scheduler]:not([data-vera-look="none"])')})`;
const HEAD = 'var(--_vera-scheduler-head)';
const STRIP = `calc(${HEAD} + var(--_vera-scheduler-lines,0)*var(--_vera-scheduler-row))`;

/** Flex, not a grid of columns, and a head that spans its column: a sticky grid item stays within its own area. */
export const WEEK_LOOK =
  `${look(LIST)}{border:1px solid ${BORDER};border-radius:${RADIUS}}` +
  `${look(DAY)}{border-inline-start:1px solid ${BORDER}}` +
  `${look(`${DAY}>:is(h2,h3,h4,h5,h6)`)}{padding:.4rem .25rem;font-size:.875rem;text-align:center}` +
  `${look(`${DAY}>:is(ol,ul)`)}{background:repeating-linear-gradient(${BORDER} 0 1px,transparent 1px var(--_vera-scheduler-hour)) 0 calc(var(--_vera-scheduler-lines,0)*var(--_vera-scheduler-row))}` +
  `${look(`${GUTTER}>:not(:first-child)`)}{padding-inline-end:.35rem;font-size:.75rem;line-height:1;text-align:end;color:${FG_MUTED}}` +
  `${look(EVENT)}{padding:.1rem .35rem;border:1px solid ${BORDER};border-inline-start:3px solid ${ACCENT};border-radius:${RADIUS};background:${SURFACE};font-size:.875rem}`;

/** What holds with the look off too, outside the layer (`adoptOwnSheet`). */
export const WEEK_WORKS =
  `:where(${LIST}${SHOWN}){--_vera-scheduler-head:2.25rem;--_vera-scheduler-row:var(--vera-scheduler-row,1.6rem);--_vera-scheduler-hour:var(--vera-scheduler-hour,3rem);display:flex;align-items:flex-start;max-block-size:min(${STRIP} + var(--_vera-scheduler-shown,10)*var(--_vera-scheduler-hour),80vh);margin:0;padding:0;overflow:auto;list-style:none;scroll-padding-block-start:${STRIP};scroll-padding-inline-start:3.5rem}` +
  `:where(${DAY}${SHOWN}){display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:${HEAD} auto;flex:1 0 6rem;box-sizing:border-box;min-inline-size:0}` +
  /** In the head, which stays, and not after 24 hours. */
  `:where(${DAY}>[data-vera-part="add"]){grid-area:1/1/3/2;position:sticky;inset-block-start:0;z-index:3;align-self:start;justify-self:end;margin:.3rem .15rem}` +
  `:where(${DAY}>:is(h2,h3,h4,h5,h6)){grid-area:1/1/3/2;align-self:start;position:sticky;inset-block-start:0;z-index:2;box-sizing:border-box;block-size:${HEAD};margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:${BG}}` +
  `:where(${DAY}>:is(ol,ul)){grid-area:2/1;position:relative;box-sizing:border-box;block-size:calc(var(--_vera-scheduler-lines,0)*var(--_vera-scheduler-row) + 24*var(--_vera-scheduler-hour));margin:0;padding:0;list-style:none}` +
  /** Behind the whole days: an event with a time goes under it. */
  `:where(${DAY}>:is(ol,ul))::before{content:"";display:block;position:sticky;inset-block-start:${HEAD};z-index:1;block-size:calc(var(--_vera-scheduler-lines,0)*var(--_vera-scheduler-row));margin-block-end:calc(var(--_vera-scheduler-lines,0)*var(--_vera-scheduler-row)*-1);background:${BG}}` +
  /** Each takes no room of its own, so its line alone says where it is, and not its place in the list. */
  `:where(${EVENT}:not([data-vera-timed])){position:sticky;inset-block-start:calc(${HEAD} + var(--_vera-scheduler-line,0)*var(--_vera-scheduler-row));z-index:1;box-sizing:border-box;inline-size:calc(var(--_vera-scheduler-span,1)*100%);block-size:var(--_vera-scheduler-row);margin-block-end:calc(var(--_vera-scheduler-row)*-1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}` +
  `:where(${EVENT}[data-vera-timed]){position:absolute;box-sizing:border-box;inset-block-start:calc(var(--_vera-scheduler-lines,0)*var(--_vera-scheduler-row) + var(--_vera-scheduler-from)*var(--_vera-scheduler-hour));block-size:calc(var(--_vera-scheduler-for)*var(--_vera-scheduler-hour));inset-inline-start:calc(var(--_vera-scheduler-column)/var(--_vera-scheduler-columns)*100%);inline-size:calc(100%/var(--_vera-scheduler-columns));overflow:hidden}` +
  /** The end edges of `resizable`, as `length.ts` reads them. */
  `:where([resizable]${EVENT}[data-vera-ends])::after{content:"";position:absolute;inset-block:0;inset-inline-end:0;inline-size:8px;cursor:ew-resize}` +
  `:where([resizable]${EVENT}[data-vera-timed][data-vera-ends])::after{inset-block-start:auto;inset-inline:0;inline-size:auto;block-size:8px;cursor:ns-resize}` +
  `:where(${GUTTER}){flex:0 0 3.5rem;position:sticky;inset-inline-start:0;z-index:3;background:${BG}}` +
  `:where(${GUTTER}>:first-child){position:sticky;inset-block-start:0;z-index:1;block-size:${STRIP};background:${BG}}` +
  `:where(${GUTTER}>:not(:first-child)){box-sizing:border-box;block-size:var(--_vera-scheduler-hour)}`;
