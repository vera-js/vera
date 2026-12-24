/** **@vera-components/progress's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'progress-no-control': () => [
    'holds no <progress>, so it has nothing to serve: there is no default render, because a bar the script made would be no bar before the script runs.',
    'Write the bar inside it: <vera-progress><progress aria-label="Upload" value="0" max="100"></progress></vera-progress>.',
  ],
  'progress-tag-goes': (markup, more) => [
    'does nothing that your own <progress> cannot do with a mark on it, and goes away in the next minor version.',
    `Link '@vera-components/progress/progress.css', import '@vera-components/progress/plain' for a ring, a buffer, a value text or a done label, and write ${markup}</progress>${more}.`,
  ],
  'progress-wrong-element': (tag) => [
    `is on a <${tag}>, which has no value a screen reader could say.`,
    'Write the mark on a <progress>.',
  ],
  'progress-no-value': (id) => [
    `has data-vera-value-in="${id}", and nothing in its root has that id, so its value is written nowhere.`,
    'Give the element that shows the value that id.',
  ],
  'progress-no-name': () => [
    'has no accessible name on its <progress> (its labels, aria-label, aria-labelledby and title give no text), so a screen reader says a percentage of nothing.',
    'Give it a <label for>, wrap it in a <label>, or write aria-label="Upload" on it.',
  ],
  'progress-live-value': () => [
    'has its value text inside a live region (aria-live, role="status", role="alert", role="log" or <output>), so a screen reader speaks every change.',
    'Move the text out of it. For the end alone, write done-label="Upload complete" on the tag, or data-vera-done on your own <progress>.',
  ],
  'progress-value-markup': () => [
    'has a value text that holds elements, which are yours, so its text is left as written.',
    'Keep only text inside it; put an icon beside it.',
  ],
  'progress-bad-unit': (unit) => [
    `has a unit Intl.NumberFormat does not know (${String(unit)}), so its value text is a plain number.`,
    'Use a unit name such as "megabyte", "second" or "kilometer-per-hour", or remove it for a percentage.',
  ],
};
