import type { ComponentDemo } from '@verajs/shared-types';

const button = (name: string, label: string, more = ''): string => `<button type="button" data-format="${name}"${more}>${label}</button>`;
const BAR =
  '<div role="toolbar" aria-label="Formatting">' +
  ['bold', 'italic', 'strike', 'code', 'bullets', 'numbers', 'quote'].map((name) => button(name, name[0].toUpperCase() + name.slice(1), ' aria-pressed="false"')).join(' ') +
  ` ${button('heading', 'Heading', ' value="2" aria-pressed="false"')} ${button('divider', 'Divider')} ${button('insert', 'Add block')} ${button('undo', 'Undo')} ${button('redo', 'Redo')}` +
  /** Turn into as radios (a page's menu takes the same items as menuitemradio): the checked one is the block's kind, its words in the label. */
  ` <span data-vera-part="turn-label">Text</span> <span role="radiogroup" aria-label="Turn into">` +
  [['paragraph', 'Text'], ['heading-1', 'Title'], ['heading-2', 'Heading'], ['quote', 'Quote'], ['bullets', 'Bulleted list']]
    .map(([value, label]) => button('turn', label, ` value="${value}" role="radio" aria-checked="false"`))
    .join(' ') +
  '</span></div>';
/** The page's link card: shown while the caret is in the link, with the link's address and the page's own two buttons. */
const CARD =
  '<div data-vera-part="link-card" hidden><a data-vera-part="link-address" target="_blank" rel="noopener noreferrer"></a> ' +
  `${button('link-edit', 'Edit')} ${button('link', 'Unlink')}</div>`;
const TEXT = '<h2>A heading</h2>\n<p>Some <strong>bold</strong> words, and a <a href="https://example.com/">link</a>.</p>\n<ul><li><p>One</p></li><li><p>Two</p></li></ul>\n<blockquote><p>A quote.</p></blockquote>';

/**
 * **<vera-rich-text-editor>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here in the same change).
 */
export const richTextEditorDemo = {
  ask: 'Select words and press the buttons twice, type / on an empty line, drag a block by its handle, undo. Judge where the caret is after each, and whether anything moves under the pointer.',
  states: [
    {
      title: 'A document, with the toolbar fixed above it',
      markup: `<label for="rte-one">Text</label> <vera-rich-text-editor load="eager">${BAR}${CARD}<textarea id="rte-one" rows="10" cols="60">${TEXT}</textarea></vera-rich-text-editor>`,
    },
    {
      title: 'An empty one, with its placeholder; remember keeps the blocks it was given last, for the / list',
      markup: `<label for="rte-two">Text</label> <vera-rich-text-editor remember="demo-notes" load="eager">${BAR}<textarea id="rte-two" rows="6" cols="60" placeholder="Write something"></textarea></vera-rich-text-editor>`,
    },
    {
      title: 'The toolbar floats beside the selection',
      markup: `<label for="rte-three">Text</label> <vera-rich-text-editor toolbar="floating" load="eager">${BAR}<textarea id="rte-three" rows="6" cols="60">${TEXT}</textarea></vera-rich-text-editor>`,
    },
    {
      /** Without lossy this one stays a textarea and says so in development: a warning, which no state of the page may give. */
      title: 'lossy opens a text the editor would lose part of (here a handler, which could run)',
      markup: `<label for="rte-four">Lossy</label> <vera-rich-text-editor lossy load="eager">${BAR}<textarea id="rte-four" rows="4" cols="60"><p onclick="track(this)">A paragraph with a handler.</p></textarea></vera-rich-text-editor>`,
    },
  ],
  interactive: [
    { part: 'selection-anchor', how: 'In the floating toolbar\'s editor, select a word: the toolbar is anchored to this node, made then.' },
    { part: 'link-card', how: 'In the first editor, put the caret in the link: the card floats under it.' },
    { part: 'link-address', how: 'In the first editor, put the caret in the link: the card\'s anchor gets its address.' },
    { part: 'handle', how: 'Point at a block, or put the caret in one: the handle is in the gutter beside it.' },
    { part: 'inserter', how: 'Point at a block, or put the caret in one: the + is beside its handle.' },
    { part: 'drop-line', how: 'Drag a block by its handle: the line shows where it would go.' },
    { part: 'inserter-menu', how: 'Type / at the start of an empty line, or press Add block.' },
    { part: 'inserter-group', how: 'Type / at the start of an empty line: the list is in groups.' },
    { part: 'inserter-option', how: 'Type / at the start of an empty line: each block is an option.' },
    { part: 'inserter-label', how: 'Type / at the start of an empty line: each option has its name.' },
    { part: 'inserter-description', how: 'Type / at the start of an empty line: each option has a line under its name.' },
  ],
} as const satisfies ComponentDemo;
