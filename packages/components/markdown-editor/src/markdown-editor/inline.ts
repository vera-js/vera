/** **What is styled on one line of Markdown**: the spans with their marks. Pure: text in, positions out. */

/** What a span is. */
export type InlineKind = 'bold' | 'italic' | 'strike' | 'code' | 'link';

/** A styled stretch: its two marks as `[from, to]`, and the words between them. */
export interface Span {
  kind: InlineKind;
  open: [from: number, to: number];
  close: [from: number, to: number];
}

/** A run of `*`, `_` or `~` that may open or close a span; `left` is how much of it no span has taken. */
interface Run {
  char: string;
  from: number;
  to: number;
  size: number;
  left: number;
  opens: boolean;
  closes: boolean;
}

const SPACE = /^\s?$/;
/** From `]` to the end of a link's address. */
const TAIL = /\]\((?:<[^<>\n]*>|[^\s()]*(?:\([^\s()]*\)[^\s()]*)*)(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'))?[ \t]*\)/y;
const PUNCTUATION = /[\p{P}\p{S}]/u;

const tailAt = (text: string, at: number): RegExpExecArray | null => {
  TAIL.lastIndex = at;
  return TAIL.exec(text);
};

/** CommonMark's flanking rules: what stands beside a run says whether it opens, closes, or both. */
const runAt = (text: string, from: number, end: number): Run => {
  const char = text[from];
  let to = from;
  while (to < end && text[to] === char) to++;
  const [before, after] = [text.slice(Math.max(0, from - 1), from).replace('\n', ''), to < end ? text[to] : ''];
  const [spaceBefore, spaceAfter] = [SPACE.test(before), SPACE.test(after)];
  const [markBefore, markAfter] = [PUNCTUATION.test(before), PUNCTUATION.test(after)];
  const left = !spaceAfter && (!markAfter || spaceBefore || markBefore);
  const right = !spaceBefore && (!markBefore || spaceAfter || markAfter);
  /** `_` inside a word is the word's own. */
  const whole = char === '_';
  const size = to - from;
  return { char, from, to, size, left: size, opens: left && (!whole || !right || markBefore), closes: right && (!whole || !left || markAfter) };
};

/** CommonMark's rule of three, for `*` and `_`; `~` pairs with a run of its own length only. */
const pairs = (open: Run, close: Run): boolean => {
  if (open.char !== close.char || !open.opens || open.left === 0) return false;
  if (open.char === '~') return open.size === close.size;
  return !((open.closes || close.opens) && (open.size + close.size) % 3 === 0 && (open.size % 3 !== 0 || close.size % 3 !== 0));
};

/**
 * The spans between `from` and `end`, one line's words. A mark after a backslash, in code or in a link's address is text. A span
 * over two lines of a paragraph is not seen.
 */
export const spansOf = (text: string, from: number, end: number): Span[] => {
  const found: Span[] = [];
  const runs: Run[] = [];
  const brackets: number[] = [];
  let at = from;
  while (at < end) {
    const char = text[at];
    if (char === '\\') at += 2;
    else if (char === '`') {
      let to = at;
      while (to < end && text[to] === '`') to++;
      const size = to - at;
      let close = to;
      /** The next run of the same length; with none, these are text. */
      while (close < end) {
        if (text[close] !== '`') close++;
        else {
          let last = close;
          while (last < end && text[last] === '`') last++;
          if (last - close === size) {
            found.push({ kind: 'code', open: [at, to], close: [close, last] });
            to = last;
            break;
          }
          close = last;
        }
      }
      at = to;
    } else if (char === '[') brackets.push(at++);
    else if (char === ']') {
      const open = brackets.pop();
      const address = open === undefined ? null : tailAt(text, at);
      if (open === undefined || address === null) at++;
      else {
        /** An image's is no link. */
        if (text[open - 1] !== '!' || open === from) found.push({ kind: 'link', open: [open, open + 1], close: [at, at + address[0].length] });
        at += address[0].length;
      }
    } else if (char === '*' || char === '_' || char === '~') {
      const close = runAt(text, at, end);
      at = close.to;
      if (close.char === '~' && close.size > 2) continue;
      if (close.closes)
        for (let i = runs.length - 1; i >= 0 && close.left > 0; ) {
          const open = runs[i];
          if (!pairs(open, close)) {
            i--;
            continue;
          }
          const size = open.char === '~' ? open.size : Math.min(2, open.left, close.left);
          const [inner, outer] = [open.from + open.left, close.to - close.left];
          found.push({ kind: open.char === '~' ? 'strike' : size === 2 ? 'bold' : 'italic', open: [inner - size, inner], close: [outer, outer + size] });
          open.left -= size;
          close.left -= size;
          /** What opened inside has no end any more. */
          runs.length = open.left === 0 ? i : i + 1;
          if (open.left === 0) i--;
        }
      if (close.opens && close.left > 0) {
        /** The part a span took is at its start. */
        runs.push({ ...close, from: close.to - close.left });
      }
    } else at++;
  }
  return found;
};
