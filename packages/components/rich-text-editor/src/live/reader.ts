/**
 * **The page's text read into a document, so that it can be written back as it was.** Block by block: each is read, written and compared with the page's (`compare.ts`)
 * at once. Where the two differ it is read again with care: the blocks in a holder each by itself, two marks alike side by side as two, and what no rule reads among
 * words held as the page's HTML. A block that still would not come back is held whole. So one table holds itself, and not the text it is in.
 *
 * What could run is never held: the text is refused before any of this, by the names of what is in it.
 */
import { Fragment } from 'prosemirror-model';
import type { DOMParser as ProseParser, Node as ProseNode } from 'prosemirror-model';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { betweenOf } from './bag.js';
import type { Reading } from './bag.js';
import { lossOf } from './compare.js';
import { ownOf } from './own.js';
import type { Own } from './own.js';
import { HELD } from './page-elements.js';
import type { Made } from './schema.js';
import { htmlOf } from './writer.js';
import type { Writer } from './writer.js';

/** Nodes side by side that are read as one: an element that is a block, or a run of words; and what stood before them. */
type Part = { nodes: Node[]; isRun: boolean; before: string };
/** What was read of one, the page's nodes it is of, and what the writer made of it: an element to be read once, or HTML that is held. */
export type ReadPart = { blocks: readonly ProseNode[]; nodes: readonly Node[]; isRun: boolean; before: string; made: Element | string };
export type Reader = {
  /** `isLoose`: the first run of words is told by its holder that it had no tag around it. */
  read: (nodes: Iterable<Node>, isLoose?: boolean) => { parts: ReadPart[]; after: string };
};

/** Without the white space at its ends: in words that are held it would grow by a line at each opening. */
export const trimmed = (text: string): string => text.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '');

/** Never among words, though no rule reads them: the parser itself ends a paragraph there. */
const NO_WORDS = new Set('table dl details dialog summary form fieldset center menu dir hgroup search'.split(' '));

/** The node with more of the page's own on it. */
export const withOwn = (node: ProseNode, more: Partial<Own>): ProseNode => node.type.create({ ...node.attrs, own: { attributes: [], ...ownOf(node.attrs), ...more } }, node.content, node.marks);

export const readerOf = ({ schema, harmless, ignored, tags, parserOf }: Made, writer: Writer): Reader => {
  const { inline, blocks, texts, atoms } = tags;
  const drawn = new Set<string>();
  const alike = { tags, harmless, ignored, drawn };
  const { paragraph, held } = schema.nodes;

  const partsOf = (nodes: Iterable<Node>): { parts: Part[]; after: string } => {
    const parts: Part[] = [];
    /** What stands between two, until it is known whether words go on after it. */
    const waiting: Node[] = [];
    let run: Part | null = null;
    const between = (): string => waiting.splice(0).map(betweenOf).join('');
    for (const node of nodes) {
      const text = betweenOf(node);
      const { localName } = node as Element;
      if (text !== null) waiting.push(node);
      else if (node.nodeType !== 1 || inline.has(localName) || (run !== null && !blocks.has(localName) && !NO_WORDS.has(localName) && !harmless.has(localName))) {
        if (run === null) parts.push((run = { nodes: [], isRun: true, before: between() }));
        run.nodes.push(...waiting.splice(0), node);
      } else {
        run = null;
        parts.push({ nodes: [node], isRun: false, before: between() });
      }
    }
    return { parts, after: between() };
  };

  const copyOf = (nodes: readonly Node[]): HTMLElement => {
    const holder = nodes[0].ownerDocument!.createElement('div');
    for (const node of nodes) holder.append(node.cloneNode(true));
    return holder;
  };

  const isRead = (element: Element): boolean => {
    const { localName, firstElementChild } = element;
    /** One of that name in the page's text is the page's, and is held as any other nobody knows. */
    if (localName === HELD) return false;
    if (harmless.has(localName) || atoms.has(localName)) return true;
    return inline.has(localName) && (firstElementChild !== null || /[^\t\n\f\r ]/.test(element.textContent!)) && (localName === 'code' ? firstElementChild : element.querySelector('code')) === null;
  };
  /** Held among words: comments, elements no rule reads there, those with nothing in them, and code with something else around or in it, where no two marks may be. */
  const holdIn = (holder: Element): void => {
    for (const node of [...holder.childNodes]) {
      if (node.nodeType === 3) continue;
      if (node.nodeType === 1 && isRead(node as Element)) {
        holdIn(node as Element);
        continue;
      }
      const its = node.ownerDocument!.createElement(HELD);
      its.setAttribute('html', htmlOf(copyOf([node])));
      if (node.nodeType === 1) its.textContent = node.textContent;
      node.replaceWith(its);
    }
  };

  /** Read, written and compared: what was read, or why it is not what the page wrote. */
  const attempt = ({ nodes, isRun }: Part, parser: ProseParser, isLoose: boolean, careful: boolean): Pick<ReadPart, 'blocks' | 'made'> | string => {
    const holder = copyOf(nodes);
    if (careful && isRun) holdIn(holder);
    else if (careful && texts.has((nodes[0] as Element).localName)) holdIn(holder.firstElementChild!);
    let { content } = parser.parse(holder);
    const first = content.firstChild!;
    const isOne = content.childCount === 1 && first.type === paragraph;
    if (isRun && isOne && first.content.size > 0) content = Fragment.from(withOwn(first, { bare: true }));
    const made = writer.tree(content);
    const lost = lossOf(nodes, made.childNodes, alike);
    /** An empty block is what the engine makes of nothing at all: of an element a plugin says may go. */
    if (lost !== null) return isOne && first.content.size === 0 && ownOf(first.attrs) === null && lossOf(nodes, [], alike) === null ? { blocks: [], made: '' } : lost;
    return { blocks: isRun && isOne && isLoose ? [first] : content.content, made };
  };

  let nth = 0;
  const reading: Reading = { tags: () => tags, drawn };
  const plain = parserOf(reading);
  const careful = parserOf({
    ...reading,
    careful: {
      count: () => ++nth,
      inside: (holder, kind) => {
        const { parts } = read(holder.childNodes, true);
        const found = parts.flatMap(({ blocks: each, before }) => (before === '' ? each : each.map((block, index) => (index === 0 ? withOwn(block, { before }) : block))));
        /** An item always begins with a paragraph: an empty one, which is not written, where the page's does not. */
        if (kind === 'item' && found[0]?.type !== paragraph) found.unshift(paragraph.create());
        return Fragment.from(found);
      },
    },
  });

  const read: Reader['read'] = (nodes, isLoose = false) => {
    const { parts, after } = partsOf(nodes);
    /** What stood before one that is nothing stands before the next. */
    let owed = '';
    const made = parts.map((part, index) => {
      const loose = isLoose && index === 0;
      let found = attempt(part, plain, loose, false);
      if (typeof found === 'string' && (part.isRun || blocks.has((part.nodes[0] as Element).localName))) found = attempt(part, careful, loose, true);
      if (typeof found === 'string') {
        if (__DEV__) warnOnce('rich-text-editor', '<vera-rich-text-editor>', 'rich-text-editor-held', __DEV__ && PROSE['rich-text-editor-held'](found), found);
        const copy = copyOf(part.nodes);
        const html = trimmed(htmlOf(copy));
        found = { blocks: [held.create({ words: copy.textContent, html })], made: html };
      }
      /** White space at the ends of words stands around them. */
      const [lead, tail] = part.isRun ? [/^[\t\n\f\r ]*/, /[\t\n\f\r ]*$/].map((edge, end) => edge.exec((part.nodes.at(-end) as Text).data ?? '')![0]) : ['', ''];
      const before = owed + part.before + lead;
      owed = (found.blocks.length === 0 ? before : '') + tail;
      return { ...found, nodes: part.nodes, isRun: part.isRun, before };
    });
    return { parts: made, after: owed + after };
  };
  return { read };
};
