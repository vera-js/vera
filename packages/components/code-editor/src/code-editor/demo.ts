import type { ComponentDemo } from '@verajs/shared-types';

const CSS = '.card {\n  color: teal;\n  padding: 1rem; /* all sides */\n}';

/**
 * **<vera-code-editor>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const codeEditorDemo = {
  ask: 'Type, undo, and press Tab in each. Judge whether Tab does what its title says, and the caret and the line numbers in light and in dark.',
  states: [
    {
      title: 'Line numbers, and Tab leaves',
      markup: `<label for="code-one">Styles</label> <vera-code-editor><textarea id="code-one" rows="6" cols="50">${CSS}</textarea></vera-code-editor>`,
    },
    {
      title: 'Tab indents, Escape then Tab leaves; parts fold',
      markup: `<label for="code-two">Styles</label> <vera-code-editor tab-indents folding><textarea id="code-two" rows="6" cols="50">${CSS}</textarea></vera-code-editor>`,
    },
    {
      title: 'No line numbers, long lines broken, and there at once',
      markup: `<label for="code-three">Styles</label> <vera-code-editor no-line-numbers wrap load="eager"><textarea id="code-three" rows="6" cols="30">${CSS}</textarea></vera-code-editor>`,
    },
  ],
  interactive: [
    { part: 'mark', how: 'With the ./marks plugin, which this page does not wire: setMarks puts one on words.' },
    { part: 'suggestion-added', how: 'With the ./suggestions plugin, which this page does not wire: words that would come.' },
    { part: 'suggestion-removed', how: 'With the ./suggestions plugin, which this page does not wire: words that would go.' },
  ],
} as const satisfies ComponentDemo;
