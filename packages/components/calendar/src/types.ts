/** The types that more than one file of the package uses, or that it gives out. */

/** Why the value is about to change. */
export type CalendarReason = 'pointer' | 'keyboard';

/** `beforecalendarselect`'s detail: both are values as the element holds them, a range as `first/last`, several dates with spaces between. */
export type CalendarSelectDetail = { value: string; previous: string | null; reason: CalendarReason };

/** `calendarmonth`'s detail: the month now shown, `YYYY-MM`. */
export type CalendarMonthDetail = { month: string };

/** `calendarday`'s detail: the day pressed, `YYYY-MM-DD`. */
export type CalendarDayDetail = { date: string; reason: CalendarReason };
