/** **The `./views` entry: what a view of the page's own is written with**, and what our own are written against. */
import * as dates from '@verajs/components-utils';

/** A day's number, counted from 1970-01-01, from `YYYY-MM-DD`; null for a text that names no date. */
export const parseDay = (text: string): number | null => dates.parseDay(text);
/** `YYYY-MM-DD` from a day's number. */
export const isoOf = (day: number): string => dates.isoOf(day);
export { daysBetween } from './scheduler/days-of.js';
export { AGENDA, MONTH, weekStart } from './scheduler/views.js';
export type { SchedulerPlace } from './types.js';
export type { SchedulerDay, SchedulerFrame, SchedulerRules, SchedulerServed, SchedulerSpan, SchedulerView } from './scheduler/views.js';
