/**
 * **An event made longer or shorter**, with `resizable`: by its end edge with a mouse or a pen, and by Alt with Up and Down. Nothing is written: the page is asked. An
 * event with a time, where a view draws its hours, ends at a time; any other ends on a day. A finger's way is the page's form: its drag is a scroll.
 */
import { dragOn, isoOf, parseDay } from '@verajs/components-utils';
import type { SchedulerPlace, SchedulerReason } from '../types.js';
import { FIELD, focusable, lastDay } from './days.js';
import { eatClick, eatRelease } from './eat.js';
import { serveEdge } from './edge.js';
import { LEAST, minutesOf, timeOf } from './hours.js';
import { eventOf } from './later.js';
import type { SchedulerServed } from './views.js';

export type LengthCalls = {
  host: HTMLElement;
  list: HTMLElement;
  eventAt: (node: EventTarget | null) => HTMLElement | null;
  dayOf: (item: HTMLElement) => string;
  served: () => SchedulerServed | undefined;
  /** The day's own box, which carries the mark of a drop. */
  itemOf: (day: string) => HTMLElement | null;
  /** The event with its new end over it, for the eye; null takes it away. */
  draw: (box: { left: number; top: number; width: number; height: number } | null) => void;
  isClosed: (day: string) => boolean;
  ask: (item: HTMLElement, end: SchedulerPlace, was: SchedulerPlace, reason: SchedulerReason) => boolean;
};

export type Length = {
  /** A key: true where it was this one's. */
  key: (event: KeyboardEvent, item: HTMLElement) => boolean;
  /** The page's own way, such as a form's. */
  to: (item: HTMLElement, end: SchedulerPlace) => boolean;
  release: () => void;
};

/** How far a press goes before it is a drag. */
const FAR = 4;
const GRIP = 8;
const DROP = 'data-vera-drop';

/** When an event ends, as it is drawn: one with a time and no end, or one before its start, is half an hour. */
export const endOf = (item: HTMLElement, day: string): SchedulerPlace => {
  const { start, end = '' } = item.dataset;
  const begins = minutesOf(start);
  const last = end.length >= 10 && parseDay(end.slice(0, 10)) !== null ? end.slice(0, 10) : day;
  if (begins === null) return { day: isoOf(Math.max(parseDay(day) as number, lastDay(item) ?? 0)), time: null, lane: null };
  const ends = minutesOf(end.length >= 10 ? end.slice(11, 16) : end);
  /** As a day begins is as the one before it ends. */
  if (last > day && ends === 0) return { day: isoOf((parseDay(last) as number) - 1), time: '24:00', lane: null };
  if (last > day) return { day: last, time: timeOf(ends ?? 1440), lane: null };
  return { day, time: timeOf(end.length === 10 ? 1440 : Math.min(1440, Math.max(ends ?? 0, begins + LEAST))), lane: null };
};

/** Places in order, as text: a day with no time is before its times. */
const order = ({ day, time }: SchedulerPlace): string => `${day} ${time ?? ''}`;

export const serveLength = ({ host, list, eventAt, dayOf, served, itemOf, draw, isClosed, ask }: LengthCalls): Length => {
  type Held = { item: HTMLElement; box: HTMLElement; timed: boolean; to: SchedulerPlace | null };
  let held: Held | null = null;
  let over: HTMLElement | null = null;
  let last: readonly [number, number] = [0, 0];
  /** Where the press was, until it is a drag. */
  let pressed: readonly [number, number] | null = null;

  /** An end the event may have: after its start, not where it is, and on a day that takes something. */
  const may = (item: HTMLElement, to: SchedulerPlace): boolean => {
    const day = dayOf(item);
    const start = { day, time: to.time === null ? null : (item.dataset.start ?? null), lane: null };
    return (to.time === null ? to.day >= day : order(to) > order(start)) && order(to) !== order(endOf(item, day)) && !isClosed(to.day);
  };

  /** The event whose end edge a point is on. A part that goes on has no end. */
  const gripped = (event: PointerEvent): Held | null => {
    const target = event.target as Element;
    const item = eventAt(eventOf(target) ?? target);
    const box = item === null ? null : ((target.closest('[data-vera-own="later"]') as HTMLElement | null) ?? item);
    if (item === null || box === null || target.closest(`button,${FIELD}`) !== null) return null;
    /** An edge is where the sheet draws one, on the part the event ends in, and says so by its cursor: a view of the page's may draw its own. */
    if (!/^(?:ew|ns)-resize$/.test((list.ownerDocument.defaultView as Window).getComputedStyle(box, '::after').cursor)) return null;
    const timed = box.hasAttribute('data-vera-timed');
    const { left, right, bottom } = box.getBoundingClientRect();
    if (timed) return event.clientY > bottom - GRIP ? { item, box, timed, to: null } : null;
    return (host.matches(':dir(rtl)') ? event.clientX < left + GRIP : event.clientX > right - GRIP) ? { item, box, timed, to: null } : null;
  };

  const look = (): void => {
    if (held === null) return;
    const { item, box, timed } = held;
    const place = served()?.placeAt(...last) ?? null;
    over?.removeAttribute(DROP);
    over = null;
    held.to = null;
    draw(null);
    if (place === null || (timed && place.time === null)) return;
    const cell = timed ? (served()?.rectOf(place) ?? null) : null;
    let to: SchedulerPlace = { day: place.day, time: timed ? null : endOf(item, dayOf(item)).time, lane: null };
    if (timed) {
      /** The end of the half hour under the pointer, or whatever step the view has: where its next one begins. */
      const next = served()?.placeAt(last[0], (cell?.bottom ?? last[1]) + 1) ?? null;
      const begins = minutesOf(place.time ?? undefined) as number;
      const then = minutesOf(next?.time ?? undefined);
      to = { ...to, time: timeOf(next?.day === place.day && then !== null && then > begins ? then : Math.min(1440, begins + LEAST)) };
    }
    if (!may(item, to)) return;
    held.to = to;
    if (cell === null) {
      over = itemOf(to.day);
      over?.setAttribute(DROP, '');
      return;
    }
    const { left, right, top } = box.getBoundingClientRect();
    /** On the event's own day from its start; on another the hours under the pointer. */
    const same = cell.left < right && cell.right > left;
    const from = same ? Math.min(top, cell.top) : cell.top;
    draw({ left: cell.left, width: cell.width, top: from, height: cell.bottom - from });
  };
  const edge = serveEdge(list, look);

  const stop = (): Held | null => {
    const done = held;
    held = null;
    edge.stop();
    over?.removeAttribute(DROP);
    over = null;
    draw(null);
    return done;
  };
  const drop = dragOn(list, {
    start: (event) => {
      if (!host.hasAttribute('resizable') || event.pointerType === 'touch') return false;
      held = gripped(event);
      pressed = [event.clientX, event.clientY];
      return held !== null;
    },
    move: (event) => {
      last = [event.clientX, event.clientY];
      /** A page that renders the event anew under the pointer ends it. */
      if (held === null || !held.item.isConnected) return false;
      if (pressed !== null && Math.hypot(last[0] - pressed[0], last[1] - pressed[1]) < FAR) return true;
      pressed = null;
      look();
      edge.at(...last);
      return true;
    },
    end: (back) => {
      const done = stop();
      /** A press on the edge is one on the event. */
      if (!back && pressed !== null && done?.item.isConnected) focusable(done.item)[0]?.click();
      /** Given up, or rendered anew, with the button still down; else a drag's click is none, and a press's goes to the list, which has the pointer. */
      if (back || !done?.item.isConnected) eatRelease(list.ownerDocument);
      else eatClick(list.ownerDocument);
      if (back || pressed !== null || done === null || !done.item.isConnected) return;
      if (done.to !== null && may(done.item, done.to)) ask(done.item, done.to, endOf(done.item, dayOf(done.item)), 'pointer');
    },
  });
  /** A link is dragged by itself. */
  const onDrag = (event: Event): void => {
    if (held !== null) event.preventDefault();
  };
  list.addEventListener('dragstart', onDrag, true);
  /** The press WebKit says as a `pointermove`, after a drag, is none to `dragOn`: on an edge it does nothing, and does not move the event. */
  const onLate = (event: PointerEvent): void => {
    if (event.button === 0 && host.hasAttribute('resizable') && gripped(event) !== null) event.preventDefault();
  };
  list.addEventListener('pointermove', onLate);

  return {
    key: (event, item) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !host.hasAttribute('resizable') || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return false;
      const day = dayOf(item);
      const was = endOf(item, day);
      const by = event.key === 'ArrowDown' ? 1 : -1;
      if (!item.hasAttribute('data-vera-timed')) {
        const to = { ...was, day: isoOf((parseDay(was.day) as number) + by) };
        if (may(item, to)) ask(item, to, was, 'keyboard');
        return true;
      }
      const next = served()?.next(was, event.key)?.time ?? null;
      /** The last step of a day begins before its end. */
      const time = next === was.time || (next !== null && by === 1 && next < (was.time as string)) ? '24:00' : next;
      const to = time === '00:00' ? { ...was, day: isoOf((parseDay(was.day) as number) - 1), time: '24:00' } : { ...was, time };
      if (time !== null && time !== was.time && may(item, to)) ask(item, to, was, 'keyboard');
      return true;
    },
    to: (item, end) => eventAt(item) === item && parseDay(end.day) !== null && (end.time === null ? item.dataset.start === undefined : item.dataset.start !== undefined && minutesOf(end.time) !== null) && may(item, end) && ask(item, end, endOf(item, dayOf(item)), 'script'),
    release: () => {
      drop();
      stop();
      list.removeEventListener('dragstart', onDrag, true);
      list.removeEventListener('pointermove', onLate);
    },
  };
};
