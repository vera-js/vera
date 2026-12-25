/**
 * **An array of events as the days the markup has**, for a page that holds no days. Pure, and an entry of its own. A wall time (no `Z`, no offset) is never
 * converted, whatever the zone; an instant is, into `timeZone`.
 */
import { isoOf, parseDay } from '@verajs/components-utils';

/** `YYYY-MM-DD`, `YYYY-MM-DDTHH:MM`, or an instant with `Z` or an offset. A day as the end is its last day, and a time of 24:00, which the element's events give, is an end's alone. */
export type SchedulerEvent = { start: string; end?: string };
/** What `data-start` and `data-end` hold: null where there is none, and a day before the time where the end is on a later day. An end at midnight is `24:00` of the day before. */
export type SchedulerEntry<T> = { event: T; start: string | null; end: string | null };
/** One day, with the events on it. */
export type SchedulerDayOf<T> = { day: string; events: SchedulerEntry<T>[] };
/** The first and the last day wanted. The zone is the runtime's where none is given. */
export type DaysOfOptions = { from: string; to: string; timeZone?: string };

type Wall = { day: string; time: string | null };

const INSTANT = /T.*(?:Z|[+-]\d\d:?\d\d)$/i;

/** @throws RangeError for a text that names no date, so a wrong field is seen at once and not as a calendar that lacks an event */
const reader = (timeZone: string | undefined): ((text: string, index: number, end?: boolean) => Wall) => {
  let format: Intl.DateTimeFormat | undefined;
  const refuse = (text: string, index: number): RangeError => new RangeError(`[vera] scheduler: event ${index} (from 0) has "${text}", which is no date`);
  return (text, index, end = false) => {
    if (INSTANT.test(text)) {
      const at = new Date(text);
      if (Number.isNaN(at.getTime())) throw refuse(text, index);
      format ??= new Intl.DateTimeFormat('en-u-ca-gregory-nu-latn', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      const part = Object.fromEntries(format.formatToParts(at).map(({ type, value }) => [type, value]));
      return { day: `${(part.year as string).padStart(4, '0')}-${part.month}-${part.day}`, time: `${part.hour}:${part.minute}` };
    }
    const found = /^(\d{4}-\d\d-\d\d)(?:T((?:[01]\d|2[0-3]):[0-5]\d|24:00)(?::\d\d(?:\.\d+)?)?)?$/.exec(text);
    if (found === null || parseDay(found[1]) === null || (found[2] === '24:00' && (!end || !text.endsWith('24:00')))) throw refuse(text, index);
    return { day: found[1] as string, time: found[2] ?? null };
  };
};

/**
 * Midnight on a later day ends the day before: no minute of the later one is the event's. A whole day's event has no time at its end, so a time there says
 * only which day. An end before the start is left as it is, for the element to tell in development.
 */
const endOf = (start: Wall, end: Wall): Wall => {
  const { day, time } = atMidnight(end) && end.day > start.day ? { day: isoOf((parseDay(end.day) as number) - 1), time: '24:00' } : end;
  return { day, time: start.time === null ? null : time };
};
const atMidnight = ({ time }: Wall): boolean => time === '00:00';

/**
 * The days that hold something, in order, each with its events: whole days first, then by time. An event that began before `from` and reaches into the range
 * stands in the day it began, as the markup asks; one that repeats is given once for each time, by the page.
 */
export const daysOf = <T extends SchedulerEvent>(events: Iterable<T>, { from, to, timeZone }: DaysOfOptions): SchedulerDayOf<T>[] => {
  const read = reader(timeZone);
  const days = new Map<string, SchedulerEntry<T>[]>();
  let index = -1;
  for (const event of events) {
    const start = read(event.start, ++index);
    const end = event.end === undefined ? null : endOf(start, read(event.end, index, true));
    if (start.day > to || (end !== null && end.day > start.day ? end.day : start.day) < from) continue;
    const held = days.get(start.day) ?? [];
    days.set(start.day, held);
    /** The same day is not written again, and a whole day's end on it says nothing. */
    const last = end === null ? null : end.day === start.day ? end.time : end.time === null ? end.day : `${end.day}T${end.time}`;
    held.push({ event, start: start.time, end: last });
  }
  for (const held of days.values()) held.sort((a, b) => ((a.start ?? '') < (b.start ?? '') ? -1 : (a.start ?? '') > (b.start ?? '') ? 1 : 0));
  return [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, held]) => ({ day, events: held }));
};

/** Every day from `from` to `to`, both with it. */
export const daysBetween = (from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, at) => isoOf(from + at));
