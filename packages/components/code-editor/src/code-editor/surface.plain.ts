import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-code-editor]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const codeEditorPlainSurface = {
  description: 'Your own box around a textarea as a code editor: line numbers, colors, indenting and problems marked in the text.',
  attributes: [
    { name: 'data-vera-code-editor', on: 'an element of yours around a <textarea>', description: 'Marks the editor. It only has to be there.' },
    { name: 'data-vera-tab-indents', on: 'the box', description: 'Tab and Shift+Tab indent, and Escape lets the next Tab leave. It only has to be there. Without it Tab always leaves.' },
    { name: 'data-vera-no-line-numbers', on: 'the box', description: 'Leaves the line numbers out. It only has to be there. Without it, they are there.' },
    { name: 'data-vera-folding', on: 'the box', description: 'Parts of the code can be folded, by a mark beside the line or by key. It only has to be there. Without it they cannot.' },
    { name: 'data-vera-wrap', on: 'the box', description: 'Long lines are broken. It only has to be there. Without it the editor scrolls sideways.' },
    { name: 'data-vera-load', on: 'the box', values: ['eager'], description: 'Loads the live editor at once. Without it, as the textarea is in view, pointed at or focused.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'ready', entry: './plain', description: "Loads the live editor. A promise of true once it is in the textarea's place, false where the textarea stays." },
    { name: 'setPlugins', entry: './plain', description: 'Puts these plugins in place of those before, the language among them, in the open editor too. Kept where the editor is not there yet.' },
    { name: 'setProblems', entry: './plain', description: 'Marks problems in the text, in place of those before. Kept where the editor is not there yet.' },
    { name: 'selectionOf', entry: './plain', description: "What is selected, as places in the textarea's value; null before the live editor is there." },
    { name: 'select', entry: './plain', description: 'Selects, or puts the cursor at a place, and scrolls there. False before the live editor is there.' },
    { name: 'reveal', entry: './plain', description: 'Scrolls a place to the middle. False before the live editor is there.' },
    { name: 'receive', entry: './plain', description: 'Puts in a whole text from outside, beside what was typed since the one it was made from.' },
  ],
  events: [],
  parts: [
    { name: 'editor', description: 'The live editor, in the place of the textarea.' },
  ],
  states: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-success', '--vera-surface', '--vera-warning'],
} as const satisfies AttributeSurface;
