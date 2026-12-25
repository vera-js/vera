/** **@vera-components/time-picker's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'time-picker-tag-goes': () => [
    'does nothing that a mark on your own <div> around the input does not, and goes away in the next minor version.',
    `Import '@vera-components/time-picker/plain', link time-picker.css, and write <div data-vera-time-picker> in its place. Its options are data-vera-interval, data-vera-hour-cycle, data-vera-now-label, data-vera-clear-label and data-vera-trigger-label.`,
  ],
  'time-picker-no-input': () => [
    'has no <input type="time"> inside, so it does nothing.',
    'Write the input to be served: <div data-vera-time-picker><label>Start <input type="time" name="start"></label></div>. It is the form control, and works alone with no script.',
  ],
  'time-picker-no-name': () => [
    'serves an input with no accessible name, so a screen reader says only that it is a time.',
    'Put the input in a <label>, or give it a <label for>, an aria-label or an aria-labelledby.',
  ],
  'time-picker-no-times': () => [
    'has no time to offer, so it does not open.',
    "Give the input a min, a max and a step that some time keeps: step is in seconds, counted from min, and the list has whole minutes only. With a list attribute, the <datalist> needs an <option value=\"09:15\"> within them.",
  ],
};
