/**
 * **A week and a day with hours**, over the same days with lists as the month: each day's list is its column of hours, and a timed event is placed in it by its
 * minutes. Whole days stand in a strip on top, which stays while the hours scroll under it. No node of the page is moved.
 *
 * **An event that goes on into a later day is drawn in its first day alone**, until midnight where it has a time.
 *
 * No grid role, and the events are in the Tab order as the page wrote them: days are lists under headings here too.
 */
import { adoptOwnSheet, borrowStyle } from '@verajs/components-utils';
import { eventsOf } from './days.js';
import { columnsOf, minutesOf, spanOf, timeOf } from './hours.js';
import type { SchedulerFrame, SchedulerServed, SchedulerSpan, SchedulerView } from './views.js';
import { weekStart } from './views.js';
import { WEEK_LOOK, WEEK_SHEET } from './week-sheet.js';

/** What a press, a drag and an arrow go by, in minutes. */
const STEP = 30;

const serve = ({ host, days: shown, rules, again }: SchedulerFrame): SchedulerServed => {
  const doc = host.ownerDocument;
  const list = shown[0].item.parentElement as HTMLElement;
  adoptOwnSheet(host, WEEK_SHEET, WEEK_LOOK);
  let days = shown;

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
  let styled = new Map<HTMLElement, ReturnType<typeof borrowStyle>>();
  const draw = (): void => {
    const before = styled;
    styled = new Map();
    const style = (event: HTMLElement): ReturnType<typeof borrowStyle> => {
      const held = before.get(event) ?? borrowStyle(event);
      before.delete(event);
      styled.set(event, held);
      return held;
    };
    let lines = 0;
    for (const day of days) {
      const timed: [HTMLElement, readonly [number, number]][] = [];
      let line = 0;
      for (const event of eventsOf(day)) {
        if (event.hidden) continue;
        const span = spanOf(event.dataset.start, event.dataset.end);
        event.toggleAttribute('data-vera-timed', span !== null);
        if (span === null) style(event).write('--vera-line', String(line++));
        else timed.push([event, span]);
      }
      lines = Math.max(lines, line);
      const columns = columnsOf(timed.map(([, span]) => span));
      timed.forEach(([event, [from, to]], index) => {
        const { write } = style(event);
        write('--vera-from', String(from / 60));
        write('--vera-for', String((to - from) / 60));
        write('--vera-column', String(columns[index].column));
        write('--vera-columns', String(columns[index].columns));
      });
    }
    for (const [event, held] of before) {
      held.giveBack();
      event.removeAttribute('data-vera-timed');
    }
    own.write('--vera-lines', String(lines));
    own.write('--vera-days', String(days.length));
    if (list.firstElementChild !== gutter) list.prepend(gutter);
  };
  const [from, to] = [minutesOf(rules.hours[0]) ?? 0, minutesOf(rules.hours[1]) ?? 1440];
  own.write('--vera-shown', String(to > from ? (to - from) / 60 : 24));
  draw();
  if (!again) list.scrollTop += hours[Math.floor(from / 60)].getBoundingClientRect().top - corner.getBoundingClientRect().bottom;

  /** By keys alone: a press would move what is under the pointer. The sheet's scroll padding keeps it clear of the strip (WCAG 2.4.11). */
  const onFocus = (event: FocusEvent): void => {
    if ((event.target as Element).matches(':focus-visible')) (event.target as Element).scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
    refresh: (now) => {
      days = now;
      draw();
    },
    release: () => {
      list.removeEventListener('focusin', onFocus);
      gutter.remove();
      own.giveBack();
      for (const [event, held] of styled) {
        held.giveBack();
        event.removeAttribute('data-vera-timed');
      }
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
