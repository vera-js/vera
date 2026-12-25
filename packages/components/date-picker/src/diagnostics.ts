/** **@vera-components/date-picker's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'date-picker-tag-goes': () => [
    'does nothing that a mark on your own <div> around the input does not, and goes away in the next minor version.',
    `Import '@vera-components/date-picker/plain', link date-picker.css, and write <div data-vera-date-picker> in its place. Its words are data-vera-trigger-label and data-vera-clear-label.`,
  ],
  'date-picker-no-input': () => [
    'has no <input type="date"> or <input type="datetime-local"> inside, so it does nothing.',
    'Write the input to be served: <div data-vera-date-picker><label>Departure <input type="date" name="departure"></label></div>. It is the form control, and works alone with no script.',
  ],
  'date-picker-no-name': () => [
    'serves an input with no accessible name, so a screen reader says only that it is a date.',
    'Put the input in a <label>, or give it a <label for>, an aria-label or an aria-labelledby.',
  ],
  'date-picker-bad-preset': (value, count) => [
    `has a preset whose value names no days for it (${value}), so the preset does nothing.`,
    `Its picker has ${count} date input${count === 'one' ? '' : 's'}. Write one day for one input and two with a slash between for a range, the earlier first: 2026-12-24, today, today+7, today-6/today.`,
  ],
  'date-picker-no-calendar': () => [
    'cannot open: <vera-calendar> is not registered.',
    "Import '@vera-components/calendar' too. The main entry of this package and its ./plain do; its ./element entry registers nothing.",
  ],
};
