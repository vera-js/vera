/** **@vera-components/markdown-editor's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'markdown-editor-no-textarea': () => ['holds no <textarea>, so it does nothing.', 'Write one in it, with its label: it is the editor, and the form\'s.'],
  'markdown-editor-no-live': (why) => [
    `could not load its live editor, so the textarea stays (${why}).`,
    'Install the CodeMirror packages the README lists, and see that the extensions of every plugin load; with no bundler, map @vera-components/markdown-editor/live and them.',
  ],
  'markdown-editor-unknown-command': (name) => [
    `has a button with data-format="${name}", which is no command, so it does nothing.`,
    'Write one of the README\'s, or add the command with a plugin before the element connects.',
  ],
};
