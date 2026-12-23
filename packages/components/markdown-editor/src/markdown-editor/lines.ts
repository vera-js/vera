/** **What a line of Markdown starts with**, and where the code fences are. Pure: text in, positions out. */

export const startOf = (text: string, at: number): number => (at === 0 ? 0 : text.lastIndexOf('\n', at - 1) + 1);
export const endOf = (text: string, at: number): number => {
  const end = text.indexOf('\n', at);
  return end < 0 ? text.length : end;
};

/** What a list's line is. */
export type ListKind = 'bullets' | 'numbers' | 'tasks';

/** A line's parts, as positions in the text: the quote's marks, then the indent and the item's mark, then a heading's, then the words. */
export type Line = {
  from: number;
  to: number;
  /** After the quote's marks; `from` with none. */
  quoted: number;
  list: ListKind | null;
  /** The item's mark with the space after it, its box included; both at the indent's end with none. */
  mark: [from: number, to: number];
  /** `-`, `12.` and so on, with no space and no box. */
  sign: string;
  heading: number;
  words: number;
  /** The end of the line of `===` or `---` that makes it a heading; `to` with none. */
  under: number;
};

const QUOTE = /^ {0,3}>(?: ?>)* ?/;
/** `***`, `- - -`: a divider, though it starts as an item does. */
const DIVIDER = /^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
/** With the space after the sign: "2026." at a line's end is words. */
const ITEM = /^([ \t]*)([-*+]|\d{1,9}[.)])[ \t]+(\[[ xX]\](?:[ \t]+|$))?/;
const HEADING = /^[ \t]*(#{1,6})(?:[ \t]+|$)/;
const UNDERLINE = /^ {0,3}(=+|-+)[ \t]*$/;
/** `---` on the text's first line, a `key:` or a comment after it, to the next `---` or `...`. */
const FRONT = /^---[ \t]*\n(?:[^\n:]+:|#)[^]*?\n(?:---|\.\.\.)[ \t]*(?=\n|$)/;
/** Where the front matter ends; 0 with none. It is no Markdown: its closing `---` underlines nothing. */
export const frontOf = (text: string): number => FRONT.exec(text)?.[0].length ?? 0;
const depthOf = (quote: string): number => quote.replace(/[^>]/g, '').length;

export const lineAt = (text: string, at: number): Line => {
  const [from, to] = [startOf(text, at), endOf(text, at)];
  const quoted = from + (QUOTE.exec(text.slice(from, to))?.[0].length ?? 0);
  const rest = text.slice(quoted, to);
  const item = DIVIDER.test(rest) ? null : ITEM.exec(rest);
  const indent = quoted + (item?.[1].length ?? /^[ \t]*/.exec(rest)![0].length);
  const mark: [number, number] = [indent, item === null ? indent : quoted + item[0].length];
  const heading = HEADING.exec(text.slice(item === null ? quoted : mark[1], to));
  let [level, under] = [heading?.[1].length ?? 0, to];
  /**
   * Words on a line of their own, with the underline in the same quote: under an item, `---` is a divider. Of a heading of more lines only the last is
   * told as one.
   */
  if (heading === null && item === null && to < text.length && /^ {0,3}[^\s]/.test(rest) && !DIVIDER.test(rest) && !UNDERLINE.test(rest)) {
    const end = endOf(text, to + 1);
    const next = text.slice(to + 1, end);
    const quote = QUOTE.exec(next)?.[0] ?? '';
    const line = depthOf(quote) === depthOf(text.slice(from, quoted)) ? UNDERLINE.exec(next.slice(quote.length)) : null;
    if (line !== null && end > frontOf(text)) [level, under] = [line[1][0] === '=' ? 1 : 2, end];
  }
  return {
    from,
    to,
    quoted,
    list: item === null ? null : item[3] !== undefined ? 'tasks' : /\d/.test(item[2]) ? 'numbers' : 'bullets',
    mark,
    sign: item?.[2] ?? '',
    heading: level,
    words: (item === null && heading !== null ? quoted : mark[1]) + (heading?.[0].length ?? 0),
    under,
  };
};

/** Every line the selection touches; one it only reaches the start of is not touched. */
export const linesOf = (text: string, from: number, to: number): Line[] => {
  const lines = [lineAt(text, from)];
  const end = to > from && startOf(text, to) === to ? to - 1 : to;
  for (let last = lines[0]; last.to < end; lines.push(last)) last = lineAt(text, last.to + 1);
  return lines;
};

/** The fenced code blocks, from the opening fence's line start to the closing one's end; an open one runs to the end of the text. */
export const fencesOf = (text: string): [from: number, to: number][] => {
  const found: [number, number][] = [];
  if (!text.includes('```') && !text.includes('~~~')) return found;
  let open: { from: number; sign: string; space: number } | null = null;
  /** One way to match each space: a line of many quote marks is read once. So the quote's own space is counted to the next part. */
  for (const line of text.matchAll(/^(?: {0,4}>)*( *)(`{3,}|~{3,})(.*)$/gm)) {
    const [, { length: space }, sign, info] = line;
    if (open === null) {
      /** Backticks after it make it inline code. */
      if (sign[0] !== '`' || !info.includes('`')) open = { from: line.index, sign, space };
      /** One set in by four more than the fence it stands in is a line of its code. */
    } else if (space < open.space + 4 && sign[0] === open.sign[0] && sign.length >= open.sign.length && info.trim() === '') {
      found.push([open.from, line.index + line[0].length]);
      open = null;
    }
  }
  if (open !== null) found.push([open.from, text.length]);
  return found;
};
