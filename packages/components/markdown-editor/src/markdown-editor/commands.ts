/**
 * **The commands: what a press makes of a text and its selection.** Each is a pure function that returns one replacement and
 * where the selection is after it, or null where it has nothing to do. None knows what shows the text.
 */
import { isOpenable, shownAs, written } from './address.js';
import { spansOf } from './inline.js';
import { depthOf, endOf, fencesOf, frontOf, lineAt, linesOf, startOf } from './lines.js';
import type { Edit, InlineKind, Line, ListKind, MarkdownChange, MarkdownMarks, MarkdownState, Span } from '../types.js';

/** Where `at` is after the edits; an insertion right at it is before it where `after` is true. */
export const moved = (edits: Edit[], at: number, after: boolean): number => {
  let shift = 0;
  for (const { from, to, insert } of edits) {
    if (from > at || (from === at && (to > at || (to === at && !after)))) break;
    if (to > at) return from + shift + insert.length;
    shift += insert.length - (to - from);
  }
  return at + shift;
};

/** The edits as one replacement, so undo takes them back in one step. Null with none. */
const joined = (text: string, edits: Edit[], select: [number, number]): MarkdownChange | null => {
  const real = edits.filter((edit) => text.slice(edit.from, edit.to) !== edit.insert);
  if (real.length === 0) return null;
  const from = real[0].from;
  let at = from;
  let insert = '';
  for (const edit of real) {
    insert += text.slice(at, edit.from) + edit.insert;
    at = edit.to;
  }
  return { from, to: at, insert, select };
};

const inside = (ranges: [number, number][], at: number): [number, number] | undefined => ranges.find(([from, to]) => at >= from && at <= to);

const WORD = /[\p{L}\p{N}\p{M}'’]/u;

/** The word around `at` on its line, or nothing. By code unit: a letter outside the basic plane ends it. */
const wordAt = (text: string, at: number, line: Line): [number, number] => {
  let [from, to] = [at, at];
  while (from > line.words && WORD.test(text[from - 1])) from--;
  while (to < line.to && WORD.test(text[to])) to++;
  return [from, to];
};

/** What each touched line has of the selection, with no white space at its ends and not one of its own marks. */
const partsOf = ({ text, from, to }: MarkdownState): [line: Line, from: number, to: number][] => {
  const parts: [Line, number, number][] = [];
  for (const line of linesOf(text, from, to)) {
    let [a, b] = [Math.max(from, line.words), Math.min(to, line.to)];
    while (a < b && /\s/.test(text[a])) a++;
    while (b > a && /\s/.test(text[b - 1])) b--;
    if (a < b) parts.push([line, a, b]);
  }
  return parts;
};

/** The span of `kind` that holds `a` to `b`, its marks counted as held. */
const holding = (spans: Span[], kind: InlineKind, a: number, b: number): Span | undefined =>
  spans.find((span) => span.kind === kind && span.open[0] <= a && span.close[1] >= b);

const drop = ([from, to]: [number, number]): Edit => ({ from, to, insert: '' });
/** Inline code on one line; a fenced block around several, or off again. */
const code = (state: MarkdownState): MarkdownChange | null => {
  const { text, from, to } = state;
  const fence = inside(fencesOf(text), from);
  if (fence !== undefined) {
    const [start, end] = fence;
    const first = Math.min(endOf(text, start) + 1, text.length);
    const last = startOf(text, end);
    const edits = [drop([start, first])];
    /** An open one has no closing line. */
    if (last >= first && /^[ >]*(`{3,}|~{3,})\s*$/.test(text.slice(last, end))) edits.push(drop([Math.max(first, last - 1), end]));
    return joined(text, edits, [moved(edits, from, true), moved(edits, Math.min(to, end), true)]);
  }
  const lines = linesOf(text, from, to);
  const [top, bottom] = [lines[0].from, lines[lines.length - 1].to];
  if (lines.length > 1) {
    const longest = Math.max(2, ...(text.slice(top, bottom).match(/`+/g) ?? []).map((run) => run.length));
    const sign = '`'.repeat(longest + 1);
    const edits = [
      { from: top, to: top, insert: `${sign}\n` },
      { from: bottom, to: bottom, insert: `\n${sign}` },
    ];
    return joined(text, edits, [moved(edits, from, true), moved(edits, Math.min(to, bottom), false)]);
  }
  const line = lines[0];
  const [a, b] = partsOf(state)[0]?.slice(1) as [number, number] | undefined ?? (from === to ? wordAt(text, Math.max(from, line.words), line) : [from, from]);
  const span = holding(spansOf(text, line.words, line.to), 'code', a, b);
  if (span !== undefined) {
    const edits = [drop(span.open), drop(span.close)];
    return joined(text, edits, [moved(edits, from, true), moved(edits, to, true)]);
  }
  if (a === b) {
    if (text[a - 1] === '`' && text[a] === '`') return { from: a - 1, to: a + 1, insert: '', select: [a - 1, a - 1] };
    return { from: a, to: a, insert: '``', select: [a + 1, a + 1] };
  }
  const words = text.slice(a, b);
  const sign = '`'.repeat(1 + Math.max(0, ...(words.match(/`+/g) ?? []).map((run) => run.length)));
  const pad = words.startsWith('`') || words.endsWith('`') ? ' ' : '';
  const edits = [
    { from: a, to: a, insert: sign + pad },
    { from: b, to: b, insert: pad + sign },
  ];
  if (from === to) {
    const at = moved(edits, from, b !== from);
    return joined(text, edits, [at, at]);
  }
  return joined(text, edits, [moved(edits, a, true), moved(edits, b, false)]);
};

const ADDRESS = /^(?:https?:\/\/|mailto:)\S+$/i;

/** With an address as its value, the link at the caret goes there from now on, or the words become a link to it. With none it is on or off. */
const link = (state: MarkdownState, value = ''): MarkdownChange | null => {
  const { text, from, to } = state;
  const address = value.trim();
  if (address.includes('\n') || !isOpenable(address)) return null;
  const line = lineAt(text, from);
  if (to > line.to) return null;
  const at = Math.max(from, line.words);
  const span = holding(spansOf(text, line.words, line.to), 'link', at, Math.max(at, to));
  if (span !== undefined) {
    const [end] = span.close;
    /** What follows the address, a title, stays. */
    const edits = address === '' ? [drop(span.open), drop(span.close)] : [{ from: end + 2, to: end + 2 + /^(?:<[^<>\n]*>|[^\s()]*(?:\([^\s()]*\)[^\s()]*)*)/.exec(text.slice(end + 2, span.close[1] - 1))![0].length, insert: written(address) }];
    return joined(text, edits, [moved(edits, from, true), moved(edits, to, true)]);
  }
  const [a, b] = partsOf(state)[0]?.slice(1) as [number, number] | undefined ?? (from === to ? wordAt(text, at, line) : [at, at]);
  const words = text.slice(a, b);
  if (address !== '') {
    const shown = words === '' ? shownAs(address) : words;
    return { from: a, to: b, insert: `[${shown}](${written(address)})`, select: from === to && words !== '' ? [from + 1, from + 1] : [a + 1, a + 1 + shown.length] };
  }
  if (words === '') return { from: a, to: a, insert: '[](url)', select: [a + 1, a + 1] };
  if (ADDRESS.test(words)) return { from: a, to: b, insert: `[](${written(words)})`, select: [a + 1, a + 1] };
  return { from: a, to: b, insert: `[${words}](url)`, select: [a + words.length + 3, a + words.length + 6] };
};

/** An address pasted over words on one line makes them its link; anything else is the paste's own. */
export const pastedLink = (state: MarkdownState, pasted: string): MarkdownChange | null => {
  const { text, from, to } = state;
  const address = pasted.trim();
  const words = text.slice(from, to);
  if (words.trim() === '' || words.includes('\n') || /[[\]]/.test(words) || ADDRESS.test(words.trim()) || !ADDRESS.test(address) || inside(fencesOf(text), from) !== undefined) return null;
  const line = lineAt(text, from);
  const spans = spansOf(text, line.words, line.to);
  if (from < line.words || holding(spans, 'code', from, to) !== undefined || holding(spans, 'link', from, to) !== undefined) return null;
  const insert = `[${words}](${written(address)})`;
  return { from, to, insert, select: [from + insert.length, from + insert.length] };
};

/** The lines' edits as one change. The selection stays on the same words, after what is put in front of them. */
const onLines = ({ text, from, to }: MarkdownState, edits: Edit[]): MarkdownChange | null => {
  const start = moved(edits, from, true);
  return joined(text, edits, [start, from === to ? start : Math.max(start, moved(edits, to, true))]);
};

/** The lines the selection touches, without the front matter's: a sign there breaks the file. */
const bodyOf = ({ text, from, to }: MarkdownState): Line[] => {
  const front = frontOf(text);
  return linesOf(text, from, to).filter((line) => front === 0 || line.from > front);
};

/** The lines with words; the first where none has any, so an empty line can be started. */
const worded = (state: MarkdownState): Line[] => {
  const lines = bodyOf(state);
  const full = lines.filter((line) => line.mark[0] < line.to);
  return full.length === 0 ? lines.slice(0, 1) : full;
};

const list = (state: MarkdownState, kind: ListKind): MarkdownChange | null => {
  const lines = worded(state);
  const off = lines.every((line) => line.list === kind);
  return onLines(
    state,
    lines.flatMap(({ list: has, mark: [from, to] }, index) =>
      /** One that is one already stays, or a task done would be one to do. Numbers are counted again. */
      !off && has === kind && kind !== 'numbers' ? [] : { from, to, insert: off ? '' : kind === 'bullets' ? '- ' : kind === 'tasks' ? '- [ ] ' : `${index + 1}. ` },
    ),
  );
};

/** Ticks the tasks the selection touches, or takes the ticks off where all have one. */
const tick = (state: MarkdownState): MarkdownChange | null => {
  const boxes = bodyOf(state).filter((line) => line.list === 'tasks').map((line) => state.text.indexOf('[', line.mark[0] + line.sign.length) + 1);
  const off = boxes.every((at) => state.text[at] !== ' ');
  return onLines(state, boxes.map((at) => ({ from: at, to: at + 1, insert: off ? ' ' : state.text[at] === ' ' ? 'x' : state.text[at] })));
};

const quote = (state: MarkdownState): MarkdownChange | null => {
  const lines = bodyOf(state);
  const off = lines.every((line) => line.quoted > line.from);
  /** Blank lines between are quoted too, or the quote would end there. */
  return onLines(
    state,
    lines.map(({ from, to }) => (off ? { from, to: from + /^ {0,3}> ?/.exec(state.text.slice(from, to))![0].length, insert: '' } : { from, to: from, insert: '> ' })),
  );
};

/** `level` 0 is plain text; the level a line has already goes back to plain text. */
const heading = (state: MarkdownState, level: number): MarkdownChange | null => {
  const coded = inside(fencesOf(state.text), state.from) !== undefined;
  const lines: Line[] = [];
  for (const line of worded(state)) {
    /** An underline is its heading's, pressed on or selected with it. */
    const above = coded || line.from === 0 ? line : lineAt(state.text, line.from - 1);
    const own = above.under === line.to ? above : line;
    if (lines[lines.length - 1]?.from !== own.from) lines.push(own);
  }
  const to = lines.every((line) => line.heading === level) ? 0 : level;
  return onLines(
    state,
    lines.flatMap((line) => {
      const underlined = line.under > line.to;
      const start = line.heading === 0 || underlined ? line.words : startOfHeading(state.text, line);
      const sign = { from: start, to: line.words, insert: to === 0 ? '' : `${'#'.repeat(to)} ` };
      return underlined && !coded ? [sign, drop([line.to, line.under])] : sign;
    }),
  );
};
const startOfHeading = (text: string, line: Line): number => text.indexOf('#', line.list === null ? line.quoted : line.mark[1]);

/** List lines one level in or out, by their own mark's width; in a code fence, any line by two spaces. */
const indent = (state: MarkdownState, inward: boolean): MarkdownChange | null => {
  const { text, from } = state;
  const coded = inside(fencesOf(text), from) !== undefined;
  const edits: Edit[] = [];
  for (const line of linesOf(text, from, state.to)) {
    if (!coded && line.list === null) continue;
    const width = coded ? 2 : line.sign.length + 1;
    if (inward) edits.push({ from: line.quoted, to: line.quoted, insert: ' '.repeat(width) });
    else edits.push(drop([line.quoted, line.quoted + (/^\t/.test(text.slice(line.quoted, line.to)) ? 1 : Math.min(width, /^ */.exec(text.slice(line.quoted, line.to))![0].length))]));
  }
  return onLines(state, edits);
};

/** `block` after the last line the selection touches, with the blank line that keeps it from being part of the line above. */
const after = ({ text, from, to }: MarkdownState, block: string): MarkdownChange => {
  const lines = linesOf(text, from, to);
  const last = lines[lines.length - 1];
  const empty = text.slice(last.from, last.to).trim() === '';
  const above = last.from > 0 && text.slice(startOf(text, last.from - 1), last.from - 1).trim() !== '';
  const insert = `${empty ? (above ? '\n' : '') : '\n\n'}${block}\n`;
  const at = last.to + insert.length;
  return { from: last.to, to: last.to, insert, select: [at, at] };
};

const divider = (state: MarkdownState): MarkdownChange => after(state, '---');

/** An empty table with the caret in its first cell. `value` is how many columns it has, 2 without one and 20 at the most. */
const table = (state: MarkdownState, value?: string): MarkdownChange => {
  const columns = Math.min(Math.max(parseInt(value ?? '2', 10) || 2, 1), 20);
  const row = (cell: string): string => `|${` ${cell} |`.repeat(columns)}`;
  const block = [row('  '), row('---'), row('  ')].join('\n');
  const change = after(state, block);
  const at = change.from + change.insert.indexOf('|') + 2;
  return { ...change, select: [at, at] };
};

/** The mark of the item after `line`. */
const nextOf = ({ sign, list: kind }: Line): string => {
  const number = parseInt(sign, 10);
  return `${Number.isNaN(number) ? sign : `${number + 1}${sign.slice(-1)}`} ${kind === 'tasks' ? '[ ] ' : ''}`;
};

/** The item a nested one is in: the nearest above it that stands further out, with no plain line at the edge between. */
const outerOf = (text: string, line: Line): Line | null => {
  const depth = line.mark[0] - line.quoted;
  for (let at = line.from; depth > 0 && at > 0; ) {
    const above = lineAt(text, at - 1);
    const own = above.mark[0] - above.quoted;
    if (above.list !== null && own < depth) return above;
    if (above.list === null && own === 0 && above.words < above.to) return null;
    at = above.from;
  }
  return null;
};

/** What cannot begin right under words: a number other than 1 is read as one of them, and an underline makes them a heading. */
const JOINS = /^[ \t]*(?:(?!1[.)])\d+[.)][ \t]|[=-]+[ \t]*$)/;

/**
 * **What a line begins with, from `from` to `to`, taken off, so that its words are a paragraph of their own.** Words right under an item or in a quote's next line are read
 * into it, so an empty line comes between, with the signs of the quote they stay in. What hung under an item loses the item's width, and what stood in the same list its
 * indent: four spaces under a paragraph are code.
 */
export const freed = (text: string, from: number, to: number): Edit[] => {
  const line = lineAt(text, from);
  const quote = text.slice(line.from, Math.min(line.quoted, from));
  const depth = depthOf(quote);
  const blank = `${quote.trimEnd()}\n`;
  const edits: Edit[] = [drop([from, to])];
  if (line.from > 0 && text.slice(line.from + quote.length, from).trim() === '') {
    const above = lineAt(text, line.from - 1);
    const its = depthOf(text.slice(above.from, above.quoted));
    /** One that is there already is the quote's no more. */
    if (text.slice(above.quoted, above.to).trim() === '') {
      if (its > depth) edits.unshift({ from: above.from, to: above.to, insert: quote.trimEnd() });
    } else if (above.heading === 0 && its >= depth) edits.unshift({ from: line.from, to: line.from, insert: blank });
  }
  const { sign, mark: [own] } = lineAt(text.slice(from, to), 0);
  let width = sign === '' ? 0 : own + sign.length + 1;
  /** Whether the next line stands under words it was not in one list with. */
  let isMet = true;
  let wasEmpty = false;
  for (let at = line.to; at < text.length; ) {
    const { from: start, quoted, to: end } = lineAt(text, at + 1);
    if (depthOf(text.slice(start, quoted)) !== depth) break;
    const words = text.slice(quoted, end);
    const isEmpty = words.trim() === '';
    const inset = words.length - words.trimStart().length;
    /** Out of the item: from here on by no more than a line has, so that what is deeper stays deeper. */
    if (!isEmpty && inset < width && words[0] !== '\t') {
      width = Math.min(own, inset);
      isMet = !wasEmpty;
    }
    const space = words[0] === '\t' ? Math.min(width, 1) : width;
    if (isMet && JOINS.test(words.slice(space))) edits.push({ from: start, to: start, insert: blank });
    if (width === 0) break;
    [isMet, wasEmpty] = [false, isEmpty];
    if (!isEmpty) edits.push(drop([quoted, quoted + space]));
    at = end;
  }
  return edits;
};

/** Enter in an item or a quote: the next one, or on an empty one the end of it. Null: the browser's own line break. */
export const entered = ({ text, from, to }: MarkdownState): MarkdownChange | null => {
  const line = lineAt(text, from);
  if ((line.list === null && line.quoted === line.from) || from < line.mark[1] || inside(fencesOf(text), from) !== undefined) return null;
  if (from === to && text.slice(line.mark[1], line.to).trim() === '') {
    /** A nested one goes out to the item it is in. */
    const outer = line.list === null ? null : outerOf(text, line);
    if (outer !== null) {
      const insert = `${text.slice(outer.quoted, outer.mark[0])}${nextOf(outer)}`;
      return { from: line.quoted, to: line.to, insert, select: [line.quoted + insert.length, line.quoted + insert.length] };
    }
    /** The item's mark goes and the quote stays; a quote with nothing in it ends. */
    const start = line.list === null ? line.from : line.quoted;
    const edits = freed(text, start, line.to);
    const at = moved(edits, start, true);
    return joined(text, edits, [at, at]);
  }
  const insert = `\n${text.slice(line.from, line.mark[0])}${line.list === null ? '' : nextOf(line)}`;
  return { from, to, insert, select: [from + insert.length, from + insert.length] };
};

/** The commands by name; bold, italic and strikethrough are `emphasis.ts`'s, by the parser. */
export const COMMANDS = {
  code,
  link,
  heading: (state, value) => heading(state, Math.min(6, Math.max(0, value === undefined || value === '' ? 2 : Math.trunc(Number(value)) || 0))),
  bullets: (state) => list(state, 'bullets'),
  numbers: (state) => list(state, 'numbers'),
  tasks: (state) => list(state, 'tasks'),
  tick,
  quote,
  divider,
  table,
  indent: (state) => indent(state, true),
  outdent: (state) => indent(state, false),
} satisfies Record<string, (state: MarkdownState, value?: string) => MarkdownChange | null>;

/** A built-in command's name. */
export type MarkdownCommand = keyof typeof COMMANDS;

/** In a code fence the text is code: only these have a meaning there. */
const IN_CODE: ReadonlySet<string> = new Set(['code', 'indent', 'outdent']);

/** What `name` makes of the state, or null. */
export const formatted = (state: MarkdownState, name: MarkdownCommand, value?: string): MarkdownChange | null =>
  !IN_CODE.has(name) && inside(fencesOf(state.text), state.from) !== undefined ? null : COMMANDS[name](state, value);

/** A line longer than this has no marks read: it would be read again each frame. */
const LONG = 10000;

/** Read from the caret's line alone, and `fences`, which the caller may keep while the text is the same. */
export const marksAt = ({ text, from, to }: MarkdownState, fences: [number, number][]): MarkdownMarks => {
  if (inside(fences, from) !== undefined) return { heading: 0, on: new Set(['code']) };
  const line = lineAt(text, from);
  const on = new Set<string>();
  if (line.list !== null) on.add(line.list);
  if (line.list === 'tasks' && !/\[ \]\s*$/.test(text.slice(...line.mark))) on.add('tick');
  if (line.quoted > line.from) on.add('quote');
  if (line.heading > 0) on.add('heading');
  const [a, b] = [Math.max(from, line.words), Math.max(from, line.words, Math.min(to, line.to))];
  if (line.to - line.from < LONG) for (const span of spansOf(text, line.words, line.to)) if (span.open[0] <= a && span.close[1] >= b) on.add(span.kind);
  return { heading: line.heading, on };
};
