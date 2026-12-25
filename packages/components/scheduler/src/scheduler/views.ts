/**
 * **What a view is, and the arithmetic of ours, with no DOM in it.** A day is its count of days from 1970-01-01 (`date-math.ts`). The views here are written
 * against the same type as a page's own.
 */
import { dateOf, dayIn, monthOf, monthStart, weekdayOf } from '@verajs/components-utils';
import type { SchedulerRules, SchedulerSpan } from '../types.js';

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
