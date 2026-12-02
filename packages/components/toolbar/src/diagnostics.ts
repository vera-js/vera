/** **@vera-components/toolbar's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here. The subject (the tag) is printed by `diagnostic` before each message. Each
 * is said once per element, at setup.
 */
export const PROSE: Record<string, Prose> = {
  'toolbar-no-label': () => [
    'has no aria-label or aria-labelledby, so a screen reader announces an unnamed toolbar, and two toolbars on a page cannot be told apart.',
    'Give the <vera-toolbar> an aria-label, such as aria-label="Formatting".',
  ],
  'toolbar-few': () => [
    'holds fewer than three controls. A toolbar is for groups of three or more: with fewer, the arrow keys hide controls a user expects to reach with Tab.',
    'Leave two controls as plain buttons, or add the toolbar\'s other controls.',
  ],
};
