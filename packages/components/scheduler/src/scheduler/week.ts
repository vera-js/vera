/**
 * **A week and a day with hours**, over the same days with lists as the month: each day's list is its column of hours, and a timed event is placed in it by its
 * minutes. Whole days stand in a strip on top, which stays while the hours scroll under it. No node of the page is moved.
 *
 * An event over days: a whole day's is stretched over them in the strip, and one with a time has a box of ours in each later day.
 *
 * No grid role, and the events are in the Tab order as the page wrote them: days are lists under headings here too.
 */
import { adoptOwnSheet, borrowStyle, parseDay } from '@verajs/components-utils';
import { eventsOf, lastDay } from './days.js';
import { columnsOf, LEAST, minutesOf, spanOf, timeOf } from './hours.js';
import { painter, partsOf, putStyle } from './later.js';
import type { SchedulerFrame, SchedulerServed, SchedulerSpan, SchedulerView } from './views.js';
import { weekStart } from './views.js';
import { WEEK_LOOK, WEEK_SHEET, WEEK_WORKS } from './week-sheet.js';

/** What a press, a drag and an arrow go by, in minutes. */
const STEP = 30;

const serve = ({ host, days: shown, range, before: earlier, rules, again }: SchedulerFrame): SchedulerServed => {
  const doc = host.ownerDocument;
  const list = shown[0].item.parentElement as HTMLElement;
  adoptOwnSheet(host, WEEK_SHEET, WEEK_LOOK, WEEK_WORKS);
  let days = shown;
  let before = earlier;

  /** The hours' names beside the days. Not read out: an event's own text has its time. Its boxes are also what is measured, so the page's type size decides. */
  const gutter = doc.createElement('li');
  gutter.setAttribute('data-vera-own', 'hours');
  gutter.setAttribute('data-vera-part', 'hours');
  gutter.setAttribute('aria-hidden', 'true');
  const corner = doc.createElement('div');
  gutter.append(corner);
  const clock = new Intl.DateTimeFormat(rules.language, { hour: 'numeric', timeZone: 'UTC' });
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const cell = doc.createElement('div');
    cell.textContent = hour === 0 ? '' : clock.format(hour * 36e5);
    gutter.append(cell);
    return cell;
  });

  const own = borrowStyle(list);
  const paint = painter();
  const draw = (): void => {
    paint.begin();
    const whole = partsOf([...before, ...days], range, days.length, ({ dataset: { start, end } }) => spanOf(start, end) === null);
    for (const { event, at, span, line, first, last } of whole) paint.write(first ? event : paint.later(event, at, days[at - range[0]].list), { '--_vera-scheduler-line': line, '--_vera-scheduler-span': span }, undefined, last);
    const lines = Math.max(0, ...whole.map(({ line }) => line + 1));

    const timed: [HTMLElement, readonly [number, number], boolean][][] = days.map(() => []);
    for (const day of [...before, ...days])
      for (const event of eventsOf(day)) {
        const { start, end = '' } = event.dataset;
        const span = event.hidden ? null : spanOf(start, end);
        if (span === null) continue;
        const first = (parseDay(day.day) as number) - range[0];
        const last = Math.max(first, (lastDay(event) ?? -Infinity) - range[0]);
        for (let at = Math.max(0, first); at <= Math.min(last, days.length - 1); at++)
          if (at === first) timed[at].push([event, span, at === last]);
          else timed[at].push([paint.later(event, at + range[0], days[at].list), [0, at < last ? 1440 : Math.max(LEAST, minutesOf(end.slice(11, 16)) || 1440)], at === last]);
      }
    for (const each of timed) {
      const columns = columnsOf(each.map(([, span]) => span));
      each.forEach(([node, [begins, ends], last], index) => {
        const { column, columns: all } = columns[index];
        paint.write(node, { '--_vera-scheduler-from': begins / 60, '--_vera-scheduler-for': (ends - begins) / 60, '--_vera-scheduler-column': column, '--_vera-scheduler-columns': all }, 'data-vera-timed', last);
      });
    }
    paint.end();
    putStyle(list, own, '--_vera-scheduler-lines', String(lines));
    if (list.firstElementChild !== gutter) list.prepend(gutter);
  };
  const [from, to] = [minutesOf(rules.hours[0]) ?? 0, minutesOf(rules.hours[1]) ?? 1440];
  own.write('--_vera-scheduler-shown', String(to > from ? (to - from) / 60 : 24));
  draw();
  if (!again) list.scrollTop += hours[Math.floor(from / 60)].getBoundingClientRect().top - corner.getBoundingClientRect().bottom;

  /** By keys alone: a press would move what is under the pointer. The sheet's scroll padding keeps it clear of the strip (WCAG 2.4.11). */
  const onFocus = (event: FocusEvent): void => {
    const target = event.target as Element;
    /** The whole event, with its edge: its link alone may be clear of the strip and its top not. Then the link: one longer than what is shown is not moved by the first. */
    if (target.matches(':focus-visible')) for (const each of [target.closest('li[data-day]>:is(ol,ul)>li'), target]) each?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  list.addEventListener('focusin', onFocus);

  const height = (): number => hours[0].getBoundingClientRect().height;
  return {
    placeAt: (x, y) => {
      const found = days.find(({ item }) => {
        const { left, right } = item.getBoundingClientRect();
        return x >= left && x < right;
      });
      const box = list.getBoundingClientRect();
      /** A day may be scrolled under the hours' names. */
      const names = gutter.getBoundingClientRect();
      if (found === undefined || (x >= names.left && x <= names.right) || y < box.top || y > box.bottom || x < box.left || x > box.right) return null;
      if (y < corner.getBoundingClientRect().bottom) return { day: found.day, time: null, lane: null };
      const minutes = ((y - hours[0].getBoundingClientRect().top) / height()) * 60;
      return { day: found.day, time: timeOf(Math.max(0, Math.min(1440 - STEP, Math.floor(minutes / STEP) * STEP))), lane: null };
    },
    rectOf: ({ day, time }) => {
      const found = days.find((each) => each.day === day);
      if (found === undefined) return null;
      const { left, width } = found.item.getBoundingClientRect();
      const { DOMRect } = doc.defaultView as Window & typeof globalThis;
      const minutes = minutesOf(time ?? undefined);
      const strip = corner.getBoundingClientRect();
      if (minutes === null) return new DOMRect(left, strip.top, width, strip.height);
      return new DOMRect(left, hours[0].getBoundingClientRect().top + (minutes / 60) * height(), width, (STEP / 60) * height());
    },
    next: (place, key) => {
      if (key !== 'ArrowUp' && key !== 'ArrowDown') return null;
      const minutes = minutesOf(place.time ?? undefined);
      /** From the strip down into the hours shown first, and from midnight up into the strip. */
      const to = minutes === null ? (key === 'ArrowDown' ? from : null) : key === 'ArrowDown' ? Math.min(1440 - STEP, (Math.floor(minutes / STEP) + 1) * STEP) : minutes === 0 ? null : (Math.ceil(minutes / STEP) - 1) * STEP;
      if (to !== null) hours[Math.floor(to / 60)].scrollIntoView({ block: 'nearest' });
      return { ...place, time: to === null ? null : timeOf(to) };
    },
    refresh: (now, then) => {
      days = now;
      before = then;
      draw();
    },
    release: () => {
      list.removeEventListener('focusin', onFocus);
      gutter.remove();
      own.giveBack();
      paint.begin();
      paint.end();
    },
  };
};

const label = (first: number, last: number, language: string | undefined): string =>
  new Intl.DateTimeFormat(language, first === last ? { dateStyle: 'full', timeZone: 'UTC' } : { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).formatRange(first * 864e5, last * 864e5);

/** The seven days of the week. */
export const WEEK: SchedulerSpan = {
  range: (day, rules) => [weekStart(day, rules), weekStart(day, rules) + 6],
  step: (day, by) => day + by * 7,
  label: (day, rules) => label(weekStart(day, rules), weekStart(day, rules) + 6, rules.language),
};
/** One day. */
export const DAY: SchedulerSpan = { range: (day) => [day, day], step: (day, by) => day + by, label: (at, { language }) => label(at, at, language) };

export const week: SchedulerView = { ...WEEK, serve };
export const day: SchedulerView = { ...DAY, serve };
