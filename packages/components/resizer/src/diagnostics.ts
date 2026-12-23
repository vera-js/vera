/** **@vera-components/resizer's diagnostics: DEVELOPMENT ONLY prose.** Each is said once per bar. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'resizer-no-target': () => [
    'has nothing to resize: its aria-controls names no element, or it has none and nothing stands before it.',
    'Put it after the element it resizes, or name that one by its id in aria-controls.',
  ],
  'resizer-not-separator': () => [
    'lacks role="separator", tabindex or aria-orientation, so a keyboard or a screen reader cannot use it.',
    'Write role="separator" tabindex="0" and aria-orientation: "vertical" for a line between left and right, "horizontal" for one between top and bottom.',
  ],
  'resizer-steps': (written) => [
    `has data-vera-steps=${written}, which is not two whole numbers over 0, so an arrow moves it 10 pixels and with Shift 50.`,
    'Write the pixels of an arrow and of an arrow with Shift: data-vera-steps="16 64".',
  ],
};
