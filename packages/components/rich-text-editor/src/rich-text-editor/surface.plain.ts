import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-rich-text-editor]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const richTextEditorPlainSurface = {
  description: 'Your own box around a textarea of HTML and your toolbar as a rich text editor: blocks, formatting buttons, keys and plugins, on ProseMirror.',
  attributes: [
    { name: 'data-vera-rich-text-editor', on: 'an element of yours around a <textarea>', description: 'Marks the editor. It only has to be there.' },
    { name: 'data-vera-command', on: 'a button in the box', description: "The command its press runs: any text that names one, with its value in the button's own value. Without it the button is yours alone." },
    { name: 'data-vera-toolbar', on: 'the box', values: ['floating'], description: 'Shows your role="toolbar" beside the selection. Without it, it stays where you put it.' },
    { name: 'data-vera-load', on: 'the box', values: ['eager'], description: 'Loads the live editor at once. Without it, as the textarea is in view, pointed at or focused.' },
    { name: 'data-vera-remember', on: 'the box', description: 'Keeps the blocks used last in localStorage under this name: any text. Without it nothing is stored.' },
    { name: 'data-vera-lossy', on: 'the box', description: 'Opens a text the editor would lose part of. It only has to be there. Without it such a text stays in the textarea.' },
    { name: 'data-vera-prompt', on: 'the box', description: 'Shown on the empty block the caret is in: any text. Without it, "Type / for blocks".' },
    { name: 'data-vera-kept-note', on: 'the box', description: `The textarea's description where its text is kept in it, written here for your look to show: any text. Without it, "Shown as HTML: the editor would lose part of this text.".` },
    { name: 'data-vera-failed-note', on: 'the box', description: `The textarea's description where the live editor could not load, written here for your look to show: any text. Without it, "The editor could not load; this is the plain text field.".` },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'ready', entry: './plain', description: "Loads the live editor. A promise of true once it is in the textarea's place, false where the textarea stays." },
    { name: 'format', entry: './plain', description: 'Runs a command as a press on its button does.' },
    { name: 'setPlugins', entry: './plain', description: 'Its plugins, read once, as the live editor loads. Kept where the box is not served yet.' },
    { name: 'setUpload', entry: './plain', description: 'Where an image file that is pasted or dropped is sent: the address it answers is put in as a figure.' },
  ],
  events: [
    { name: 'beforeformat', detail: '{ name: string; value: string | undefined }', description: 'Bubbling, cancelable, before a command changes the text.' },
  ],
  parts: [
    { name: 'editor', description: 'The live editor, in the place of the textarea.' },
    { name: 'toolbar', description: 'Your role="toolbar", named so.' },
    { name: 'turn-label', description: "Yours, in a Turn into control: the editor writes the checked item's words in it, and gives your own back." },
    { name: 'selection-anchor', description: "With data-vera-toolbar=\"floating\", the one node of ours on the selection's box that the toolbar is anchored to, made when it first floats." },
    { name: 'link-card', description: 'Your card for the link the caret is in, marked hidden: floated under the link while the caret is in it, with your own buttons.' },
    { name: 'link-address', description: "The anchor in the link card: the editor gives it the link's address and its words, and gives yours back." },
    { name: 'placeholder', description: "The empty block that shows the textarea's placeholder or the prompt, in data-placeholder." },
    { name: 'handle', description: "A button in the gutter beside the block under the pointer, or the caret's: a press selects the block, a drag moves it." },
    { name: 'inserter', description: 'The + beside the handle: a new paragraph after the block, with the / list open on it.' },
    { name: 'drop-line', description: 'Where a block dragged by its handle would go, as wide as the place it goes into; hidden while nothing is dragged.' },
    { name: 'inserter-menu', description: 'The / list of blocks, a listbox after the editor, hidden while closed.' },
    { name: 'inserter-group', description: 'A heading in the / list.' },
    { name: 'inserter-option', description: 'One block in the / list; aria-selected on the chosen one.' },
    { name: 'inserter-label', description: "An option's name." },
    { name: 'inserter-description', description: "An option's line under its name, where it has one." },
  ],
  states: [
    { on: 'the box', attribute: 'data-vera-state', values: ['loading', 'live', 'kept', 'failed'] },
    { on: 'a block in the editor', attribute: 'data-vera-block', values: ['selected', 'hovered', 'lifted'] },
    { on: 'the placeholder', attribute: 'data-placeholder', values: ['(its words)'] },
    { on: 'the / list', attribute: 'data-query', values: ['', '(none)'] },
    { on: 'a button with aria-pressed', attribute: 'aria-pressed', values: ['true', 'false'] },
    { on: 'an item with aria-checked', attribute: 'aria-checked', values: ['true', 'false'] },
  ],
  tokens: [],
} as const satisfies AttributeSurface;
