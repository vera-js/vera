/** **@vera-components/rich-text-editor's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'rich-text-editor-tag-goes': () => [
    'does nothing that a mark on your own <div> around the textarea and the toolbar does not, and goes away in the next minor version.',
    `Import { setPlugins, setUpload, format, ready } from '@vera-components/rich-text-editor/plain', and write <div data-vera-rich-text-editor> in its place, with data-vera-command="bold" on a button for data-format. toolbar, load, remember and lossy are attributes with data-vera- before them, and so are prompt, kept-note and failed-note.`,
  ],
  'rich-text-editor-no-textarea': () => ['holds no <textarea>, so it does nothing.', 'Write one in it, with its label: its HTML is the editor\'s text, and the form\'s.'],
  'rich-text-editor-no-live': (why) => [
    `could not load its live editor, so the textarea stays (${why}).`,
    'Install the ProseMirror packages the README lists; with no bundler, map @vera-components/rich-text-editor/live and them.',
  ],
  'rich-text-editor-kept': (what) => [
    `keeps its textarea: its text has ${what}, which may not be in the editor.`,
    'Take it out of the text, name the element in a plugin\'s harmless, or set lossy (data-vera-lossy on your own box) to open the text without it.',
  ],
  'rich-text-editor-held': (what) => [
    `holds a part of its text as HTML: it has no place for ${what}.`,
    'It is written back as it was and cannot be edited there. A plugin that reads the element makes it a block of the editor\'s.',
  ],
  'rich-text-editor-unanswered': (name) => [
    `kept ${name} in its text, and no engine on this page answered for it.`,
    'Wire its directive on the pages that show the text, or take it out of the text. The full engine and a kernel inside another bundle do not answer: with one of these, leave it.',
  ],
  'rich-text-editor-unknown-command': (name, attribute) => [
    `has a button with ${attribute}="${name}", which is no command, so it does nothing.`,
    'Write one of the README\'s, or add the command with a plugin before the editor loads.',
  ],
  'rich-text-editor-bad-value': (what) => [
    `refuses a value: ${what}.`,
    'A document, a paste or a collaborator\'s step that holds another value is refused, as ProseMirror refuses one a validate throws for.',
  ],
  'rich-text-editor-not-allowed': (what) => [
    `refuses a plugin's elements: ${what}.`,
    'What runs, loads or reaches outside the element can never be named: draw it with a node view through proseMirror, which is your page\'s own code.',
  ],
  'rich-text-editor-no-window': () => [
    'was handed a document no window shows, so it cannot read a paste or a value.',
    'Give the editor a field in a page\'s document: one made by createHTMLDocument, or a server\'s, has no window to parse with.',
  ],
  'rich-text-editor-own-popover': (attribute) => [
    `has ${attribute}="floating" on a toolbar that is a popover of the page's own, so it stays where the page shows it.`,
    `Take popover off the toolbar to let it float beside the selection, or take ${attribute}="floating" off to keep it yours.`,
  ],
  'rich-text-editor-name-taken': (kind, name, had, owner) => [`the ${kind} "${name}" is ${had}'s and ${owner}'s.`, 'A name is one plugin\'s: rename one of them.'],
  'rich-text-editor-refused-drawing': (owner, name, why) => [
    `drew ${name} (${owner}) as a plain box: ${why}.`,
    'A drawing is an array of allowed elements and attributes; a plugin names an element of its own in elements.',
  ],
};
