/** **@vera-components/code-editor's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'code-editor-tag-goes': () => [
    'does nothing that a mark on your own <div> around the textarea does not, and goes away in the next minor version.',
    `Import { setPlugins, ready } from '@vera-components/code-editor/plain', and write <div data-vera-code-editor> in its place. Its options are data-vera-tab-indents, data-vera-no-line-numbers, data-vera-folding, data-vera-wrap and data-vera-load, and its methods are functions with the box first.`,
  ],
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
