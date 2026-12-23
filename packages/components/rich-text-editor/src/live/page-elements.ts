/**
 * **Elements of the page's that the editor has no command for**: a `span` and its like around words, a `div` and its like around blocks. They are read from the page's
 * text and given back, and nobody can make one: a paste is full of them, and there they go and their words stay, as they always did.
 *
 * Their rules come after everyone's: a plugin that reads a `mark` or a `div` of its own has it first.
 */
import type { NodeType } from 'prosemirror-model';
import type { RichTextPlugin } from '../element.js';

const INLINE = 'small sub sup u mark abbr cite kbd q time var samp dfn ins'.split(' ');
const HOLDERS = 'section article aside header footer main nav address'.split(' ');
const LAST = 1;

export const pageElements: RichTextPlugin = {
  name: 'page-elements',
  elements: ['dfn', 'article', 'header', 'footer', 'main', 'nav', 'address'],
  marks: {
    element: {
      /** One in another stays two. */
      excludes: '',
      keeps: { tags: [...INLINE, 'a'], pageOnly: true },
      parseDOM: ['span', ...INLINE, 'a:not([href])'].map((tag) => ({ tag, priority: LAST })),
      toDOM: () => ['span', 0],
    },
  },
  nodes: {
    box: {
      content: 'block+',
      group: 'block',
      /** It stays as its content is written over, and words copied out of one do not bring it along. */
      definingAsContext: true,
      keeps: { tags: HOLDERS, pageOnly: true },
      parseDOM: ['div', ...HOLDERS].map((tag) => ({ tag, priority: LAST })),
      toDOM: () => ['div', 0],
    },
  },
};

/** Where a block's surroundings end: a list or a quote around a `div` says nothing of the blocks in it, and a command on one of them leaves the `div` whole. */
export const isBox = (type: NodeType): boolean => type.name === 'box';
