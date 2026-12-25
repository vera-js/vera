/** **@vera-components/relative-time's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'relative-time-tag-goes': (markup) => [
    'does nothing that your own <time> cannot do with a mark on it, and goes away in the next minor version.',
    `Import '@vera-components/relative-time/plain' and write ${markup}, with its datetime and its text as they are.`,
  ],
  'relative-time-wrong-element': (tag) => [
    `is on a <${tag}>, which has no datetime to read.`,
    'Write the mark on a <time datetime>.',
  ],
  'relative-time-no-time': () => [
    'has no <time datetime>, so there is no moment to read and nothing is written.',
    'Write the date as the text to show with no script: <time datetime="2026-12-02T10:00:00Z">December 2, 2026</time>.',
  ],
  'relative-time-bad-datetime': (value) => [
    `has a datetime that is no date or date-time (${String(value)}), so its text is left as written.`,
    'Write 2026-12-02 or 2026-12-02T10:00:00Z; date.toISOString() gives the second.',
  ],
  'relative-time-no-offset': (value) => [
    `has a datetime with a time and no offset (${String(value)}), so how long ago it was depends on a zone nobody wrote, and its text is left as written.`,
    'End it with Z or an offset such as +02:00.',
  ],
  'relative-time-bad-threshold': (value) => [
    `has a threshold that is no number of days (${String(value)}), so it is 30.`,
    'Write threshold="7", "0" for always the date, or "Infinity" for never.',
  ],
  'relative-time-markup': () => [
    'has a <time> that holds elements, which are yours, so its text is left as written.',
    'Keep only text inside the <time>; put an icon beside it.',
  ],
  'relative-time-live': () => [
    'is inside a live region (aria-live, role="status", role="alert", role="log" or <output>), so a screen reader may speak each change of its words.',
    'Move it out of the region.',
  ],
};
