/**
 * **Our own features, as plugins of the page's shape**: nothing here is known to the core by name, so a page's plugin is never second class. A
 * command finds its node or mark in the state's schema at the press, so one taken out by the page answers false and does nothing.
 *
 * The command names are markdown-editor's, so a toolbar written for one works on the other.
 */
import { baseKeymap, exitCode, lift, toggleMark, wrapIn } from 'prosemirror-commands';
import { history, redo, undo } from 'prosemirror-history';
import { Fragment, Slice } from 'prosemirror-model';
import type { Attrs, MarkType, Node as ProseNode, NodeType, ResolvedPos } from 'prosemirror-model';
import { NodeSelection, Selection, TextSelection } from 'prosemirror-state';
import type { Command, EditorState, Transaction } from 'prosemirror-state';
import { liftListItem, sinkListItem, splitListItem, wrapInList } from 'prosemirror-schema-list';
import { dropPoint, liftTarget } from 'prosemirror-transform';
import type { RichTextPlugin } from '../element.js';
import { inserting } from './inserter.js';
import { misuse } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { isSafeAddress } from './markup-check.js';
import { kindless } from './bag.js';
import { image } from './image.js';
import type { Own } from './own.js';
import { isBox, pageElements } from './page-elements.js';

const markOf = (state: EditorState, name: string): MarkType | undefined => state.schema.marks[name];
const nodeOf = (state: EditorState, name: string): NodeType | undefined => state.schema.nodes[name];

const toggle = (name: string) => (): Command => (state, dispatch) => {
  const type = markOf(state, name);
  return type !== undefined && toggleMark(type)(state, dispatch);
};

/**
 * Every textblock of the selection made one of `type`, with what is the page's own on it. False where they all are: the engine's own command, given a function for
 * the attributes, compares a block's with the function and answers true for a block that is that already, and the page would be asked about nothing.
 */
const become = (type: NodeType, attrs?: Attrs): Command => (state, dispatch) => {
  const { tr } = state;
  for (const { $from, $to } of state.selection.ranges) tr.setBlockType($from.pos, $to.pos, type, (node) => ({ ...attrs, own: node.type === type ? (node.attrs.own as Own | null) : kindless(node) }));
  if (!tr.docChanged) return false;
  dispatch?.(tr.scrollIntoView());
  return true;
};

/** Whether the mark is on the whole selection, or at the caret. */
const hasMark = (name: string) => (state: EditorState): boolean => {
  const type = markOf(state, name);
  if (type === undefined) return false;
  const { from, to, empty, $from } = state.selection;
  return empty ? type.isInSet(state.storedMarks ?? $from.marks()) !== undefined : state.doc.rangeHasMark(from, to, type);
};

/**
 * **The link the caret is in**: the run of that one link (the same mark, address included) around the caret, across the text nodes other
 * marks split it into, as positions and its address; null for a range or a caret outside any link. Unlink at the caret and the link card
 * both act on it, so a link with a bold word inside goes whole. `Mark#isInSet` answers a boolean, where `MarkType#isInSet` gives the mark.
 */
export const linkAt = (state: EditorState): { from: number; to: number; href: string } | null => {
  const type = markOf(state, 'link');
  const { $from, empty } = state.selection;
  const at = type === undefined || !empty ? undefined : type.isInSet($from.marks());
  if (at === undefined) return null;
  const caret = $from.parentOffset;
  let from = -1;
  let to = -1;
  let found = false;
  $from.parent.forEach((child, offset) => {
    if (found) return;
    if (at.isInSet(child.marks)) {
      if (from < 0) from = offset;
      to = offset + child.nodeSize;
    } else if (from >= 0) {
      if (caret >= from && caret <= to) found = true;
      else from = -1;
    }
  });
  if (from < 0 || caret < from || caret > to) return null;
  const base = $from.start();
  return { from: base + from, to: base + to, href: at.attrs.href as string };
};

/**
 * **What a link tells the reader's browser and search engines**, beyond its address: the `rel` words a page may set (`nofollow`,
 * `sponsored`, `ugc` for search engines; `noopener`, `noreferrer` for the opened page), and `target="_blank"` for a new tab. Any other
 * `rel` word or `target` in the page's text is kept as the page's own, beside these, and `opener` is refused.
 */
const RELS = ['nofollow', 'sponsored', 'ugc', 'noopener', 'noreferrer'];
const relOf = (value: string | null | undefined): string | null => {
  if (typeof value !== 'string') return null;
  const words = value.toLowerCase().split(/\s+/);
  const kept = RELS.filter((word) => words.includes(word));
  return kept.length === 0 ? null : kept.join(' ');
};

/** The links the command acts on: the whole link at the caret, else the chosen range. */
const linkRange = (state: EditorState): { from: number; to: number } | null => {
  const { from, to, empty } = state.selection;
  return empty ? linkAt(state) : { from, to };
};

/** Each link's own attributes in the range, changed by `next` (given the mark's attributes), one step; false where there is no link. */
const relink = (state: EditorState, next: (attrs: Record<string, unknown>) => Record<string, unknown>, dispatch?: (tr: Transaction) => void): boolean => {
  const type = markOf(state, 'link');
  const range = type === undefined ? null : linkRange(state);
  if (type === undefined || range === null) return false;
  const tr = state.tr;
  state.doc.nodesBetween(range.from, range.to, (node, pos) => {
    const mark = node.isText ? type.isInSet(node.marks) : undefined;
    if (mark !== undefined) tr.addMark(Math.max(pos, range.from), Math.min(pos + node.nodeSize, range.to), type.create(next(mark.attrs)));
  });
  if (!tr.docChanged) return false;
  dispatch?.(tr);
  return true;
};

/** Whether every link in the range says `has` of its attributes; false where there is none. */
const everyLink = (state: EditorState, has: (attrs: Record<string, unknown>) => boolean): boolean => {
  const type = markOf(state, 'link');
  const range = type === undefined ? null : linkRange(state);
  if (type === undefined || range === null) return false;
  let any = false;
  let all = true;
  state.doc.nodesBetween(range.from, range.to, (node) => {
    const mark = node.isText ? type.isInSet(node.marks) : undefined;
    if (mark === undefined) return;
    any = true;
    if (!has(mark.attrs)) all = false;
  });
  return any && all;
};

const relHas = (word: string) => (attrs: Record<string, unknown>): boolean => (attrs.rel as string | null)?.split(' ').includes(word) === true;

/** The innermost ancestor of the selection's start of `name` in its box, with its depth, or null. */
const around = (state: EditorState, name: string): { depth: number; level: unknown } | null => {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (isBox(node.type)) return null;
    if (node.type.name === name) return { depth, level: node.attrs.level };
  }
  return null;
};

const levelOf = (value: string | undefined): number => Math.min(6, Math.max(1, Math.trunc(Number(value === undefined || value === '' ? 2 : value)) || 2));
const LEVEL = { default: 2, validate: (value: unknown) => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 6) throw new RangeError(misuse('level', 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value']('a heading level is 1 to 6')));
} };

export const inline: RichTextPlugin = {
  name: 'inline',
  marks: {
    link: {
      attrs: {
        href: { validate: (value: unknown) => {
          if (typeof value !== 'string' || !isSafeAddress(value)) throw new RangeError(misuse('href', 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value']('a link goes to http, https, mailto or tel')));
        } },
        rel: { default: null, validate: (value: unknown) => {
          if (value !== null && (typeof value !== 'string' || relOf(value) !== value)) throw new RangeError(misuse('rel', 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value']("a link's rel is nofollow, sponsored, ugc, noopener and noreferrer, in that order")));
        } },
        newTab: { default: false, validate: 'boolean' },
      },
      inclusive: false,
      parseDOM: [{ tag: 'a[href]', getAttrs: (dom) => {
        const href = dom.getAttribute('href') ?? '';
        return isSafeAddress(href) ? { href, rel: relOf(dom.getAttribute('rel')), newTab: dom.getAttribute('target')?.toLowerCase() === '_blank' } : false;
      } }],
      toDOM: (mark) => {
        const attrs: Record<string, string> = { href: mark.attrs.href as string };
        if (mark.attrs.rel !== null) attrs.rel = mark.attrs.rel as string;
        if (mark.attrs.newTab === true) attrs.target = '_blank';
        return ['a', attrs, 0];
      },
    },
    strong: { keeps: { tags: ['b'] }, parseDOM: [{ tag: 'strong' }, { tag: 'b' }], toDOM: () => ['strong', 0] },
    em: { keeps: { tags: ['i'] }, parseDOM: [{ tag: 'em' }, { tag: 'i' }], toDOM: () => ['em', 0] },
    strike: { keeps: { tags: ['del'] }, parseDOM: [{ tag: 's' }, { tag: 'del' }], toDOM: () => ['s', 0] },
    code: { excludes: '_', parseDOM: [{ tag: 'code' }], toDOM: () => ['code', 0] },
  },
  commands: {
    bold: toggle('strong'),
    italic: toggle('em'),
    strike: toggle('strike'),
    code: toggle('code'),
    /** With an address, it is the link of the selection; with none, the link at the caret goes. */
    link: (value) => (state, dispatch) => {
      const type = markOf(state, 'link');
      if (type === undefined) return false;
      const { from, to, empty } = state.selection;
      if (value === undefined || value === '') {
        if (!empty) {
          if (!state.doc.rangeHasMark(from, to, type)) return false;
          dispatch?.(state.tr.removeMark(from, to, type));
          return true;
        }
        const run = linkAt(state);
        if (run === null) return false;
        dispatch?.(state.tr.removeMark(run.from, run.to, type));
        return true;
      }
      if (empty || !isSafeAddress(value)) return false;
      /** A new address for a link keeps what it tells (its `rel`, its new tab): `link-edit` then `link` changes only the address. */
      let kept: Record<string, unknown> = {};
      state.doc.nodesBetween(from, to, (node) => {
        const mark = node.isText ? type.isInSet(node.marks) : undefined;
        if (mark !== undefined && kept.href === undefined) kept = mark.attrs;
      });
      dispatch?.(state.tr.addMark(from, to, type.create({ ...kept, href: value })));
      return true;
    },
    /** The whole link the caret is in, chosen: what a page's address field, opened on `beforeformat`, then changes in place. */
    'link-edit': () => (state, dispatch) => {
      const run = linkAt(state);
      if (run === null) return false;
      dispatch?.(state.tr.setSelection(TextSelection.create(state.doc, run.from, run.to)));
      return true;
    },
    /** One `rel` word on the links at the caret or in the selection, or off where every one has it, as Bold toggles. */
    'link-rel': (value) => (state, dispatch) => {
      if (value === undefined || !RELS.includes(value)) return false;
      const on = !everyLink(state, relHas(value));
      return relink(state, (attrs) => ({ ...attrs, rel: relOf(on ? `${attrs.rel ?? ''} ${value}` : ((attrs.rel as string | null) ?? '').split(' ').filter((word) => word !== value).join(' ')) }), dispatch);
    },
    /** The links open in a new tab, or not where every one does. */
    'link-new-tab': () => (state, dispatch) => {
      const on = !everyLink(state, (attrs) => attrs.newTab === true);
      return relink(state, (attrs) => ({ ...attrs, newTab: on }), dispatch);
    },
  },
  active: {
    bold: hasMark('strong'), italic: hasMark('em'), strike: hasMark('strike'), code: hasMark('code'), link: hasMark('link'),
    'link-rel': (state, value) => value !== undefined && everyLink(state, relHas(value)),
    'link-new-tab': (state) => everyLink(state, (attrs) => attrs.newTab === true),
  },
  keys: { 'Mod-b': 'bold', 'Mod-i': 'italic', 'Mod-Shift-x': 'strike', 'Mod-e': 'code' },
  labels: { bold: 'Bold', italic: 'Italic', strike: 'Strikethrough', code: 'Inline code' },
};

export const blocks: RichTextPlugin = {
  name: 'blocks',
  nodes: {
    heading: {
      attrs: { level: LEVEL },
      content: 'inline*',
      group: 'block',
      defining: true,
      parseDOM: [1, 2, 3, 4, 5, 6].map((level) => ({ tag: `h${level}`, attrs: { level } })),
      toDOM: (node) => [`h${node.attrs.level as number}`, 0],
    },
    quote: { content: 'block+', group: 'block', defining: true, parseDOM: [{ tag: 'blockquote' }], toDOM: () => ['blockquote', 0] },
    divider: { group: 'block', parseDOM: [{ tag: 'hr' }], toDOM: () => ['hr'] },
    code_block: {
      content: 'text*',
      marks: '',
      group: 'block',
      code: true,
      keeps: { inner: ['code'] },
      defining: true,
      parseDOM: [{ tag: 'pre', preserveWhitespace: 'full' }],
      toDOM: () => ['pre', ['code', 0]],
    },
    hard_break: { inline: true, group: 'inline', selectable: false, parseDOM: [{ tag: 'br' }], toDOM: () => ['br'] },
  },
  commands: {
    /** `value` is the level, 2 without one; the same level again is a paragraph. */
    heading: (value) => (state, dispatch) => {
      const heading = nodeOf(state, 'heading');
      const paragraph = nodeOf(state, 'paragraph');
      if (heading === undefined || paragraph === undefined) return false;
      const level = levelOf(value);
      const { parent } = state.selection.$from;
      return parent.type === heading && parent.attrs.level === level ? become(paragraph)(state, dispatch) : become(heading, { level })(state, dispatch);
    },
    paragraph: () => (state, dispatch) => {
      const paragraph = nodeOf(state, 'paragraph');
      return paragraph !== undefined && become(paragraph)(state, dispatch);
    },
    quote: () => (state, dispatch) => {
      const quote = nodeOf(state, 'quote');
      if (quote === undefined) return false;
      return around(state, 'quote') === null ? wrapIn(quote)(state, dispatch) : lift(state, dispatch);
    },
    divider: () => (state, dispatch) => {
      const divider = nodeOf(state, 'divider');
      if (divider === undefined) return false;
      dispatch?.(state.tr.replaceSelectionWith(divider.create()).scrollIntoView());
      return true;
    },
    'code-block': () => (state, dispatch) => {
      const code = nodeOf(state, 'code_block');
      const paragraph = nodeOf(state, 'paragraph');
      if (code === undefined || paragraph === undefined) return false;
      return state.selection.$from.parent.type === code ? become(paragraph)(state, dispatch) : become(code)(state, dispatch);
    },
    'line-break': () => (state, dispatch) => {
      const brk = nodeOf(state, 'hard_break');
      if (brk === undefined) return false;
      dispatch?.(state.tr.replaceSelectionWith(brk.create()).scrollIntoView());
      return true;
    },
    'leave-code': () => exitCode,
    /**
     * Enter at the end of a code block whose text ends in two empty lines: those two go, and the text goes on in a paragraph after it (as
     * Tiptap's code block does), so there is a way out by Enter alone; anywhere else Enter is a new line in the code. One step of undo.
     */
    'code-enter': () => (state, dispatch) => {
      const { $from, empty } = state.selection;
      const { parent } = $from;
      if (!empty || parent.type.spec.code !== true || $from.parentOffset !== parent.content.size || !parent.textContent.endsWith('\n\n')) return false;
      const paragraph = state.schema.nodes.paragraph;
      if (paragraph === undefined) return false;
      if (dispatch !== undefined) {
        const tr = state.tr.delete($from.pos - 2, $from.pos);
        const after = tr.mapping.map($from.after());
        tr.insert(after, paragraph.create());
        dispatch(tr.setSelection(Selection.near(tr.doc.resolve(after + 1))).scrollIntoView());
      }
      return true;
    },
  },
  active: {
    heading: (state, value) => {
      const { parent } = state.selection.$from;
      return parent.type.name === 'heading' && parent.attrs.level === levelOf(value);
    },
    quote: (state) => around(state, 'quote') !== null,
    /** Text only where it is a block of its own, not the paragraph inside a list item or a quote. */
    paragraph: (state) => kindOf(state) === 'paragraph',
    'code-block': (state) => state.selection.$from.parent.type.name === 'code_block',
  },
  keys: { 'Shift-Enter': 'line-break', 'Mod-Enter': 'leave-code', Enter: 'code-enter' },
  labels: { 'line-break': 'Line break', 'leave-code': 'Leave a code block' },
  insert: [
    { label: 'Text', words: ['paragraph'], description: 'Plain writing.', command: 'paragraph', group: 'Text' },
    { label: 'Title', words: ['h1'], description: 'The title of the whole text.', command: 'heading', value: '1', group: 'Text' },
    { label: 'Heading', words: ['h2'], description: 'A section title.', command: 'heading', value: '2', group: 'Text' },
    { label: 'Subheading', words: ['h3'], description: 'A title inside a section.', command: 'heading', value: '3', group: 'Text' },
    { label: 'Quote', words: ['blockquote', 'citation'], description: 'Words from someone else.', command: 'quote', group: 'Text' },
    { label: 'Code', words: ['pre', 'snippet'], description: 'Text as typed, in a fixed-width font.', command: 'code-block', group: 'Text' },
    { label: 'Divider', words: ['hr', 'separator', 'line'], description: 'A line between two parts.', command: 'divider', group: 'Layout' },
  ],
};

/**
 * A list button: in a list of this kind it is taken off; in one of the other kind it changes kind; else the blocks become one list. A
 * selection across kinds (a paragraph and a list's item), or a block a list item cannot begin with (a heading), is made one list as Turn
 * into makes it: every block out of its list or quote, a paragraph, then wrapped, in one step of undo. `wrapInList` alone would put the
 * list inside a new one, or refuse the heading.
 */
const listCommand = (name: string) => (): Command => (state, dispatch) => {
  const list = nodeOf(state, name);
  const item = nodeOf(state, 'list_item');
  if (list === undefined || item === undefined) return false;
  const kind = name === 'bullet_list' ? 'bullets' : 'numbers';
  if (kindOf(state) === null) return turn(kind)(state, dispatch);
  const { $from } = state.selection;
  /** In a list of this kind it is taken off; in one of the other kind it changes kind. */
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (isBox(node.type)) break;
    if (node.type === list) return liftListItem(item)(state, dispatch);
    if (node.type.spec.group?.split(' ').includes('list') === true) {
      dispatch?.(state.tr.setNodeMarkup($from.before(depth), list, { own: kindless(node) }));
      return true;
    }
  }
  return wrapInList(list)(state, dispatch) || turn(kind)(state, dispatch);
};
const inList = (name: string) => (state: EditorState): boolean => {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const { type } = $from.node(depth);
    if (isBox(type)) return false;
    if (type.spec.group?.split(' ').includes('list') === true) return type.name === name;
  }
  return false;
};
const itemCommand = (make: (type: NodeType) => Command) => (): Command => (state, dispatch) => {
  const item = nodeOf(state, 'list_item');
  return item !== undefined && make(item)(state, dispatch);
};

export const lists: RichTextPlugin = {
  name: 'lists',
  nodes: {
    bullet_list: { content: 'list_item+', group: 'block list', parseDOM: [{ tag: 'ul' }], toDOM: () => ['ul', 0] },
    ordered_list: {
      attrs: { start: { default: 1, validate: (value: unknown) => {
        if (typeof value !== 'number' || !Number.isInteger(value)) throw new RangeError(misuse('start', 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value']('a list starts at a whole number')));
      } } },
      content: 'list_item+',
      group: 'block list',
      parseDOM: [{ tag: 'ol', getAttrs: (dom) => ({ start: dom.hasAttribute('start') ? Math.trunc(Number(dom.getAttribute('start'))) || 1 : 1 }) }],
      toDOM: (node) => (node.attrs.start === 1 ? ['ol', 0] : ['ol', { start: node.attrs.start as number }, 0]),
    },
    list_item: { content: 'paragraph block*', defining: true, parseDOM: [{ tag: 'li' }], toDOM: () => ['li', 0] },
  },
  commands: {
    bullets: listCommand('bullet_list'),
    numbers: listCommand('ordered_list'),
    indent: itemCommand(sinkListItem),
    outdent: itemCommand(liftListItem),
    'split-item': itemCommand(splitListItem),
  },
  active: { bullets: inList('bullet_list'), numbers: inList('ordered_list') },
  keys: { Enter: 'split-item' },
  insert: [
    { label: 'Bulleted list', words: ['ul', 'unordered'], description: 'Items in no order.', command: 'bullets', group: 'Lists' },
    { label: 'Numbered list', words: ['ol', 'ordered'], description: 'Items in order.', command: 'numbers', group: 'Lists' },
  ],
};

/**
 * What the block at `$at` is, by `turn`'s names: the nearest list or quote around it in its box, else its own kind; null for one of a page's own.
 * Every heading level has its name, so a Turn into menu has a checked item for any heading a document holds.
 */
const kindAt = ($at: ResolvedPos): string | null => {
  for (let depth = $at.depth - 1; depth > 0; depth--) {
    const { type } = $at.node(depth);
    if (isBox(type)) break;
    const { name } = type;
    if (name === 'bullet_list') return 'bullets';
    if (name === 'ordered_list') return 'numbers';
    if (name === 'quote') return 'quote';
  }
  const { parent } = $at;
  if (parent.type.name === 'heading') return `heading-${parent.attrs.level as number}`;
  if (parent.type.name === 'code_block') return 'code-block';
  return parent.type.name === 'paragraph' ? 'paragraph' : null;
};

/**
 * Where the blocks a selection touches end. A selection that ends at the very start of the next block (a triple click's, often) does not
 * touch it: Google Docs and Notion leave that block out, so it ends before it.
 */
const endOf = (selection: Selection): number => {
  const { $from, $to } = selection;
  return $to.parentOffset === 0 && !$from.sameParent($to) ? $to.before() : $to.pos;
};

/**
 * What every block the selection touches is, when they are all one kind; null when they differ (a mixed selection), so a Turn into menu
 * checks no item and its label says its own words, as Google Docs and Notion show a mixed selection. One textblock is read at its start.
 */
const kindOf = (state: EditorState): string | null => {
  const { $from, $to, from } = state.selection;
  const first = kindAt($from);
  if ($from.sameParent($to)) return first;
  let mixed = false;
  state.doc.nodesBetween(from, endOf(state.selection), (node, pos) => {
    if (mixed || node.isTextblock) {
      if (!mixed) mixed = kindAt(state.doc.resolve(pos + 1)) !== first;
      return false;
    }
    return true;
  });
  return mixed ? null : first;
};

/**
 * Every block the selection touches that is in a list or a quote, one level out, in one transaction: from the last back, so a lift never
 * moves a block still to come. A level is as far as the block can go (a paragraph in a list item leaves the item and the list together),
 * so a pass per level of nesting is the bound, however many blocks there are. False when none is in a list or a quote.
 */
const liftOut: Command = (state, dispatch) => {
  const starts: number[] = [];
  state.doc.nodesBetween(state.selection.from, endOf(state.selection), (node, pos) => {
    if (!node.isTextblock) return true;
    const kind = kindAt(state.doc.resolve(pos + 1));
    if (kind === 'quote' || kind === 'bullets' || kind === 'numbers') starts.push(pos + 1);
    return false;
  });
  const tr = state.tr;
  for (let index = starts.length - 1; index >= 0; index--) {
    const range = tr.doc.resolve(starts[index]).blockRange();
    const target = range === null ? null : liftTarget(range);
    if (range !== null && target !== null) tr.lift(range, target);
  }
  if (tr.steps.length === 0) return false;
  dispatch?.(tr);
  return true;
};

/**
 * **Turn into**: the block becomes `value`'s kind (paragraph, heading-1 … heading-6, quote, code-block, bullets, numbers), and never back, as a
 * press on a single button toggles. Every block the selection touches, out of any list or quote first, so a list item turned into a heading
 * is a heading among the blocks, not one inside the item, in a mixed selection too; then its type; then the list or quote around them: one
 * transaction, one step of undo. False where they already are all that kind, or a node it needs is not in the schema.
 */
const turn = (value?: string): Command => (state, dispatch) => {
  const kind = value ?? '';
  const level = /^heading-([1-6])$/.exec(kind)?.[1];
  const wraps = kind === 'quote' || kind === 'bullets' || kind === 'numbers';
  const target = nodeOf(state, level !== undefined ? 'heading' : kind === 'code-block' ? 'code_block' : kind === 'paragraph' || wraps ? 'paragraph' : '');
  const wrap = wraps ? nodeOf(state, kind === 'quote' ? 'quote' : kind === 'bullets' ? 'bullet_list' : 'ordered_list') : null;
  if (target === undefined || wrap === undefined || kindOf(state) === kind) return false;
  const tr = state.tr;
  const { $from, $to } = state.selection;
  const end = endOf(state.selection);
  let now = end === $to.pos ? state : state.apply(state.tr.setSelection(TextSelection.between($from, state.doc.resolve(end), -1)));
  /** Each command on the state the last one left, its steps gathered into the one transaction. */
  const run = (command: Command): boolean =>
    command(now, (next) => {
      for (const step of next.steps) tr.step(step);
      now = now.apply(next);
    });
  for (let level = 32; level > 0 && run(liftOut); level--);
  run(become(target, level === undefined ? undefined : { level: Number(level) }));
  if (wrap !== null && !run(wrap === nodeOf(state, 'quote') ? wrapIn(wrap) : wrapInList(wrap))) return false;
  if (tr.steps.length === 0) return false;
  dispatch?.(tr.setSelection(now.selection.getBookmark().resolve(tr.doc)).scrollIntoView());
  return true;
};

export const turning: RichTextPlugin = {
  name: 'turning',
  commands: { turn },
  active: { turn: (state, value) => kindOf(state) === (value ?? '') },
};

/**
 * A nested block its handle chose (a node selection below the top), one place up or down among its holder's children: a list's item among
 * the items, a quote's paragraph among the quote's. Not where the holder would refuse the new order (a list item starts with its paragraph,
 * so a quote in an item does not go above it): then nothing moves, and the command says so.
 */
const moveInside = (state: EditorState, selection: NodeSelection, by: 1 | -1, dispatch: ((tr: Transaction) => void) | undefined): boolean => {
  const { $from, node } = selection;
  const holder = $from.parent;
  const index = $from.index();
  const next = index + by;
  if (next < 0 || next >= holder.childCount) return false;
  const order: ProseNode[] = [];
  holder.forEach((child) => order.push(child));
  [order[index], order[next]] = [order[next], order[index]];
  if (!holder.type.validContent(Fragment.from(order))) return false;
  if (dispatch !== undefined) {
    const other = holder.child(next);
    const start = by < 0 ? selection.from - other.nodeSize : selection.from;
    const tr = state.tr.replaceWith(start, start + node.nodeSize + other.nodeSize, by < 0 ? [node, other] : [other, node]);
    tr.setSelection(NodeSelection.create(tr.doc, selection.from + (by < 0 ? -other.nodeSize : other.nodeSize)));
    dispatch(tr.scrollIntoView());
  }
  return true;
};

/**
 * The top blocks the selection touches, past the one above or below them, as one step of undo: a selection across three paragraphs moves
 * all three; a nested block a node selection holds moves inside its holder (`moveInside`). The selection goes with them, as it was (a node selection stays one, a range that range), by the size of the block they passed.
 */
const move = (by: 1 | -1) => (): Command => (state, dispatch) => {
  const { selection, doc } = state;
  if (selection instanceof NodeSelection && selection.$from.depth > 0) return /*@__NOINLINE__*/ moveInside(state, selection, by, dispatch);
  const first = selection.$from.index(0);
  /** The last top block touched: a trailing one the selection only reaches the start of is not (`endOf`). */
  const last = Math.max(first, doc.resolve(Math.max(selection.from, endOf(selection) - 1)).index(0));
  const to = by < 0 ? first - 1 : last + 1;
  if (to < 0 || to >= doc.childCount) return false;
  if (dispatch !== undefined) {
    const other = doc.child(to);
    const run: ProseNode[] = [];
    for (let at = first; at <= last; at++) run.push(doc.child(at));
    let start = 0;
    for (let at = 0; at < Math.min(first, to); at++) start += doc.child(at).nodeSize;
    const size = run.reduce((sum, node) => sum + node.nodeSize, 0);
    const tr = state.tr.replaceWith(start, start + size + other.nodeSize, by < 0 ? [...run, other] : [other, ...run]);
    const shift = by < 0 ? -other.nodeSize : other.nodeSize;
    /** An end at the very start of the block they passed would be past the last one. */
    const at = (pos: number): ResolvedPos => tr.doc.resolve(Math.min(pos + shift, tr.doc.content.size));
    tr.setSelection(
      selection instanceof NodeSelection
        ? NodeSelection.create(tr.doc, selection.from + shift)
        : TextSelection.between(at(selection.anchor), at(selection.head)),
    );
    dispatch(tr.scrollIntoView());
  }
  return true;
};

/** Where the block `node` at `from` would go for a document position, or null: a place the schema takes it, and not inside itself. */
export const dropAt = (state: EditorState, from: number, node: ProseNode, pos: number): number | null => {
  const at = dropPoint(state.doc, pos, new Slice(Fragment.from(node), 0, 0));
  return at === null || (at >= from && at <= from + node.nodeSize) ? null : at;
};

/**
 * The block at `from` put in at `target`, then its old place taken out, in ONE transaction: one undo step, one `input`. `deleteRange` widens
 * over a container the move empties, so a note's only paragraph taken out takes the note, and no content the schema refuses is left. The
 * selection follows the block: in its text where it has text, else on it.
 */
export const moved = (state: EditorState, from: number, target: number): Transaction | null => {
  const node = state.doc.nodeAt(from);
  if (node === null) return null;
  const tr = state.tr.insert(target, node);
  const gone = tr.mapping.map(from);
  tr.deleteRange(gone, gone + node.nodeSize);
  const now = tr.mapping.slice(1).map(target);
  tr.setSelection(node.inlineContent ? Selection.near(tr.doc.resolve(now + 1)) : NodeSelection.isSelectable(node) ? NodeSelection.create(tr.doc, now) : Selection.near(tr.doc.resolve(now)));
  return tr.scrollIntoView();
};

export const moving: RichTextPlugin = {
  name: 'moving',
  commands: { 'move-up': move(-1), 'move-down': move(1) },
  keys: { 'Alt-ArrowUp': 'move-up', 'Alt-ArrowDown': 'move-down' },
  labels: { 'move-up': 'Move the block up', 'move-down': 'Move the block down' },
};

export const undoing: RichTextPlugin = {
  name: 'history',
  commands: { undo: () => undo, redo: () => redo },
  keys: { 'Mod-z': 'undo', 'Mod-Shift-z': 'redo', 'Mod-y': 'redo' },
  labels: { undo: 'Undo', redo: 'Redo' },
  proseMirror: [history()],
};

/** Ours, in the schema's order: a page's come after them. */
export const FEATURES: readonly RichTextPlugin[] = [inline, blocks, lists, turning, undoing, moving, image, inserting, pageElements];

/** ProseMirror's own keys for what any text does (Enter, Backspace, select all), asked after every plugin's. No name of ours is in it. */
export const BASE_KEYS: Readonly<Record<string, Command>> = baseKeymap;
