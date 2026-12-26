import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-markdown-editor]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const markdownEditorPlainSurface = {
  description: 'Your own box around a textarea and your buttons as a Markdown editor: formatting, keys, lists that continue and links by paste.',
  attributes: [
    { name: 'data-vera-markdown-editor', on: 'an element of yours around a <textarea>', description: 'Marks the editor. It only has to be there.' },
    { name: 'data-vera-command', on: 'a button in the box', description: "The command its press runs: any text that names one, with its value in the button's own value. Without it the button is yours alone." },
    { name: 'data-vera-tab-indents', on: 'the box', description: 'Tab and Shift+Tab indent in a list or a code block, and go from cell to cell in a table. Escape lets the next Tab leave. It only has to be there. Without it Tab always leaves.' },
    { name: 'data-vera-symbols', on: 'the box', values: ['never'], description: 'The Markdown signs are always in sight, or with never not at the caret either. Without it they are where the caret is.' },
    { name: 'data-vera-look', on: 'the box', values: ['none'], description: 'Drops the look of the text and of the menu of ./suggest. Without it, the look.' },
    { name: 'data-vera-load', on: 'the box', values: ['eager'], description: 'Loads the live editor at once. Without it, as the textarea is in view, pointed at or focused.' },
    { name: 'data-vera-accepts-files', on: 'the box', description: "A file dropped on the textarea fires beforefiles, and never opens in place of the page. It only has to be there. Without it the drop is the browser's." },
    { name: 'data-vera-upload-label', on: 'the box', description: 'With the ./uploads entry: shown and said while a file is on its way: any text. Without it, "Uploading {name}".' },
    { name: 'data-vera-upload-done-label', on: 'the box', description: 'Said by it when a file is in the text: any text. Without it, "Uploaded {name}".' },
    { name: 'data-vera-upload-failed-label', on: 'the box', description: 'Shown and said by it when a file could not be sent: any text. Without it, "Could not upload {name}".' },
    { name: 'data-vera-upload-cancel-label', on: 'the box', description: 'Its button that gives a file up: any text. Without it, "Cancel".' },
    { name: 'data-vera-upload-retry-label', on: 'the box', description: 'Its button that sends a file again: any text. Without it, "Try again".' },
    { name: 'data-vera-suggest-label', on: 'the box', description: 'With the ./suggest entry: the name of its menu: any text. Without it, "Results".' },
    { name: 'data-vera-suggest-count-label', on: 'the box', description: 'Said by that menu when typing rests: any text. Without it, "Results: {total}".' },
    { name: 'data-vera-suggest-more-label', on: 'the box', description: 'Shown and said by it where there are more than the hundred it draws: any text. Without it, "{shown} of {total}".' },
    { name: 'data-vera-suggest-empty-label', on: 'the box', description: 'Shown and said by it when nothing is found: any text. Without it, "No results".' },
    { name: 'data-vera-suggest-loading-label', on: 'the box', description: 'Shown and said by it while the items are waited for: any text. Without it, "Loading".' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'ready', entry: './plain', description: "Loads the live editor. A promise of true once it is in the textarea's place, false where the textarea stays." },
    { name: 'setPlugins', entry: './plain', description: 'Its plugins: commands, keys and pastes are read as they are used, and extensions once, as the live editor loads. Kept where the box is not served yet.' },
    { name: 'format', entry: './plain', description: 'Runs a command as a press on its button does.' },
    { name: 'commands', entry: './plain', description: 'Every command there is, with its keys and whether it is on at the caret.' },
    { name: 'insert', entry: './plain', description: 'Puts text in at a place, or over the selection.' },
    { name: 'selectionOf', entry: './plain', description: "What is selected, as places in the textarea's value; null before the live editor is there." },
    { name: 'select', entry: './plain', description: 'Selects, or puts the cursor at a place, and scrolls there. False before the live editor is there.' },
    { name: 'reveal', entry: './plain', description: 'Scrolls a place to the middle. False before the live editor is there.' },
    { name: 'receive', entry: './plain', description: 'Puts in a whole text from outside, beside what was typed since the one it was made from.' },
  ],
  events: [
    { name: 'beforeformat', detail: '{ name: string; value: string | undefined; change: MarkdownChange }', description: 'Bubbling, cancelable, before a command changes the text.' },
    { name: 'beforefiles', detail: '{ files: File[]; at: number; text: string }', description: 'Bubbling, cancelable: files were pasted, or dropped with data-vera-accepts-files. Cancel it to take them, then call insert.' },
  ],
  parts: [
    { name: 'editor', description: 'The live editor, in the place of the textarea.' },
    { name: 'table', description: 'A table of the text, drawn while the caret is not in it.' },
    { name: 'task', description: 'The box of a task, a checkbox drawn over its [ ] while the caret is not on it.' },
    { name: 'bullet', description: 'With data-vera-symbols="never": the bullet of a list, or its number.' },
    { name: 'divider', description: 'With data-vera-symbols="never": the line that --- draws, an hr.' },
  ],
  states: [
    { on: 'a button with aria-pressed', attribute: 'aria-pressed', values: ['true', 'false'] },
  ],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies AttributeSurface;
