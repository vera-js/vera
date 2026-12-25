/** **@vera-components/format-number's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'format-number-tag-goes': (markup) => [
    'does nothing that your own <data> cannot do with a mark on it, and goes away in the next minor version.',
    `Import '@vera-components/format-number/plain' and write ${markup}, with its value and its text as they are.`,
  ],
  'format-number-wrong-element': (tag) => [
    `is on a <${tag}>, which has no value to read.`,
    'Write the mark on a <data value>.',
  ],
  'format-number-no-data': () => [
    'has no <data value>, so there is no number to read and nothing is written.',
    'Write the number as the text to show with no script: <data value="1234.5">1234.5</data>.',
  ],
  'format-number-bad-value': (value) => [
    `has a value that is no number (${String(value)}), so its text is left as written.`,
    'Write it plainly, with a dot and no separators: value="1234.5".',
  ],
  'format-number-bad-option': (name, value) => [
    `has an attribute Intl.NumberFormat refuses, so it is left out: ${String(name).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}="${String(value)}".`,
    'Use an ISO 4217 currency (currency="EUR"), a unit Intl knows (unit="kilometer-per-hour"), and digits whose minimum is not above their maximum.',
  ],
  'format-number-markup': () => [
    'has a <data> that holds elements, which are yours, so its text is left as written.',
    'Keep only text inside the <data>; put an icon beside it.',
  ],
};
