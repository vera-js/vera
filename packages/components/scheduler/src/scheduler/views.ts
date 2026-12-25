/**
 * **What a view is, and the arithmetic of ours, with no DOM in it.** A day is its count of days from 1970-01-01 (`date-math.ts`). The views here are written
 * against the same type as a page's own.
 */
import { dateOf, dayIn, monthOf, monthStart, weekdayOf } from '@verajs/components-utils';
import type { SchedulerPlace } from '../types.js';

/** The first day of the week, Sunday 0, the language around the element, and the hours shown first, `HH:MM` each: a day has the others too. `monthOnly`: a month has no days of its neighbors. */
export type SchedulerRules = { first: number; language: string | undefined; hours: readonly [from: string, to: string]; monthOnly?: boolean };

/** One day on show: the page's own `<li data-day>`, or one of ours where the page wrote none, and its list. */
export type SchedulerDay = { day: string; item: HTMLElement; list: HTMLElement };

/**
 * What a view is given. It writes classes and properties of its own and moves no node; one it puts into the list is an `<li>` with a name in `data-vera-own`, and is taken out at release. `days` is each day of `range`, in order; `before` is the page's earlier
 * days that hold an event which reaches into it, and they are not on show. `again`: this view was on show just now, and the user's place in it is to stay; the
 * element puts the list's own scroll back.
 */
export type SchedulerFrame = { host: HTMLElement; range: readonly [first: number, last: number]; days: readonly SchedulerDay[]; before: readonly SchedulerDay[]; rules: SchedulerRules; again: boolean };

/** What a view answers. Choosing, the keys between days, the drags and what is said are the element's. */
export type SchedulerServed = {
  /** The place under a point of the viewport. */
  placeAt(x: number, y: number): SchedulerPlace | null;
  /** Where it is drawn: the mark of a drop, and what is scrolled into sight. */
  rectOf(place: SchedulerPlace): DOMRect | null;
  /** The place an arrow leads to; null lets the element decide, by days. */
  next(place: SchedulerPlace, key: string): SchedulerPlace | null;
  /** Events changed, and the days did not: all of them are given, and the earlier ones that reach in. For another range, or a day that came or went, the view is released and served again. */
  refresh(days: readonly SchedulerDay[], before: readonly SchedulerDay[]): void;
  release(): void;
};

/** A way to show days: which are on show, how to go on from them, and what draws them. */
export type SchedulerView = {
  /** A list, with no places beside each other: the arrows lead a cut event nowhere, and stay the page's. */
  flat?: boolean;
  /** One tab stop, a day, walked by the arrows, with Enter into its events. Without it the events are in the Tab order as the page wrote them. */
  single?: boolean;
  /** The first and the last day on show, for a date in it. */
  range(day: number, rules: SchedulerRules): readonly [first: number, last: number];
  /** The date `by` steps on: the next month, the next week. A date the next month has not is its last, and stays that: 31 January, 28 February, 28 March. */
  step(day: number, by: number, rules: SchedulerRules): number;
  /** What the heading says. Without it the range's two ends, in the language. */
  label?(day: number, rules: SchedulerRules): string;
  serve(frame: SchedulerFrame): SchedulerServed;
};
/** A view's arithmetic without its drawing. */
export type SchedulerSpan = Pick<SchedulerView, 'flat' | 'single' | 'range' | 'step' | 'label'>;

/** The first day of the week that `day` is in. */
export const weekStart = (day: number, { first }: SchedulerRules): number => day - ((weekdayOf(day) - first + 7) % 7);

const byMonth = (day: number, by: number): number => dayIn(monthOf(day) + by, dateOf(day));

const monthLabel = (day: number, { language }: SchedulerRules): string => new Intl.DateTimeFormat(language, { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(day * 864e5);

/** The days of the month alone. */
const alone = (day: number): readonly [number, number] => [monthStart(monthOf(day)), monthStart(monthOf(day) + 1) - 1];

/** Whole weeks, four to six of them, or with `monthOnly` the month's own days. */
export const MONTH: SchedulerSpan = {
  single: true,
  range: (day, rules) => {
    const [first, last] = alone(day);
    return rules.monthOnly ? [first, last] : [weekStart(first, rules), weekStart(last, rules) + 6];
  },
  step: byMonth,
  label: monthLabel,
};

/** A list has no week to fill. */
export const AGENDA: SchedulerSpan = {
  flat: true,
  range: alone,
  step: byMonth,
  label: monthLabel,
};
