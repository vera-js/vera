/** **@vera-components/gradient-editor's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'gradient-editor-no-field': () => ['has no text field, so there is nothing to edit.', 'Write one in it: <label>Background <input name="bg" value="linear-gradient(90deg, #f00, #00f)"></label>.'],
};
