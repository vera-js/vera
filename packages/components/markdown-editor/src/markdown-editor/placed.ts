/** **Where pasted Markdown goes.** Pure: text in, one change out. */
import { lineAt } from './lines.js';
import type { MarkdownChange, MarkdownState } from '../types.js';

const BLOCK = /^(?:#{1,6} |>|- |\d{1,9}\. |\||`{3}|---$)/;
export const isBlocks = (markdown: string): boolean => markdown.includes('\n') || BLOCK.test(markdown);

/** Words into the line, blocks with an empty line around them, and in a quote or an item behind its signs. `joins`: a paragraph at either end goes on in the words beside it. */
export const placed = ({ text, from, to }: MarkdownState, markdown: string, joins = false): MarkdownChange => {
  const line = lineAt(text, from);
  const at = (insert: string, start = from): MarkdownChange => ({ from: start, to, insert, select: [start + insert.length, start + insert.length] });
  if (!isBlocks(markdown)) return at(markdown);
  const quote = text.slice(line.from, line.quoted);
  const empty = text.slice(line.mark[1], Math.max(line.mark[1], from)).trim() === '';
  /** An empty item that gets a list is that list's place. */
  const own = line.list !== null && empty && from >= line.mark[0] && /^(?:- |\d{1,9}\. )/.test(markdown);
  const indent = ' '.repeat(line.mark[0] - line.quoted + (line.list === null || own ? 0 : line.sign.length + 1));
  const above = line.from > 0 && line.list === null ? lineAt(text, line.from - 1) : null;
  const lead = joins && !BLOCK.test(markdown) ? '' : !empty ? '\n\n' : above !== null && above.mark[0] < above.to ? '\n' : '';
  const rest = text.slice(to, lineAt(text, to).to).trim() !== '';
  const next = to < text.length && !rest && /[^\s]/.test(text.slice(lineAt(text, to).to + 1).split('\n', 1)[0]!);
  const last = markdown.split('\n\n').pop() as string;
  const tail = rest ? (joins && !BLOCK.test(last) && !/^\s/.test(last) ? '' : '\n\n') : next ? '\n' : '';
  const insert = `${lead}${markdown}${tail}`.replace(/\n(?=([^\n]?))/g, (_, more: string) => `\n${more === '' ? quote.trimEnd() : quote + indent}`);
  return at(insert, own ? line.mark[0] : from);
};
