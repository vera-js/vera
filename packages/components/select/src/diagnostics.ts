/** **`@vera-components/select`'s diagnostics — DEVELOPMENT ONLY prose.** Published as `packages/components/select/diagnostics.json`. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'select-bad-debounce': (asked, fallback) => [
    `has debounce="${asked}", which is not a whole number of milliseconds, so it waits ${fallback}.`,
    'Write the milliseconds to wait after the last key: debounce="300".',
  ],
  'select-light-late': () => [
    'has light, so it reads the options in its markup once, as it comes into the page: the ones that came later are not read.',
    'Give later ones by .options, or leave light out.',
  ],
  'select-window-failed': (error) => [
    `has more options than it draws at once, and @vera-components/select/window, which draws them, did not load (${error}), so every option is drawn.`,
    'Serve the window file beside the select (on a CDN page, map @vera-components/select/window in the importmap).',
  ],
  'select-duplicate': (value) => [
    `options contain duplicate value ${value} — selection is by value, so these rows will mirror each other.`,
    'Give every option a value of its own.',
  ],
};
