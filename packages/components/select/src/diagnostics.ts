/** **`@vera-components/select`'s diagnostics — DEVELOPMENT ONLY prose.** Published as `packages/components/select/diagnostics.json`. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'select-bad-debounce': (asked, fallback) => [
    `has debounce="${asked}", which is not a whole number of milliseconds, so it waits ${fallback}.`,
    'Write the milliseconds to wait after the last key: debounce="300".',
  ],
  'select-duplicate': (value) => [
    `options contain duplicate value ${value} — selection is by value, so these rows will mirror each other.`,
    'Give every option a value of its own.',
  ],
};
