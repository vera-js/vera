/** **@vera-components/gradient-editor's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'gradient-editor-tag-goes': () => [
    'does nothing that a mark on your own <div> around the field does not, and goes away in the next minor version.',
    `Import '@vera-components/gradient-editor/plain', link gradient-editor.css, and write <div data-vera-gradient-editor> in its place. Its words are data-vera-color-text and the rest.`,
  ],
  'gradient-editor-no-field': () => ['has no text field, so there is nothing to edit.', 'Write one in it: <label>Background <input name="bg" value="linear-gradient(90deg, #f00, #00f)"></label>.'],
};
