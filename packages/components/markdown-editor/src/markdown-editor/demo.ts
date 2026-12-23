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
    {
      title: 'A card for the link the caret is in',
      note: 'Put the caret in the link. Change the address and press Enter.',
      markup: `<textarea aria-label="Text" rows="4" cols="50">Tea is grown in [many places](https://www.example.com/tea "A title"), and so is coffee.</textarea> <div data-vera-part="link-card" role="group" aria-label="Link" hidden><a data-vera-part="link-address" target="_blank" rel="noopener noreferrer"></a> <input data-vera-part="link-input" aria-label="Address"> ${button('link', 'Unlink')}</div>`,
      script: `import { linkCard } from '@vera-components/markdown-editor/link-card';

// The plugins are read as the live editor loads, so they are there before the element is in the page.
const editor = document.createElement('vera-markdown-editor');
editor.plugins = [linkCard()];
editor.append(...root.childNodes);
root.append(editor);`,
    },
    {
      title: 'An outline beside it, and sections that move',
      note: 'Press a heading in the list. Put the caret in a section and move it.',
      markup: `<nav aria-label="Outline"></nav> ${button('section-up', 'Section up')} ${button('section-down', 'Section down')} <textarea aria-label="Text" rows="8" cols="50"># Tea\n\n## Green\n\nNot oxidized.\n\n## Black\n\nOxidized.</textarea>`,
      script: `import { outline } from '@vera-components/markdown-editor/outline';

// The nav may be anywhere; the plugins are there before the element is in the page.
const editor = document.createElement('vera-markdown-editor');
editor.plugins = [outline(root.querySelector('nav'))];
editor.append(...root.childNodes);
root.append(editor);`,
    },
  ],
  interactive: [
    { part: 'link-card', how: 'In the editor with a link, put the caret in it: the card is under it.' },
    { part: 'link-address', how: 'In that card: it opens the link.' },
    { part: 'link-input', how: 'In that card: type another address and press Enter.' },
  ],
} as const satisfies ComponentDemo;
