/**
 * **What is copied keeps its looks**, for `symbols="never"`: a page, a mail or a word processor gets them as HTML, a plain text the words as they are seen, and an editor of
 * ours, in any of its modes, the Markdown itself. One walk over the live tree writes the first two. The third is an attribute of the HTML: a clipboard type of its own does not
 * come back in every browser.
 */
import { syntaxTree } from '@codemirror/language';
import { Prec } from '@codemirror/state';
import type { EditorState, Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import type { Given } from '../live/live.js';
import { isOpenable, readAddress } from '../markdown-editor/address.js';
import { frontAt, isRaw } from './gaps.js';

type Copy = { html: string; text: string };

const LOOK: Record<string, string> = { StrongEmphasis: 'strong', Emphasis: 'em', Strikethrough: 's', InlineCode: 'code' };
const LEAF = /^(?:Paragraph|Task|TableCell|(?:ATX|Setext)Heading\d)$/;
/** Signs, and what a link or a picture says beside its words. */
const SIGN = /Mark$|^(?:TaskMarker|LinkTitle|LinkLabel)$/;

const escaped = (text: string): string => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
const said = (text: string): Copy => ({ html: escaped(text).replace(/\n/g, '<br>'), text });
const joined = (copies: readonly Copy[], between = ''): Copy => ({ html: copies.map(({ html }) => html).join(''), text: copies.map(({ text }) => text).join(between) });
const within = (tag: string, { html, text }: Copy, more = ''): Copy => ({ html: `<${tag}${more}>${html}</${tag}>`, text });
const childrenOf = ({ firstChild }: SyntaxNode): SyntaxNode[] => {
  const found: SyntaxNode[] = [];
  for (let node = firstChild; node !== null; node = node.nextSibling) found.push(node);
  return found;
};

/** What stands from `from` to `to` of the text. */
const copyOf = (state: EditorState, from: number, to: number, isWhole: boolean): Copy => {
  const isIn = (node: SyntaxNode): boolean => node.to > from && node.from < to;
  const slice = (start: number, end: number): string => state.sliceDoc(Math.max(start, from), Math.max(start, from, Math.min(end, to)));
  const link = (address: string, words: Copy): Copy => (isOpenable(address) ? within('a', words, ` href="${escaped(address)}"`) : words);

  const inline = (node: SyntaxNode): Copy => {
    const { name } = node;
    if (name === 'Escape') return said(slice(node.from + 1, node.to));
    if (name === 'HardBreak') return said('\n');
    if (name === 'URL') {
      const address = slice(node.from, node.to);
      return link(/^[a-z][a-z\d+.-]*:/i.test(address) ? address : `${address.includes('@') ? 'mailto:' : 'http://'}${address}`, said(address));
    }
    const isLink = name === 'Link' || name === 'Image';
    const parts: Copy[] = [];
    let at = node.from;
    let isAfterSign = true;
    /** A line of an item or a quote begins with what is no word of it. */
    const words = (end: number): void => {
      const text = slice(at, end).replace(/\n[ \t]+/g, '\n');
      parts.push(said(isAfterSign && LEAF.test(name) ? text.replace(/^[ \t]+/, '') : text));
    };
    let address = '';
    for (const child of childrenOf(node)) {
      if (isLink && child.name === 'URL') address = readAddress(state.sliceDoc(child.from, child.to));
      const isSign = SIGN.test(child.name) || (isLink && child.name === 'URL');
      /** Behind the words of a link there is its address alone. */
      if (address === '' || !isLink) words(child.from);
      if (!isSign && isIn(child)) parts.push(inline(child));
      at = child.to;
      isAfterSign = isSign;
    }
    if (!isLink) words(node.to);
    const all = joined(parts);
    /** The line break over a heading's underline. */
    if (name.startsWith('Setext')) return { html: all.html.replace(/<br>$/, ''), text: all.text.trimEnd() };
    if (LOOK[name] !== undefined) return within(LOOK[name], all);
    if (name === 'Image') return { html: isOpenable(address) ? `<img src="${escaped(address)}" alt="${escaped(all.text)}">` : all.html, text: all.text };
    return isLink && address !== '' ? link(address, all) : all;
  };

  const row = (node: SyntaxNode): Copy => {
    const cells: Copy[] = [said('')];
    /** An empty cell has no node: the bars tell. */
    for (const child of childrenOf(node)) {
      if (child.name === 'TableCell') cells[cells.length - 1] = isIn(child) ? inline(child) : said('');
      else if (child.from > node.from && child.to < node.to) cells.push(said(''));
    }
    const its = cells.map((cell) => within(node.name === 'TableHeader' ? 'th' : 'td', cell));
    return within('tr', joined(its, '\t'));
  };

  const list = (node: SyntaxNode): Copy => {
    const isOrdered = node.name === 'OrderedList';
    let start = '';
    const parts = node.getChildren('ListItem').filter(isIn).map((item) => {
      const mark = item.getChild('ListMark');
      const sign = mark === null || !isOrdered ? '-' : state.sliceDoc(mark.from, mark.to);
      if (start === '') start = String(parseInt(sign, 10) || 0);
      const task = item.getChild('Task')?.getChild('TaskMarker');
      const box = task ? (/x/i.test(state.sliceDoc(task.from, task.to)) ? '☑ ' : '☐ ') : '';
      const [first, ...rest] = childrenOf(item).filter((child) => !SIGN.test(child.name) && isIn(child));
      const words = first === undefined ? said('') : LEAF.test(first.name) ? inline(first) : block(first);
      const all = joined([words, ...rest.map(block)], '\n');
      return { html: `<li>${box}${all.html}</li>`, text: `${sign} ${box}${all.text}`.replace(/\n(?=.)/g, `\n${' '.repeat(sign.length + 1)}`) };
    });
    return within(isOrdered ? 'ol' : 'ul', joined(parts, '\n'), isOrdered && start !== '1' ? ` start="${start}"` : '');
  };

  const block = (node: SyntaxNode): Copy => {
    const { name } = node;
    if (/List$/.test(name)) return list(node);
    if (LEAF.test(name)) return within(name === 'Paragraph' || name === 'Task' ? 'p' : `h${name.slice(-1)}`, inline(node));
    if (name === 'Blockquote' || name === 'Document') {
      const all = blocks(childrenOf(node));
      return name === 'Document' ? all : within('blockquote', all);
    }
    if (name === 'HorizontalRule') return { html: '<hr>', text: '---' };
    if (name === 'Table') return within('table', joined([...node.getChildren('TableHeader'), ...node.getChildren('TableRow')].filter(isIn).map(row), '\n'));
    const code = node.getChildren('CodeText');
    const text = (code.length > 0 ? code : [node]).map((each) => slice(each.from, each.to)).join('');
    return code.length > 0 ? { html: `<pre><code>${escaped(text)}</code></pre>`, text } : within('p', said(text));
  };
  const blocks = (nodes: readonly SyntaxNode[]): Copy => joined(nodes.filter((node) => !SIGN.test(node.name) && isIn(node)).map(block), '\n\n');

  if (isWhole) return blocks(childrenOf(syntaxTree(state).topNode));
  return inline(leafAt(state, from) as SyntaxNode);
};

/** What holds the words at a place. */
const leafAt = (state: EditorState, at: number): SyntaxNode | null => {
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(at, 1);
  while (node !== null && !LEAF.test(node.name)) node = node.parent;
  return node;
};

/** The choice as Markdown: a look or a link it cuts through is whole in it, with the space at its edge outside. */
const markdownOf = (state: EditorState, from: number, to: number): string => {
  let [before, after] = ['', ''];
  const tree = syntaxTree(state);
  const has = (node: SyntaxNode): boolean => LOOK[node.name] !== undefined || node.name === 'Link';
  const marks = (node: SyntaxNode): SyntaxNode[] => childrenOf(node).filter(({ name }) => /Mark$/.test(name));
  for (let node: SyntaxNode | null = tree.resolveInner(from, 1); node !== null; node = node.parent) if (has(node) && node.from < from) before = state.sliceDoc(node.from, marks(node)[0].to) + before;
  for (let node: SyntaxNode | null = tree.resolveInner(to, -1); node !== null; node = node.parent) if (has(node) && node.to > to) after += state.sliceDoc(marks(node)[1].from, node.to);
  const [, space, words, end] = /^([ \t]*)([^]*?)([ \t]*)$/.exec(state.sliceDoc(from, to))!;
  return words === '' ? space + end : before === '' && after === '' ? space + words + end : space + before + words + after + end;
};

/** `past`: the place on the other side of the signs beside one. `wordsOf`: where the words of a line begin. */
export const copied = (past: (state: EditorState, at: number, forward: boolean) => number, wordsOf: (state: EditorState, at: number) => number, sumOf: Given['sumOf']): Extension => {
  const copy = (event: ClipboardEvent, view: EditorView): boolean => {
    const { state } = view;
    const { main, ranges } = state.selection;
    const data = event.clipboardData;
    /** Code and the front matter are plain text, and with nothing chosen the editor's own copy takes the line. */
    if (data === null || main.empty || ranges.length > 1 || main.from < frontAt(state) || (isRaw(state, main.from) && isRaw(state, main.to))) return false;
    const [from, to] = [past(state, main.from, true), past(state, main.to, false)];
    if (from >= to) return false;
    const leaf = leafAt(state, from);
    const isWhole = leaf === null || to > leaf.to;
    const line = state.doc.lineAt(from);
    /** Of more than one block the first is with its sign, where the choice has its first word. */
    const sign = isWhole && main.from <= wordsOf(state, line.from) ? state.sliceDoc(line.from, wordsOf(state, line.from)) : '';
    const { html, text } = copyOf(state, from, to, isWhole);
    data.clearData();
    data.setData('text/plain', text);
    data.setData('text/html', within(isWhole ? 'div' : 'span', { html, text }, ` data-vera-markdown="${escaped(`${sumOf(text)} ${sign}${markdownOf(state, from, to)}`)}"`).html);
    event.preventDefault();
    if (event.type === 'cut' && !state.readOnly) view.dispatch({ changes: { from: main.from, to: main.to }, scrollIntoView: true, userEvent: 'delete.cut' });
    return true;
  };
  return Prec.high(EditorView.domEventHandlers({ copy, cut: copy }));
};
