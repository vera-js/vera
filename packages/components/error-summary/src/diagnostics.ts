/** **@vera-components/error-summary's diagnostics: DEVELOPMENT ONLY prose.** Each is said once per element it is about. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'error-summary-unnamed': () => [
    'takes focus and has no accessible name, so a screen reader may say nothing useful when it gets there.',
    'Point aria-labelledby at its heading.',
  ],
  'error-summary-unreachable': () => [
    'is invalid and not displayed, so the form is refused over a field nobody can fix.',
    'Disable a field while it is hidden: a disabled field is not validated and not sent.',
  ],
};
