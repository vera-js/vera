/** **@vera-components/calendar's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'calendar-bad-date': (name, value) => [
    `has a ${name} that is no date (${value}), so it is read as absent.`,
    'Write YYYY-MM-DD, a date that exists, years 0001 to 9999. From a Date, write its own year, month and day: toISOString() gives the day in UTC, which can be the day before or after. A range is two dates with a slash between, the earlier first; several dates have spaces between.',
  ],
  'calendar-bad-month': (value) => [`has a month that is none (${value}), so it is ignored.`, 'Write YYYY-MM, such as 2026-12.'],
  'calendar-bad-first-day': (value) => [
    `has a first-day that is no day (${value}), so the language's own first day is used.`,
    'Write sun, mon, tue, wed, thu, fri or sat.',
  ],
  'calendar-bad-weekday-format': (value) => [`has a weekday-format that is none (${value}), so the short names are shown.`, 'Write narrow, or leave it out.'],
  'calendar-bad-weeks': (value) => [`has a weeks that is none (${value}), so six rows are drawn.`, 'Write fit, or leave it out.'],
  'calendar-bad-selection': (value) => [`has a selection that is none (${value}), so one date is chosen at a time.`, 'Write range or multiple, or leave it out.'],
  'calendar-bad-months': (value) => [`has a months that is none (${value}), so one month is shown.`, 'Write a whole number from 1 to 12.'],
  'calendar-empty-range': (min, max) => [`has a min (${min}) after its max (${max}), so no day can be chosen.`, 'Swap them.'],
  'calendar-english-labels': (language) => [
    `is in a page written in ${language}, and its two month buttons are named in English.`,
    'Give it previous-label and next-label in that language. Every other word comes from the engine.',
  ],
};
