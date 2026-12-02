/** **@vera-components/popover's diagnostics: DEVELOPMENT ONLY prose.** Each is said once per popover. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'popover-no-name': () => [
    'opened with no name, so a screen reader may enter it without saying what it is.',
    'Write aria-label on it, or aria-labelledby with the id of its heading.',
  ],
};
