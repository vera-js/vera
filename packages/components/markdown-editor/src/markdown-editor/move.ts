/**
 * **A block one place up or down.** What moves is the block the caret is in: a list item with everything under it, a paragraph, a heading, a table, a
 * fence, a quote. It changes places with its neighbor in the same list, item or quote, and the blank lines between stay where they are. Pure: text in,
 * one replacement out.
 */
import { moved } from './commands.js';
import type { Edit, MarkdownChange, MarkdownState } from './commands.js';
import { endOf, fencesOf, frontOf, lineAt, startOf } from './lines.js';

type Kind = 'blank' | 'quote' | 'item' | 'heading' | 'divider' | 'fence' | 'words';
/** A line as one inside `level` quotes sees it; a whole fence is one. */
type Row = { from: number; to: number; at: number; indent: number; kind: Kind; sign: string };
type Block = { head: Row; end: Row };

const ITEM = /^([-*+]|\d{1,9}[.)])(?:[ \t]|$)/;
const DIVIDER = /^([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const CLOSED = /\n[ \t>]*(?:`{3,}|~{3,})[ \t]*$/;

/** Past the marks of `level` quotes, or -1 where the line is in fewer. */
const within = (text: string, from: number, to: number, level: number): number => {
  let at = from;
  for (let left = level; left > 0; left--) {
    const mark = /^[ \t]*> ?/.exec(text.slice(at, to));
    if (mark === null) return -1;
    at += mark[0].length;
  }
  return at;
};
const columnsOf = (space: string): number => {
  let columns = 0;
  for (const letter of space) columns += letter === '\t' ? 4 - (columns % 4) : 1;
  return columns;
};

/** The rows of a text inside `level` quotes, and the blocks they make. */
const readerOf = (text: string, level: number) => {
  const fences = fencesOf(text);
  const front = frontOf(text);
  const rowAt = (place: number): Row | null => {
    if (place < 0 || place > text.length || (front > 0 && place <= front)) return null;
    const fence = fences.find(([from, to]) => place >= from && place <= to);
    const [from, end] = fence ?? [startOf(text, place), endOf(text, place)];
    const line = endOf(text, from);
    const at = within(text, from, line, level);
    if (at < 0) return null;
    const rest = text.slice(at, line);
    const words = rest.trimStart();
    const kind: Kind =
      words === '' ? 'blank' : words[0] === '>' ? 'quote' : fence !== undefined ? 'fence' : DIVIDER.test(words) ? 'divider' : ITEM.test(words) ? 'item' : /^#{1,6}(?:[ \t]|$)/.test(words) ? 'heading' : 'words';
    return { from, to: end, at, indent: columnsOf(rest.slice(0, rest.length - words.length)), kind, sign: kind === 'item' ? (ITEM.exec(words) as RegExpExecArray)[1] : '' };
  };
  const above = (row: Row): Row | null => rowAt(row.from - 1);
  const below = (row: Row): Row | null => (row.to >= text.length ? null : rowAt(row.to + 1));
  const full = (row: Row | null, step: (from: Row) => Row | null): Row | null => {
    let at = row;
    while (at?.kind === 'blank') at = step(at);
    return at;
  };
  /** `---` right under words makes them a heading. */
  const underlines = (row: Row, words: Row | null): boolean => words?.kind === 'words' && /^-+[ \t]*$/.test(text.slice(row.at, row.to).trimStart());

  const blockFrom = (head: Row): Block => {
    let end = head;
    let gap = false;
    for (let row = below(head); row !== null && OPEN.test(head.kind); row = below(row)) {
      if (row.kind === 'blank') {
        if (head.kind !== 'item') break;
        gap = true;
        continue;
      }
      /** Words right under an item's or a quote's words go on with them, wherever they begin; under a heading or a divider in it they do not. */
      const goesOn = !gap && ((row.kind === 'words' && OPEN.test(end.kind)) || (head.kind === 'quote' && row.kind === 'quote'));
      const underline = head.kind === 'words' && underlines(row, end);
      if (!goesOn && !underline && !(head.kind === 'item' && row.indent > head.indent)) break;
      end = row;
      gap = false;
      if (underline) break;
    }
    return { head, end };
  };
  const blockOf = (row: Row): Block => {
    let head = row;
    for (let up = above(head); up !== null && up.kind !== 'blank'; up = above(head)) {
      if (head.kind === 'quote' && up.kind === 'words') {
        /** Words that go on with a quote, between its lines. */
        let top: Row | null = up;
        while (top?.kind === 'words') top = above(top);
        if (top?.kind !== 'quote') break;
        head = top;
        continue;
      }
      const part = head.kind === 'words' || underlines(head, up) ? OPEN.test(up.kind) : head.kind === 'quote' && up.kind === 'quote';
      if (!part) break;
      head = up;
      if (up.kind === 'item') break;
    }
    return blockFrom(head);
  };
  const next = ({ head, end }: Block): Block | null => {
    const row = full(below(end), below);
    return row === null || row.indent < head.indent ? null : blockFrom(row);
  };
  const previous = ({ head }: Block): Block | null => {
    const last = full(above(head), above);
    let block = last && blockOf(last);
    while (block !== null && block.head.indent > head.indent) {
      const row = full(above(block.head), above);
      block = row && blockOf(row);
    }
    return block === null || last === null || block.head.indent < head.indent || block.end.to < last.to ? null : block;
  };
  return { rowAt, above, below, blockOf, next, previous };
};

/** What words on the next line would go on with. */
const OPEN = /^(?:item|quote|words)$/;
/** Whether `under` stays what it is on the line right after `over`: words would go on with it, a divider underline it, and a list from 2 on begins only after a blank line. */
const parts = (over: Row, under: Row): boolean => {
  if (!OPEN.test(over.kind)) return true;
  if (under.kind !== 'item') return under.kind !== 'words' && under.kind !== 'divider';
  return !/^\d/.test(under.sign) || parseInt(under.sign, 10) === 1 || (/^\d/.test(over.sign) && over.indent === under.indent && over.sign.slice(-1) === under.sign.slice(-1));
};

/** A block that is no item of it goes past the whole list and not into it. */
const listOf = (block: Block, step: (block: Block) => Block | null): Block => {
  let found = block;
  for (let other = step(found); other !== null; other = step(found)) {
    if (other.head.kind !== 'item' || other.head.indent !== block.head.indent || other.head.sign.slice(-1) !== block.head.sign.slice(-1)) break;
    found = other.head.from < found.head.from ? { head: other.head, end: found.end } : { head: found.head, end: other.end };
  }
  return found;
};
const isNumber = ({ head }: Block): boolean => /^\d/.test(head.sign);

/** An item gets the number of its new place, and its lines the indent that number needs. */
const numbered = (text: string, { head, end }: Block, sign: string, level: number): Edit[] => {
  if (head.sign === sign) return [];
  const mark = text.indexOf(head.sign, head.at);
  const edits: Edit[] = [{ from: mark, to: mark + head.sign.length, insert: sign }];
  const wider = sign.length - head.sign.length;
  const content = head.indent + head.sign.length + 1;
  for (let from = endOf(text, head.from) + 1; wider !== 0 && from <= end.to; from = endOf(text, from) + 1) {
    const to = endOf(text, from);
    const at = within(text, from, to, level);
    const space = at < 0 ? '' : (/^[ \t]*/.exec(text.slice(at, to)) as RegExpExecArray)[0];
    /** Not one that only goes on with the words above it, nor an indent of tabs. */
    if (at < 0 || at + space.length === to || columnsOf(space) < content || space.includes('\t')) continue;
    edits.push(wider > 0 ? { from: at, to: at, insert: ' '.repeat(wider) } : { from: at, to: at - wider, insert: '' });
  }
  return edits;
};
const edited = (text: string, from: number, to: number, edits: readonly Edit[]): string => {
  let out = '';
  let at = from;
  for (const edit of edits) {
    out += text.slice(at, edit.from) + edit.insert;
    at = edit.to;
  }
  return out + text.slice(at, to);
};

/** The block, or the blocks the selection touches, one place up or down. Null at the first or the last place, on an empty line, and where they are of different lists. */
export const movedBlock = ({ text, from, to }: MarkdownState, up: boolean): MarkdownChange | null => {
  const start = lineAt(text, from);
  const last = to > from && startOf(text, to) === to ? to - 1 : to;
  for (let level = text.slice(start.from, start.quoted).replace(/[^>]/g, '').length; level >= 0; level--) {
    const { rowAt, above, below, blockOf, next, previous } = readerOf(text, level);
    const row = rowAt(from);
    if (row === null || row.kind === 'blank') return null;
    const blocks = [blockOf(row)];
    for (let block: Block | null = blocks[0]; block.end.to < last; blocks.push(block)) {
      block = next(block);
      if (block === null) return null;
    }
    const [first, end] = [blocks[0], blocks[blocks.length - 1]];
    const step = up ? previous : next;
    const near = step(up ? first : end);
    if (near === null) {
      /** All there is in its quote: then the quote moves. */
      if (level > 0 && (up ? next(end) : previous(first)) === null) continue;
      return null;
    }
    const other = near.head.kind === 'item' && blocks.some(({ head }) => head.sign.slice(-1) !== near.head.sign.slice(-1)) ? listOf(near, step) : near;
    /** Whatever the lines are: a text is never written twice. */
    if (up ? other.end.to >= first.head.from : other.head.from <= end.end.to) return null;
    /** A fence that nothing closes would take in what comes after it. */
    if ([...blocks, other].some(({ head }) => head.kind === 'fence' && !CLOSED.test(text.slice(head.from, head.to)))) return null;

    const before = up ? [other, ...blocks] : [...blocks, other];
    const signs = before.every(isNumber) ? before.map(({ head }) => head.sign) : null;
    const signsOf = (shift: number, list: readonly Block[]): Edit[] => (signs === null ? [] : list.flatMap((block, index) => numbered(text, block, signs[shift + index], level)));
    const own = signsOf(up ? 0 : 1, blocks);
    const mine = edited(text, first.head.from, end.end.to, own);
    const theirs = edited(text, other.head.from, other.end.to, signsOf(up ? blocks.length : 0, [other]));

    const [begins, stops] = up ? [other.head.from, end.end.to] : [first.head.from, other.end.to];
    const [over, under] = up ? [other, first] : [end, other];
    const [nowOver, nowUnder] = up ? [end, other] : [other, first];
    const blank = `${text.slice(first.head.from, first.head.at).trimEnd()}\n`;
    /** A blank line only where one line right after another would now be read as part of it, and was not before. */
    const joint = (a: Row, b: Row, wasA: Row, wasB: Row): string => (!parts(a, b) && parts(wasA, wasB) ? blank : '');
    const beside = (row: Row | null): row is Row => row !== null && row.kind !== 'blank';
    const gap = text.slice(over.end.to, under.head.from);
    const middle = gap === '\n' ? gap + joint(nowOver.head, nowUnder.head, over.head, under.head) : gap;
    const [line, bottom] = [above(before[0].head), below(before[before.length - 1].end)];
    /** The item its last line is of, and not that line. */
    const top = beside(line) ? (previous(before[0])?.head ?? line) : null;
    const [newTop, newBottom] = up ? [first, other] : [other, end];
    const lead = top !== null ? joint(top, newTop.head, top, before[0].head) : '';
    /** Before the line break that stands there. */
    const tail = beside(bottom) && joint(newBottom.head, bottom, before[before.length - 1].head, bottom) !== '' ? `\n${blank.slice(0, -1)}` : '';

    const insert = `${lead}${up ? mine : theirs}${middle}${up ? theirs : mine}${tail}`;
    if (insert === text.slice(begins, stops)) return null;
    const shift = begins + lead.length + (up ? 0 : theirs.length + middle.length) - first.head.from;
    const place = (at: number): number => moved(own, Math.max(first.head.from, Math.min(at, end.end.to)), true) + shift;
    return { from: begins, to: stops, insert, select: [place(from), place(to)] };
  }
  return null;
};
