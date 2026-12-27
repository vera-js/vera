import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-markdown-editor>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const markdownEditorSurface = {
  tag: 'vera-markdown-editor',
  description: 'A Markdown editor over your own textarea: formatting buttons, keys, lists that continue and links by paste, with undo kept and the textarea still the form\'s.',
  attributes: [
    { name: 'tab-indents', description: 'Tab and Shift+Tab indent in a list or a code block, and go from cell to cell in a table. Escape lets the next Tab leave. Without it Tab always leaves.' },
    { name: 'symbols', description: 'When the Markdown signs are in sight: with no value always, with `never` not at the caret either. Without the attribute they are where the caret is.' },
    { name: 'data-vera-look', description: '"none" drops the look of the text and of the menu of ./suggest. Read by the sheet.' },
    { name: 'load', description: '"eager" loads the live editor at once. Otherwise when the textarea is in view, pointed at or focused.' },
    { name: 'accepts-files', description: 'A file dropped on the textarea fires beforefiles, and never opens in place of the page.' },
    { name: 'upload-label', description: 'With the ./uploads entry: shown and said while a file is on its way. Default "Uploading {name}".' },
    { name: 'upload-done-label', description: 'Said by it when a file is in the text. Default "Uploaded {name}".' },
    { name: 'upload-failed-label', description: 'Shown and said by it when a file could not be sent. Default "Could not upload {name}".' },
    { name: 'upload-cancel-label', description: 'Its button that gives a file up. Default "Cancel".' },
    { name: 'upload-retry-label', description: 'Its button that sends a file again. Default "Try again".' },
    { name: 'suggest-label', description: 'With the ./suggest entry: the name of its menu for a screen reader, where a trigger has no label of its own. Default "Results".' },
    { name: 'suggest-count-label', description: 'Said by that menu when typing rests. Default "Results: {total}"; suggest-count-label-one and the rest where a language counts in forms.' },
    { name: 'suggest-more-label', description: 'Shown and said by it where there are more than the hundred it draws. Default "{shown} of {total}".' },
    { name: 'suggest-empty-label', description: 'Shown and said by it when nothing is found. Default "No results".' },
    { name: 'suggest-loading-label', description: 'Shown and said by it while the items are waited for. Default "Loading".' },
  ],
  properties: [{ name: 'plugins', type: 'MarkdownPlugin[]', description: 'Objects with commands, keys and paste of your own, read when they are used, and CodeMirror extensions, read once, as the live editor loads.' }, { name: 'selection', type: '{ from: number, to: number } | null', description: 'Read only. What is selected, as places in the textarea\'s value; the same place twice for a cursor. null before the live editor is there.' }],
  events: [
    { name: 'beforeformat', detail: '{ name: string; value: string | undefined; change: MarkdownChange }', description: 'Bubbling, cancelable, before a command changes the text.' },
    { name: 'beforefiles', detail: '{ files: File[]; at: number; text: string }', description: 'Bubbling, cancelable: files were pasted, or dropped with accepts-files. Cancel it to take them, then call insert(). `text` is what was pasted beside them.' },
    { name: 'uploadschange', detail: '{ waiting: number; failed: number }', description: 'With the ./uploads entry: bubbling, how many files are on their way, and how many could not be sent and still say so.' },
  ],
  methods: [
    { name: 'ready', description: 'ready() loads the live editor. A promise of true once it is in the textarea\'s place, false where the textarea stays.' },
    { name: 'format', description: 'format(name, value?) runs a command as a press on its button does. False where it had nothing to do or the live editor is not there yet, which it then loads.' },
    { name: 'receive', description: 'receive(text, { from, undo }?) puts in a whole text from outside, beside what was typed since `from`, the text it was made from. A promise of { taken: true }, or of { taken: false, now, clashes } where both changed one line, and then nothing is written.' },
    { name: 'select', description: 'select(from, to = from) selects, or puts the cursor at a place, and scrolls there. Focus stays where it is. False before the live editor is there.' },
    { name: 'reveal', description: 'reveal(at) scrolls a place to the middle. The selection and the focus stay. False before the live editor is there.' },
    { name: 'commands', description: 'commands() lists every command, a plugin\'s too, as { name, keys, on, value }: its keys or null, whether it is on at the caret, and the level of a heading.' },
    { name: 'insert', description: 'insert(text, at?) puts text in at a place, or over the selection. False where the editor takes none or is not there yet.' },
  ],
  slots: [],
  parts: [
    { name: 'editor', description: 'The live editor, in the place of the textarea.' },
    { name: 'table', description: 'A table of the text, drawn while the caret is not in it.' },
    { name: 'task', description: 'The box of a task, a checkbox drawn over its [ ] while the caret is not on it.' },
    { name: 'bullet', description: 'With symbols="never": the bullet of a list, or its number.' },
    { name: 'divider', description: 'With symbols="never": the line that --- draws, an hr.' },
    { name: 'cells', description: 'With symbols="never": a table that is typed in as a table.' },
    { name: 'row', description: 'A row of it.' },
    { name: 'cell', description: 'A cell of it.' },
    { name: 'picture', description: 'A picture of the text, with the ./pictures plugin: an img in it, or, with data-state="failed", its text.' },
    { name: 'upload', description: 'A file on its way, with the ./uploads plugin: its data-state is waiting or failed.' },
    { name: 'mark', description: 'Words marked with the ./marks plugin, such as a comment\'s; its data-kind is the kind the mark was given.' },
    { name: 'suggestion-added', description: 'With the ./suggestions plugin: words that would come.' },
    { name: 'suggestion-removed', description: 'With the ./suggestions plugin: words that would go.' },
    { name: 'link-card', description: 'Yours, with the ./link-card plugin: shown under the link the caret is in.' },
    { name: 'link-address', description: 'Yours, in the link card: an anchor that gets the link\'s address.' },
    { name: 'link-input', description: 'Yours, in the link card: a field with the address. Enter changes the link.' },
  ],
  states: [
    { on: 'mark', attribute: 'data-kind', values: ['spelling', '(or the kind the mark was given)'] },
    { on: 'upload', attribute: 'data-state', values: ['waiting', 'failed'] },
    { on: 'picture', attribute: 'data-state', values: ['failed'] },
    { on: 'a line of the editor', attribute: 'data-vera-drawn', values: ['item', 'quote'] },
    { on: 'the empty line between two paragraphs', attribute: 'data-vera-gap', values: [''] },
  ],
  markup: [
    { on: 'a button', name: 'data-format', description: 'The command its press runs, by name.' },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies ComponentSurface;
