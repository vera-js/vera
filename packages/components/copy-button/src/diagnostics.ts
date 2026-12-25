/** **@vera-components/copy-button's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'copy-button-nothing': () => [
    'was pressed with nothing to copy: no data-vera-copy text, and data-vera-copy-from names no element or an empty one.',
    'Give it data-vera-copy="the text", or data-vera-copy-from="the id" of an element with text or a value.',
  ],
  'copy-button-submits': () => [
    'is a submit button in a form, so pressing it to copy also submits the form.',
    'Give it type="button".',
  ],
};
