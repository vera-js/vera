/**
 * **The month and the agenda, drawn.** Both are the sheet's work: a view writes next to nothing. Each is written against the type a page's own view is.
 */
import { borrowStyle } from '@verajs/components-utils';
import { linesOf, painter, partsOf } from './later.js';
import { AGENDA, MONTH, weekStart } from './views.js';
import type { SchedulerFrame, SchedulerServed, SchedulerView } from '../types.js';

/** A view whose places are days: the day under a point, and its box. By the boxes, since an event of an earlier day may lie over this one. */
const byDays = ({ days }: SchedulerFrame): Pick<SchedulerServed, 'placeAt' | 'rectOf' | 'next'> => ({
  placeAt: (x, y) => {
    const found = days.find(({ item }) => {
      const { left, right, top, bottom } = item.getBoundingClientRect();
      return x >= left && x < right && y >= top && y < bottom;
    });
    return found === undefined ? null : { day: found.day, time: null, lane: null };
  },
  rectOf: (place) => days.find(({ day }) => day === place.day)?.item.getBoundingClientRect() ?? null,
  next: () => null,
});

export const month: SchedulerView = {
  ...MONTH,
  serve: (frame) => {
    const { host, days, range, rules } = frame;
    const weekday = new Intl.DateTimeFormat(rules.language, { weekday: 'short', timeZone: 'UTC' });
    /** The first day stands under its weekday: where the month begins in the middle of a week, what is before it is empty. */
    const start = weekStart(range[0], rules);
    const [begins, ends] = [borrowStyle(days[0].item), borrowStyle(days[days.length - 1].item)];
    if (start < range[0]) begins.write('grid-column-start', String(range[0] - start + 1));
    /** And the last day has no neighbor to draw its end. */
    if ((range[1] - start) % 7 < 6) ends.write('--_vera-scheduler-end', '1px');
    /** Beside the list, since a list holds only its days. Each day's own name says its weekday, so this is not read out. */
    const head = host.ownerDocument.createElement('div');
    head.setAttribute('data-vera-part', 'weekdays');
    head.setAttribute('aria-hidden', 'true');
    for (let at = 0; at < 7; at++) {
      const name = host.ownerDocument.createElement('span');
      name.textContent = weekday.format((start + at) * 864e5);
      head.append(name);
    }
    const put = (): void => {
      const list = days[0].item.parentElement as HTMLElement;
      if (head.nextElementSibling !== list) list.before(head);
    };
    put();
    const paint = painter();
    const draw = (before: SchedulerFrame['before']): void => {
      paint.begin();
      const parts = partsOf([...before, ...days], range, 7, (_, until, day) => until > day, start);
      for (const { event, at, span, line, first, last } of parts)
        paint.write(first ? event : paint.later(event, at, days[at - range[0]].list), { '--_vera-scheduler-span': span, '--_vera-scheduler-line': line }, 'data-vera-bar', last);
      for (const [day, lines] of linesOf(parts)) paint.write(days[day - range[0]].item, { '--_vera-scheduler-bars': lines });
      paint.end();
    };
    draw(frame.before);
    return {
      ...byDays(frame),
      refresh: (_, before) => {
        put();
        draw(before);
      },
      release: () => {
        head.remove();
        begins.giveBack();
        ends.giveBack();
        paint.begin();
        paint.end();
      },
    };
  },
};

export const agenda: SchedulerView = {
  ...AGENDA,
  serve: (frame) => ({ ...byDays(frame), refresh: () => undefined, release: () => undefined }),
};
