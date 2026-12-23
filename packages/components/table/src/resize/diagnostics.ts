/** **@vera-components/table/resize's diagnostics: DEVELOPMENT ONLY prose**, in a table of its own, so the main entry carries none of it. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'table-resize-no-column': () => [
    'cannot resize its column: the header spans several, or is not in the first header row of a table with no <col> for each column.',
    'Write a <colgroup> with one <col> a column, and the handle in the header of one.',
  ],
  'table-resize-not-separator': () => [
    'lacks role="separator", tabindex or aria-orientation="vertical", so a keyboard or a screen reader cannot use it.',
    'Write role="separator" tabindex="0" aria-orientation="vertical" and an aria-label on it.',
  ],
};
