/** **@vera-components/tooltip's diagnostics: DEVELOPMENT ONLY prose.** Each is said once per tooltip. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'tooltip-no-popover': () => [
    'has no popover attribute, so it shows as ordinary text until the first hover.',
    'Write popover="manual" on it, and the browser hides it before any script runs.',
  ],
  'tooltip-not-text': () => [
    'holds something focusable, which no keyboard can reach: the tooltip closes when focus leaves its trigger.',
    'Keep a tooltip to text. For anything to click, use a button that opens a popover.',
  ],
};
