/** **@vera-components/code-editor's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'code-editor-no-plugin': (why) => [
    `could not load the extensions of the plugins it was given, so those before stay (${why}).`,
    'See that the extensions of every plugin load, then call setPlugins again.',
  ],
  'code-editor-no-textarea': () => ['holds no <textarea>, so it does nothing.', 'Write one in it, with its label: it is the editor, and the form\'s.'],
  'code-editor-no-live': (why) => [
    `could not load its live editor, so the textarea stays (${why}).`,
    'Install the CodeMirror packages the README lists, and see that the extensions of every plugin load; with no bundler, map @vera-components/code-editor/live and them.',
  ],
};
