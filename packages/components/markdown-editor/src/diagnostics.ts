/** **@vera-components/markdown-editor's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'markdown-editor-tag-goes': () => [
    'does nothing that a mark on your own <div> around the textarea and the buttons does not, and goes away in the next minor version.',
    `Import { setPlugins, format } from '@vera-components/markdown-editor/plain', and write <div data-vera-markdown-editor> in its place, with data-vera-command="bold" on a button for data-format. Its options and words are the attributes with data-vera- before them, and its methods are functions with the box first.`,
  ],
  'markdown-editor-no-textarea': () => ['holds no <textarea>, so it does nothing.', 'Write one in it, with its label: it is the editor, and the form\'s.'],
  'markdown-editor-no-live': (why) => [
    `could not load its live editor, so the textarea stays (${why}).`,
    'Install the CodeMirror packages the README lists, and see that the extensions of every plugin load; with no bundler, map @vera-components/markdown-editor/live and them.',
  ],
  'markdown-editor-no-cells': (why) => [
    `could not load, so a table shows its signs where the caret is in it (${why}).`,
    'With symbols="never" a text with a table asks for it: with no bundler, map @vera-components/markdown-editor/cells beside the other entries.',
  ],
  'markdown-editor-raw-end': () => [
    'was given an `end` that threw, so that stretch is read as Markdown.',
    'Answer null where the text at `from` is no whole stretch. It is said once; the error is beside this line.',
  ],
  'markdown-editor-unknown-command': (name, attribute) => [
    `has a button with ${attribute}="${name}", which is no command, so it does nothing.`,
    'Write one of the README\'s, or add the command with a plugin before the element connects.',
  ],
  'markdown-editor-unknown-item': (name, commands) => [
    `has a menu item with the command "${name}", which is none, so choosing it only takes the sign and what was typed out.`,
    `Name one of ${commands}, or add the command with a plugin.`,
  ],
};
