/** **@vera-components/chip-group's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here. The subject (the tag) is printed by `diagnostic` before each message. Each
 * is said once per element, at setup.
 */
export const PROSE: Record<string, Prose> = {
  'chip-group-no-label': () => [
    'has no aria-label or aria-labelledby, so a screen reader announces an unnamed toolbar, and two rows of chips cannot be told apart.',
    'Give the <vera-chip-group> an aria-label, such as aria-label="Tags".',
  ],
};
