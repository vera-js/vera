/**
 * **What a view is, and the arithmetic of ours, with no DOM in it.** A day is its count of days from 1970-01-01 (`date-math.ts`). The views here are written
 * against the same type as a page's own.
 */
import { dateOf, dayIn, monthOf, monthStart, weekdayOf } from '@verajs/components-utils';

/** Where an event can be. `time` is null in a day without hours, and `lane` until a view has lanes. */
export type SchedulerPlace = { day: string; time: string | null; lane: string | null };

/** The first day of the week, Sunday 0, and the language around the element. */
export type SchedulerRules = { first: number; language: string | undefined };

/** One day on show: the page's own `<li data-day>`, or one of ours where the page wrote none, and its list. */
export type SchedulerDay = { day: string; item: HTMLElement; list: HTMLElement };

/** What a view is given. It writes classes and properties of its own and moves no node. */
export type SchedulerFrame = { host: HTMLElement; days: readonly SchedulerDay[]; rules: SchedulerRules };

/** What a view answers. Choosing, the keys between days, the drags and what is said are the element's. */
export type SchedulerServed = {
  /** The place under a point of the viewport. */
  placeAt(x: number, y: number): SchedulerPlace | null;
  /** Where it is drawn: the mark of a drop, and what is scrolled into sight. */
  rectOf(place: SchedulerPlace): DOMRect | null;
  /** The place an arrow leads to; null lets the element decide, by days. */
  next(place: SchedulerPlace, key: string): SchedulerPlace | null;
  /** These days changed: their events, or the days themselves. */
  refresh(days: readonly SchedulerDay[]): void;
  release(): void;
};

export type SchedulerView = {
  /** The first and the last day on show, for a date in it. */
  range(day: number, rules: SchedulerRules): readonly [first: number, last: number];
  /** The date `by` steps on: the next month, the next week. */
  step(day: number, by: number, rules: SchedulerRules): number;
  serve(frame: SchedulerFrame): SchedulerServed;
};
/** A view's arithmetic without its drawing. */
export type SchedulerSpan = Pick<SchedulerView, 'range' | 'step'>;

/** The first day of the week that `day` is in. */
export const weekStart = (day: number, { first }: SchedulerRules): number => day - ((weekdayOf(day) - first + 7) % 7);

const byMonth = (day: number, by: number): number => dayIn(monthOf(day) + by, dateOf(day));

/** Whole weeks: four to six of them. */
export const MONTH: SchedulerSpan = {
  range: (day, rules) => {
    const month = monthOf(day);
    return [weekStart(monthStart(month), rules), weekStart(monthStart(month + 1) - 1, rules) + 6];
  },
  step: byMonth,
};

/** The days of the month alone: a list has no week to fill. */
export const AGENDA: SchedulerSpan = {
  range: (day) => [monthStart(monthOf(day)), monthStart(monthOf(day) + 1) - 1],
  step: byMonth,
};
