/** **@vera-components/local-time's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'local-time-tag-goes': (markup) => [
    'does nothing that your own <time> cannot do with a mark on it, and goes away in the next minor version.',
    `Import '@vera-components/local-time/plain' and write ${markup}, with its datetime and its text as they are.`,
  ],
  'local-time-wrong-element': (tag) => [
    `is on a <${tag}>, which has no datetime to read.`,
    'Write the mark on a <time datetime>.',
  ],
  'local-time-no-time': () => [
    'has no <time datetime>, so there is no moment to read and nothing is written.',
    'Write the date as the text to show with no script: <time datetime="2026-12-02T10:00:00Z">December 2, 2026, 10:00 UTC</time>.',
  ],
  'local-time-bad-datetime': (value) => [
    `has a datetime that is no date or date-time (${String(value)}), so its text is left as written.`,
    'Write 2026-12-02 or 2026-12-02T10:00:00Z; date.toISOString() gives the second.',
  ],
  'local-time-no-offset': (value) => [
    `has a datetime with a time and no offset (${String(value)}), which names no zone to convert from, so every reader sees that same time, with no zone's name and whatever time-zone says.`,
    'End it with Z or an offset such as +02:00.',
  ],
  'local-time-bad-option': (name, value) => [
    `has an attribute Intl.DateTimeFormat refuses, so it is left out: ${String(name).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}="${String(value)}".`,
    'Check its spelling. date-style and time-style cannot join weekday, year, month, day, hour, minute, second or time-zone-name.',
  ],
  'local-time-markup': () => [
    'has a <time> that holds elements, which are yours, so its text is left as written.',
    'Keep only text inside the <time>; put an icon beside it.',
  ],
};
