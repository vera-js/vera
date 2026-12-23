import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-rich-text-editor>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated from it
 * (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to the element is added here in the same
 * change, and renaming one is a breaking change.
 */
export const richTextEditorSurface = {
  tag: 'vera-rich-text-editor',
  description: 'A rich text editor over your own textarea, whose HTML stays the form\'s: blocks, formatting buttons, keys and plugins, on ProseMirror.',
  attributes: [
    { name: 'toolbar', description: '"floating" shows the formatting toolbar beside the selection. Otherwise it is fixed at the editor\'s top.' },
    { name: 'load', description: '"eager" loads the live editor at once. Otherwise when the textarea is in view, pointed at or focused.' },
    { name: 'remember', description: 'A name for the editor\'s durable preferences (the blocks used last), kept in localStorage under it. Without it nothing is stored.' },
    { name: 'lossy', description: 'Opens a text the editor would lose part of. Without it such a text stays in the textarea, and the host says why.' },
  ],
  properties: [
    { name: 'plugins', type: 'RichTextPlugin[]', description: 'Nodes, marks, commands, keys and ProseMirror plugins of your own, after ours, read once, as the live editor loads.' },
    { name: 'prompt', type: 'string', description: 'Shown on the empty block the caret is in. "Type / for blocks" without one.' },
    { name: 'keptNote', type: 'string', description: 'What the host says, and the textarea\'s description, where the text is kept in the textarea.' },
    { name: 'failedNote', type: 'string', description: 'What the host says, and the textarea\'s description, where the live editor could not load.' },
    { name: 'upload', type: '(file: File) => Promise<string>', description: 'An image file pasted or dropped on the text is sent here; the address it answers is put in as a figure. Without it, a pasted file is the engine\'s.' },
  ],
  events: [{ name: 'beforeformat', detail: '{ name: string; value: string | undefined }', description: 'Bubbling, cancelable, before a command changes the text.' }],
  methods: [
    { name: 'ready', description: 'ready() loads the live editor. A promise of true once it is in the textarea\'s place, false where the textarea stays.' },
    { name: 'format', description: 'format(name, value?) runs a command as a press on its button does. False where it had nothing to do or the live editor is not there yet, which it then loads.' },
  ],
  slots: [],
  parts: [
    { name: 'editor', description: 'The live editor, in the place of the textarea.' },
    { name: 'toolbar', description: 'The author\'s role="toolbar", named so: at the editor\'s top, or beside the selection with toolbar="floating".' },
    { name: 'turn-label', description: 'Written by the page in a Turn into control\'s trigger: the editor writes the checked item\'s words in it, the kind the block is, and gives the page\'s own back.' },
    { name: 'selection-anchor', description: 'With toolbar="floating", the one node of ours on the selection\'s box that the toolbar is anchored to, made when it first floats.' },
    { name: 'link-card', description: 'The page\'s card for the link the caret is in, marked hidden: floated under the link while the caret is in it, with the page\'s own buttons.' },
    { name: 'link-address', description: 'The anchor in the link card: the editor gives it the link\'s address and its words, and gives the page\'s back.' },
    { name: 'placeholder', description: 'The empty block that shows the textarea\'s placeholder or the prompt, in data-placeholder.' },
    { name: 'handle', description: 'A button in the gutter beside the block under the pointer, or the caret\'s: a press selects the block, a drag moves it.' },
    { name: 'inserter', description: 'The + beside the handle: a new paragraph after the block, with the / list open on it.' },
    { name: 'drop-line', description: 'Where a block dragged by its handle would go, as wide as the place it goes into; hidden while nothing is dragged.' },
    { name: 'inserter-menu', description: 'The / list of blocks, a listbox after the editor, hidden while closed.' },
    { name: 'inserter-group', description: 'A heading in the / list.' },
    { name: 'inserter-option', description: 'One block in the / list; aria-selected on the chosen one.' },
    { name: 'inserter-label', description: 'An option\'s name.' },
    { name: 'inserter-description', description: 'An option\'s line under its name, where it has one.' },
  ],
  states: [
    { on: 'host', attribute: 'data-vera-state', values: ['loading', 'live', 'kept', 'failed'] },
    { on: 'editor', attribute: 'data-vera-block', values: ['selected', 'hovered', 'lifted'] },
  ],
  markup: [
    { on: 'a button', name: 'data-format', description: 'The command its press runs, by name.' },
  ],
  customStates: [],
  tokens: [],
} as const satisfies ComponentSurface;
