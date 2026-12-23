/**
 * **Elements of the page's that the editor has no command for**: a `span` and its like around words, a `div` and its like around blocks. They are read from the page's
 * text and given back, and nobody can make one: a paste is full of them, and there they go and their words stay, as they always did.
 *
 * Their rules come after everyone's: a plugin that reads a `mark` or a `div` of its own has it first.
 *
 * And **what the editor has no place for**: a table, a picture in a sentence, a comment among words. It is held as the page's HTML, whole, and shown as its tag and
 * its first words, so nothing of it is live in the editor. It can be moved and taken out, and is written back as it was.
 */
import type { Node as ProseNode, NodeSpec, NodeType } from 'prosemirror-model';
import type { RichTextPlugin } from '../element.js';

const INLINE = 'small sub sup u mark abbr cite kbd q time var samp dfn ins'.split(' ');
const HOLDERS = 'section article aside header footer main nav address'.split(' ');
const LAST = 1;

/** What is shown of the page's HTML: `<table> First words of it`, and a comment as it is written. */
const labelOf = ({ attrs }: ProseNode): string => {
  const html = attrs.html as string;
  const words = (attrs.words as string).replace(/\s+/g, ' ').trim();
  const tag = /^\s*<([a-z][^\s/>]*)/i.exec(html);
  const label = tag !== null ? `<${tag[1].toLowerCase()}> ${words}` : words === '' ? html.trim() : words;
  return label.length > 60 ? `${label.slice(0, 59)}…` : label.trim();
};
/** Held by the reader alone, by an element it makes itself: `html` is the page's, and `words` what a copy of it says elsewhere. */
export const HELD = 'vera-held';
const held = (tag: string, spec: NodeSpec): NodeSpec => ({
  ...spec,
  atom: true,
  attrs: { html: { validate: 'string' }, words: { default: '', validate: 'string' } },
  keeps: { pageOnly: true, source: true },
  toDOM: (node) => [tag, { 'data-vera-part': 'held' }, labelOf(node)],
});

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
    held: held('div', { group: 'block', draggable: true }),
    held_words: held('span', { group: 'inline', inline: true, parseDOM: [{ tag: HELD, getAttrs: (dom) => dom.hasAttribute('html') && { html: dom.getAttribute('html'), words: dom.textContent } }] }),
  },
};

/** Where a block's surroundings end: a list or a quote around a `div` says nothing of the blocks in it, and a command on one of them leaves the `div` whole. */
export const isBox = (type: NodeType): boolean => type.name === 'box';
