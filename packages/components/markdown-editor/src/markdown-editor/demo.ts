import type { ComponentDemo } from '@verajs/shared-types';

const button = (name: string, label: string, more = ''): string => `<button type="button" data-format="${name}"${more}>${label}</button>`;
const BAR =
  '<div role="group" aria-label="Formatting">' +
  ['bold', 'italic', 'strike', 'code', 'bullets', 'numbers', 'tasks', 'quote'].map((name) => button(name, name[0].toUpperCase() + name.slice(1), ' aria-pressed="false"')).join(' ') +
  ` ${button('heading', 'Heading', ' value="2" aria-pressed="false"')} ${button('link', 'Link')} ${button('divider', 'Divider')} ${button('table', 'Table')} ${button('indent', 'Indent')} ${button('outdent', 'Outdent')}</div>`;

/**
 * **<vera-markdown-editor>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const markdownEditorDemo = {
  ask: 'Select words and press the buttons twice, press Enter in the list, undo. Judge where the caret is after each, and whether Tab leaves.',
  states: [
    {
      title: 'A textarea with every command',
      markup: `<label for="md-one">Text</label> <vera-markdown-editor load="eager">${BAR}<textarea id="md-one" rows="8" cols="50">## A heading\n\nSome **bold** words.\n\n- One\n- Two\n\n| Name | Count |\n| :-- | --: |\n| **Tea** | 12 |\n| Milk | 3 |</textarea></vera-markdown-editor>`,
    },
    {
      title: 'Tab indents in the list, and a dropped file never opens',
      markup: `<label for="md-two">Text</label> <vera-markdown-editor tab-indents accepts-files>${BAR}<textarea id="md-two" rows="6" cols="50">1. One\n2. Two</textarea></vera-markdown-editor>`,
    },
    {
      title: 'The signs stay in sight, and the editor is there at once',
      markup: `<label for="md-three">Text</label> <vera-markdown-editor symbols load="eager">${BAR}<textarea id="md-three" rows="6" cols="50">## A heading\n\nSome **bold** words.</textarea></vera-markdown-editor>`,
    },
  ],
} as const satisfies ComponentDemo;
