/** **@vera-components/copy-button's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'copy-button-nothing': () => [
    'was pressed with nothing to copy: no data-copy text, and data-copy-from names no element or an empty one.',
    'Give it data-copy="the text", or data-copy-from="the id" of an element with text or a value.',
  ],
  'copy-button-submits': () => [
    'is a submit button in a form, so pressing it to copy also submits the form.',
    'Give it type="button".',
  ],
};
