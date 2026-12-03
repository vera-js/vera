/** **@vera-components/scheduler's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'scheduler-no-list': () => ['has no list, so there are no days.', 'Write an <ol> as its child: <li data-day="2026-12-03"><h3>3 December</h3><ul><li>…</li></ul></li>.'],
  'scheduler-bad-day': (day) => [`has an <li> whose data-day is no date (${day}), so it is not on show.`, 'Write YYYY-MM-DD, a date that exists.'],
  'scheduler-day-twice': (day) => [`has two <li> for ${day}, and only the first is on show.`, 'Put their events in one list.'],
  'scheduler-order': (day, last) => [`has ${day} after ${last}.`, 'Write the days in order: they are read, walked and drawn as they stand.'],
  'scheduler-bad-end': (end, day) => [`has an event on ${day} that ends (${end}) before it begins.`, 'data-end is HH:MM on the same day, YYYY-MM-DD for a last day, or both as YYYY-MM-DDTHH:MM.'],
  'scheduler-no-view': (view, views) => [`has a view that nobody gave (${view}), so the agenda is shown.`, `Write one of these, or give the view in the views property: ${views}.`],
  'scheduler-bad-date': (name, value) => [`has a ${name} that is no date (${value}), so it is read as absent.`, 'Write YYYY-MM-DD, a date that exists.'],
  'scheduler-bad-time': (name, value) => [`has a ${name} that is no time (${value}), so it is read as absent.`, 'Write HH:MM, with two digits each; data-end may be YYYY-MM-DD or YYYY-MM-DDTHH:MM too.'],
  'scheduler-bad-first-day': (value) => [`has a first-day that is no day (${value}), so the language's own first day is used.`, 'Write sun, mon, tue, wed, thu, fri or sat.'],
};
