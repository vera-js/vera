import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-code-editor>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const codeEditorSurface = {
  tag: 'vera-code-editor',
  description: 'A code editor over your own textarea: line numbers, colors, indenting and problems marked in the text, with undo kept and the textarea still the form\'s.',
  attributes: [
    { name: 'tab-indents', description: 'Tab and Shift+Tab indent. Escape lets the next Tab leave. Without it Tab always leaves.' },
    { name: 'no-line-numbers', description: 'Leaves the line numbers out.' },
    { name: 'folding', description: 'Parts of the code can be folded, by a mark beside the line or by key.' },
    { name: 'wrap', description: 'Long lines are broken. Without it the editor scrolls sideways.' },
    { name: 'load', description: '"eager" loads the live editor at once. Otherwise when the textarea is in view, pointed at or focused.' },
  ],
  properties: [{ name: 'plugins', type: 'CodePlugin[]', description: 'Objects whose extensions are CodeMirror\'s own, the language among them, read as the live editor loads. setPlugins changes them later.' }, { name: 'selection', type: '{ from: number, to: number } | null', description: 'Read only. What is selected, as places in the textarea\'s value; the same place twice for a cursor. null before the live editor is there.' }],
  events: [],
  methods: [
    { name: 'ready', description: 'ready() loads the live editor. A promise of true once it is in the textarea\'s place, false where the textarea stays.' },
    { name: 'setProblems', description: 'setProblems(list) marks { from, to, severity, message } in the text, in place of those before. Kept until the live editor is there. A from that is no number is the start, a to that is none is from.' },
    { name: 'setPlugins', description: 'setPlugins(list) puts these plugins in place of those before, in the open editor too. Where their extensions fail, those before stay.' },
    { name: 'select', description: 'select(from, to = from) selects, or puts the cursor at a place, and scrolls there. Focus stays where it is. False before the live editor is there.' },
    { name: 'receive', description: 'receive(text, { from, undo }?) puts in a whole text from outside, beside what was typed since `from`, the text it was made from. A promise of { taken: true }, or of { taken: false, now, clashes } where both changed one line, and then nothing is written.' },
    { name: 'reveal', description: 'reveal(at) scrolls a place to the middle. The selection and the focus stay. False before the live editor is there.' },
  ],
  slots: [],
  parts: [
    { name: 'editor', description: 'The live editor, in the place of the textarea.' },
    { name: 'mark', description: 'Words marked with the ./marks plugin, such as a comment\'s; its data-kind is the kind the mark was given.' },
    { name: 'suggestion-added', description: 'With the ./suggestions plugin: words that would come.' },
    { name: 'suggestion-removed', description: 'With the ./suggestions plugin: words that would go.' },
  ],
  states: [
    { on: 'mark', attribute: 'data-kind', values: ['spelling', '(or the kind the mark was given)'] },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-success', '--vera-surface', '--vera-warning'],
} as const satisfies ComponentSurface;
