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
      title: 'The signs are never seen',
      note: 'Write on in the bold word, take its letters out one by one, press Enter in the middle of it. No sign comes in sight. In the table, go from cell to cell by the arrows.',
      markup: `<label for="md-unseen">Text</label> <vera-markdown-editor symbols="never" load="eager">${BAR}<textarea id="md-unseen" rows="6" cols="50">## A heading\n\nSome **bold words** and *others*.\n\n- One\n- Two\n\n---\n\n| Tea | Cups |\n| --- | --: |\n| Green | 12 |</textarea></vera-markdown-editor>`,
    },
    {
      title: 'Our look dropped',
      note: 'Bold and the heading look as the other words, until the page has rules of its own.',
      markup: `<label for="md-plain-look">Text</label> <vera-markdown-editor data-vera-look="none"><textarea id="md-plain-look" rows="4" cols="50">## A heading\n\nSome **bold** words.</textarea></vera-markdown-editor>`,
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
    {
      title: 'Pictures drawn in the text',
      note: 'The ./pictures entry. Press the picture: its text stands before it, selected. The second one is not there.',
      markup: `<textarea aria-label="Text with pictures" rows="8" cols="50">A leaf: ![A green leaf](leaf.svg "From the garden")\n\nAnd one that is gone: ![No leaf](gone.png)</textarea>`,
      script: `import { pictures } from '@vera-components/markdown-editor/pictures';

const LEAF = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='90'%3E%3Cpath d='M10 80C10 20 80 10 150 10 150 70 90 90 30 70' fill='%234a8f5a'/%3E%3C/svg%3E";
// The plugins are read as the live editor loads, so they are there before the element is in the page.
const editor = document.createElement('vera-markdown-editor');
editor.plugins = [pictures({ address: (written) => (written === 'leaf.svg' ? LEAF : 'data:image/png,') })];
editor.append(...root.childNodes);
root.append(editor);`,
    },
    {
      title: 'Files, sent where they are put',
      note: 'The ./uploads entry. Paste a picture, drop files, or choose some. Nothing leaves this page: each takes two seconds, and every third fails.',
      markup:
        '<label>Add files <input type="file" multiple></label> <vera-markdown-editor accepts-files upload-label="Sending {name}" upload-done-label="{name} is in the text" upload-failed-label="{name} was not sent" upload-cancel-label="Stop" upload-retry-label="Send again">' +
        '<textarea aria-label="Text with files" rows="6" cols="50">Put a picture here: \n\n</textarea></vera-markdown-editor>',
      script: `import { uploadFiles, uploads } from '@vera-components/markdown-editor/uploads';

let count = 0;
const upload = async (file, { signal, onprogress }) => {
  const fails = ++count % 3 === 0;
  for (let i = 0; i < 20; i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    signal.throwIfAborted();
    onprogress(i / 20);
  }
  if (fails) throw new Error('The third one');
  return '/files/' + encodeURIComponent(file.name);
};
/** A new one, since plugins are asked as an editor loads, and this one may have. */
const before = root.querySelector('vera-markdown-editor');
const editor = before.cloneNode();
editor.append(Object.assign(document.createElement('textarea'), { rows: 6, cols: 50, ariaLabel: 'Text with files', value: 'Put a picture here: \\n\\n' }));
editor.plugins = [uploads({ upload })];
before.replaceWith(editor);
root.querySelector('input').addEventListener('change', ({ target }) => {
  uploadFiles(editor, target.files);
  target.value = '';
});`,
    },
    {
      title: 'A menu at the caret: / for blocks, : for emoji, @ for people',
      note: 'The ./suggest entry. Type a sign where a word begins. The people come half a second late, as from a server.',
      markup:
        '<vera-markdown-editor suggest-label="Results" suggest-count-label="Results: {total}" suggest-more-label="{shown} of {total}" suggest-empty-label="Nobody and nothing" suggest-loading-label="Looking">' +
        '<textarea aria-label="Text with a menu" rows="8" cols="50">Type / here:\n\n</textarea></vera-markdown-editor>',
      script: `import { suggest } from '@vera-components/markdown-editor/suggest';

const people = ['Ann Lee', 'Bo Chen', 'Chidi Obi', 'Dana Fox'];
/** A new one, since plugins are asked as an editor loads, and this one may have. */
const before = root.querySelector('vera-markdown-editor');
const editor = before.cloneNode();
const field = Object.assign(document.createElement('textarea'), { rows: 8, cols: 50, ariaLabel: 'Text with a menu', value: 'Type / here:\\n\\n' });
editor.append(field);
editor.plugins = [suggest({
  triggers: [
    {
      open: '/',
      label: 'Blocks',
      items: [
        { label: 'Heading', command: 'heading', value: '2', group: 'Text', icon: 'H', words: ['title'] },
        { label: 'Quote', command: 'quote', group: 'Text', icon: '”' },
        { label: 'Bullet list', command: 'bullets', group: 'Lists', icon: '•' },
        { label: 'Tasks', command: 'tasks', group: 'Lists', icon: '☑', note: 'With a box to tick' },
        { label: 'Table', command: 'table', value: '3', group: 'More', icon: '▦' },
        { label: 'Link', insert: '[words](https://)', select: [1, 6], group: 'More', icon: '🔗' },
      ],
    },
    { open: ':', label: 'Emoji', min: 1, items: [['smile', '😄'], ['tada', '🎉'], ['thumbs_up', '👍'], ['heart', '❤️']].map(([label, icon]) => ({ label, icon, insert: icon })) },
    {
      open: '@',
      label: 'People',
      items: async (query, { signal }) => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        if (signal.aborted) return [];
        return people.filter((name) => name.toLowerCase().includes(query.toLowerCase())).map((label) => ({ label, insert: '@' + label + ' ' }));
      },
    },
  ],
})];
before.replaceWith(editor);`,
    },
    {
      title: 'Buttons for the table the caret is in',
      note: 'Put the caret in a cell and press them. A button with nothing to do there says so.',
      markup: `<div role="group" aria-label="Table">${[
        ['row-after', 'Add row'], ['row-delete', 'Delete row'], ['row-up', 'Row up'], ['row-down', 'Row down'],
        ['column-after', 'Add column'], ['column-delete', 'Delete column'], ['column-left', 'Column left'], ['column-right', 'Column right'],
        ['table-tidy', 'Line up'], ['table-delete', 'Delete table'],
      ].map(([name, label]) => button(name, label, ' aria-disabled="true"')).join(' ')} ${button('align-right', 'Align right', ' aria-pressed="false" aria-disabled="true"')}</div> <textarea aria-label="Text" rows="8" cols="50">| Tea | Cups |\n| --- | --- |\n| Green | 12 |\n| Black | 3 |\n\nWords after it.</textarea>`,
      script: `import { tableTools } from '@vera-components/markdown-editor/tables';

// The plugins are there before the element is in the page.
const editor = document.createElement('vera-markdown-editor');
editor.plugins = [tableTools()];
editor.append(...root.childNodes);
root.append(editor);`,
    },
    {
      title: 'Typographic signs as one types, by the language of the text',
      note: 'The ./typography entry. Type "quotes", it\'s, --, --- and ... in each. Backspace right after a sign gives back what was typed.',
      markup:
        '<div lang="en"><textarea aria-label="English" rows="3" cols="50">English: </textarea></div> ' +
        '<div lang="de"><textarea aria-label="Deutsch" rows="3" cols="50">Deutsch: </textarea></div> ' +
        '<div lang="fr"><textarea aria-label="Français" rows="3" cols="50">Français : </textarea></div>',
      script: `import { typography } from '@vera-components/markdown-editor/typography';

// The plugins are read as the live editor loads, so they are there before the element is in the page.
for (const field of root.querySelectorAll('textarea')) {
  const around = field.parentElement;
  const editor = document.createElement('vera-markdown-editor');
  editor.plugins = [typography({ replace: { '->': '→' } })];
  editor.append(field);
  around.append(editor);
}`,
    },
  ],
  interactive: [
    { part: 'task', how: 'In a task list, once the editor is there: the box in the place of `[ ]`.' },
    { part: 'picture', how: 'In the editor with pictures, once it is there.' },
    { part: 'upload', how: 'In the editor with files, paste a picture or choose a file: it is there until the file is sent.' },
    { part: 'mark', how: 'With the ./marks plugin, which this page does not wire: setMarks puts one on words.' },
    { part: 'suggestion-added', how: 'With the ./suggestions plugin, which this page does not wire: words that would come.' },
    { part: 'suggestion-removed', how: 'With the ./suggestions plugin, which this page does not wire: words that would go.' },
    { part: 'link-card', how: 'In the editor with a link, put the caret in it: the card is under it.' },
    { part: 'link-address', how: 'In that card: it opens the link.' },
    { part: 'link-input', how: 'In that card: type another address and press Enter.' },
  ],
} as const satisfies ComponentDemo;
