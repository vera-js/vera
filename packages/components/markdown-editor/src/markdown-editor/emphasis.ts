/**
 * **Bold, italic and strikethrough, by what the parser says is styled**, so a selection that cuts through a stretch is read right. Where a
 * mark may stand is Markdown's to say (beside a letter, a quote sign or another mark it may be text), so the places are tried, the least change
 * first, and one is kept only when the parser reads the new text as it was meant. With none, the text stays as it is. Pure: text in, change out.
 */
import type { SyntaxNode, Tree } from '@lezer/common';
import type { MarkdownChange } from './commands.js';

export type EmphasisKind = 'bold' | 'italic' | 'strike';
export type Parse = (text: string) => Tree;

const BIT: Record<EmphasisKind, number> = { bold: 1, italic: 2, strike: 4 };
const KINDS = Object.keys(BIT) as EmphasisKind[];
const NODE: Record<string, EmphasisKind> = { StrongEmphasis: 'bold', Emphasis: 'italic', Strikethrough: 'strike' };
/** The second is for a place where the first would run into another star. */
const SIGNS: Record<EmphasisKind, string[]> = { bold: ['**', '__'], italic: ['*', '_'], strike: ['~~'] };

/** What holds words on a line of its own. */
const LEAF = /^(?:Paragraph|Task|TableCell|(?:ATX|Setext)Heading\d)$/;
/** Text no style goes into, and a line's own signs. */
const FIXED = /^(?:HeaderMark|ListMark|QuoteMark|TaskMarker|TableDelimiter|LinkReference|HTMLBlock)$/;
/** Styled whole or not at all. */
const WHOLE = /^(?:InlineCode|Autolink|Escape|Entity|HTMLTag|URL)$/;
const LINK = /^(?:Link|Image)$/;
/** A link's own signs and address; its words are the reader's. */
const LINK_PART = /^(?:LinkMark|URL|LinkTitle|LinkLabel)$/;
const STYLE_MARK = /^(?:EmphasisMark|StrikethroughMark)$/;

const LETTER = /[\p{L}\p{N}]/u;
/** Two units of one character. */
const HALF = /^[\ud800-\udbff][\udc00-\udfff]$/;

type Range = [from: number, to: number];
interface Stretch {
  from: number;
  to: number;
  /** The words, inside its marks. */
  inner: Range;
}
interface Reading {
  /** Each position's styles. */
  bits: Uint8Array;
  /** 1 where the reader sees nothing: a mark, a link's address, an escape's backslash, a line's sign. */
  hidden: Uint8Array;
  /** 1 where a star is the writer's own: not a mark, not in code or an address. */
  plain: Uint8Array;
  stretches: Record<EmphasisKind, Stretch[]>;
  /** Code, an address, an entity: styled whole or not at all. */
  wholes: Range[];
  /** Cut through only by taking them in: a mark cannot cross a link's edge. */
  links: Stretch[];
  /** The lines' words, cut at line ends and at what stands fixed in them. */
  lines: Range[];
  structure: string;
}

const innerOf = ({ firstChild, lastChild, from, to }: SyntaxNode): Range => [firstChild?.to ?? from, lastChild?.from ?? to];

const read = (text: string, tree: Tree): Reading => {
  const size = text.length;
  const [bits, hidden, plain] = [new Uint8Array(size), new Uint8Array(size), new Uint8Array(size).fill(1)];
  const stretches: Reading['stretches'] = { bold: [], italic: [], strike: [] };
  const links: Stretch[] = [];
  const [wholes, lines, fixed]: Range[][] = [[], [], []];
  let structure = '';
  tree.iterate({
    enter: ({ name, from, to, node }) => {
      const kind = NODE[name];
      if (kind !== undefined) {
        for (let at = from; at < to; at++) bits[at] |= BIT[kind];
        stretches[kind].push({ from, to, inner: innerOf(node) });
        return;
      }
      if (STYLE_MARK.test(name)) {
        hidden.fill(1, from, to);
        plain.fill(0, from, to);
        return;
      }
      const part = LINK_PART.test(name) && LINK.test(node.parent?.name ?? '');
      if (name === 'Escape') hidden[from] = 1;
      else structure += `${name}${name === 'URL' || name === 'CodeText' ? text.slice(from, to) : ''} `;
      if (part || FIXED.test(name)) {
        hidden.fill(1, from, to);
        plain.fill(0, from, to);
        if (!part) fixed.push([from, to]);
      } else if (WHOLE.test(name)) {
        wholes.push([from, to]);
        plain.fill(0, from, to);
      }
      if (LINK.test(name)) {
        const [open, close] = node.getChildren('LinkMark');
        if (close !== undefined) links.push({ from, to, inner: [open.to, close.from] });
      }
      if (LEAF.test(name)) lines.push([from, to]);
    },
  });
  return { bits, hidden, plain, stretches, wholes, links, lines: lines.flatMap(([from, to]) => cut(text, from, to, fixed)), structure };
};

/** The words of a leaf, line by line, with what stands fixed left out. */
const cut = (text: string, from: number, to: number, fixed: Range[]): Range[] => {
  const found: Range[] = [];
  let start = from;
  const end = (at: number, next: number): void => {
    if (text.slice(start, at).trim() !== '') found.push([start, at]);
    start = next;
  };
  for (let at = from; at < to; at++) {
    const block = fixed.find((range) => range[0] === at);
    if (block !== undefined) end(at, (at = Math.max(at, block[1] - 1)) + 1);
    else if (text[at] === '\n') end(at, at + 1);
  }
  end(to, to);
  return found;
};

/** Where a mark may go, and what it costs: letters the reader did not ask about are dear, a comma is cheap. */
interface Place {
  at: number;
  cost: number;
}
/** More than all the signs and spaces at an edge together. */
const LETTER_COST = 100;
/** More places than this on one side are never needed, and every one is a parse. */
const PLACES = 12;

/**
 * The places from `at` outward and inward on one side. Inward it lets go of signs and spaces and never of a letter; outward it takes in the rest
 * of a word or of a whole. Marks, which the reader does not see, cost nothing to pass.
 */
const placesOf = (text: string, { hidden, bits }: Reading, at: number, inward: 1 | -1, low: number, high: number, others: number): Place[] => {
  const found: Place[] = [{ at, cost: 0 }];
  for (const step of [inward, -inward]) {
    let cost = 0;
    for (let next = at; ; ) {
      const i = step > 0 ? next : next - 1;
      if (i < low || i >= high) break;
      const pair = text.charCodeAt(step > 0 ? i + 1 : i - 1);
      const low16 = text.charCodeAt(i);
      const wide = step > 0 ? low16 >= 0xd800 && low16 < 0xdc00 && pair >= 0xdc00 : low16 >= 0xdc00 && low16 < 0xe000 && pair >= 0xd800;
      const char = wide ? text.slice(step > 0 ? i : i - 1, step > 0 ? i + 2 : i + 1) : text[i];
      if (hidden[i] === 0) {
        const letter = LETTER.test(char);
        /** Inward: a letter that was asked about stays. Outward: a space ends the word, but not inside another style or a link. */
        if (step === inward && letter) break;
        if (step !== inward && /\s/.test(char) && (bits[i] & others) === 0) break;
        cost += letter ? LETTER_COST : step === inward ? 1 : 3;
      } else cost += 0.01;
      next += wide ? 2 * step : step;
      found.push({ at: next, cost });
    }
  }
  return found.sort((a, b) => a.cost - b.cost).slice(0, PLACES);
};

/** Pairs of places, the cheapest together first. */
const pairsOf = (left: Place[], right: Place[]): { pair: Range; cost: number }[] =>
  left
    .flatMap((a) => right.map((b) => ({ pair: [a.at, b.at] as Range, cost: a.cost + b.cost })))
    .sort((a, b) => a.cost - b.cost);

/** A run in as many as it takes to cross no edge of another style or a link, none of them empty or with a space at its end. */
const nested = (text: string, before: Reading, kind: EmphasisKind, [from, to]: Range): Range[] => {
  while (from < to && /\s/.test(text[from])) from++;
  while (to > from && /\s/.test(text[to - 1])) to--;
  let seen = false;
  for (let at = from; at < to; at++) seen ||= before.hidden[at] === 0;
  if (!seen) return [];
  const others = [...before.links, ...KINDS.flatMap((other) => (other === kind ? [] : before.stretches[other]))];
  for (const { from: low, to: high, inner } of others) {
    if (from > low && from < high && to > inner[1]) return [[from, Math.min(inner[1], to)] as Range, [high, to] as Range].flatMap((run) => nested(text, before, kind, run));
    if (to > low && to < high && from < inner[0]) return [[from, low] as Range, [Math.max(inner[0], from), to] as Range].flatMap((run) => nested(text, before, kind, run));
  }
  return [[from, to]];
};

interface Edit {
  from: number;
  to: number;
  insert: string;
}
/** Each in its place; at one position, in the order given. */
const write = (text: string, edits: Edit[]): string => {
  let out = '';
  let at = 0;
  for (const { from, to, insert } of edits) {
    out += text.slice(at, from) + insert;
    at = to;
  }
  return out + text.slice(at);
};
/** Where a position is after the edits; one right at an insertion is after it where `after` is true. */
const moved = (edits: Edit[], at: number, after: boolean): number => {
  let shift = 0;
  for (const { from, to, insert } of edits) {
    if (from > at || (from === at && to === at && !after)) break;
    if (to > at) return from + shift + (after ? insert.length : 0);
    shift += insert.length - (to - from);
  }
  return at + shift;
};

/** Whether `next` reads as `before` does, but for `bit`, which is where `runs` say. */
const reads = (text: string, before: Reading, next: string, parse: Parse, bit: number, runs: Range[], own: Stretch[]): boolean => {
  const now = read(next, parse(next));
  if (now.structure !== before.structure) return false;
  let j = 0;
  for (let i = 0; i < text.length; i++) {
    if (before.hidden[i] === 1) continue;
    while (j < next.length && now.hidden[j] === 1) j++;
    if (j === next.length || next[j] !== text[i]) return false;
    const inside = runs.some(([from, to]) => i >= from && i < to) || ((before.bits[i] & bit) !== 0 && !own.some(({ from, to }) => i >= from && i < to));
    if (now.bits[j] !== (inside ? before.bits[i] | bit : before.bits[i] & ~bit)) return false;
    j++;
  }
  while (j < next.length && now.hidden[j] === 1) j++;
  return j === next.length;
};

/** One line's part of the press: on, or off. Null where no way of writing it reads back. */
const onLine = (text: string, before: Reading, from: number, to: number, kind: EmphasisKind, on: boolean, line: Range, parse: Parse): Edit[] | null => {
  const bit = BIT[kind];
  const others = 7 & ~bit;
  const own = before.stretches[kind].filter((each) => (on ? each.from <= to && each.to >= from : each.inner[0] < to && each.inner[1] > from));
  const drops = own.flatMap((each) => [
    { from: each.from, to: each.inner[0], insert: '' },
    { from: each.inner[1], to: each.to, insert: '' },
  ]);
  /** What an edge cuts through is taken in. Off, only code and its like: the rest gives up its part of the style. */
  const passable = on ? [...before.links, ...KINDS.flatMap((other) => (other === kind ? [] : before.stretches[other]))] : [];
  let [start, end] = [from, to];
  for (let grown = true; grown; ) {
    const [a, b] = [start, end];
    for (const each of before.wholes) if (each[0] < end && each[1] > start) [start, end] = [Math.min(start, each[0]), Math.max(end, each[1])];
    /** One that holds it all is not cut: the marks go inside. */
    for (const each of passable) if (each.from < end && each.to > start && (each.from > start || each.to < end)) [start, end] = [Math.min(start, each.from), Math.max(end, each.to)];
    grown = start !== a || end !== b;
  }
  const first = own.length === 0 ? null : own.reduce((a, b) => (b.from < a.from ? b : a));
  const last = own.length === 0 ? null : own.reduce((a, b) => (b.to > a.to ? b : a));
  const [low, high] = [Math.min(line[0], start, ...own.map((each) => each.from)), Math.max(line[1], end, ...own.map((each) => each.to))];

  let tries: { runs: Range[]; cost: number }[];
  if (on) {
    const left = first !== null && first.from <= start ? [{ at: first.inner[0], cost: 0 }, { at: first.from, cost: 0.1 }] : placesOf(text, before, start, 1, low, high, others);
    const right = last !== null && last.to >= end ? [{ at: last.inner[1], cost: 0 }, { at: last.to, cost: 0.1 }] : placesOf(text, before, end, -1, low, high, others);
    tries = pairsOf(left, right)
      .filter(({ pair: [a, b] }) => a < b)
      .map(({ pair, cost }) => ({ runs: [pair], cost }));
  } else {
    if (first === null || last === null) return [];
    const [a, b] = [first.inner[0], last.inner[1]];
    /** What is left on each side keeps the style: its end may let go of more, and takes no selected letter back. */
    const left = start <= a ? [{ at: a, cost: 0 }] : placesOf(text, before, start, 1, a, b, others);
    const right = end >= b ? [{ at: b, cost: 0 }] : placesOf(text, before, end, -1, a, b, others);
    tries = pairsOf(left, right).map(({ pair: [c, d], cost }) => ({ runs: [[a, c] as Range, [d, b] as Range].flatMap((run) => nested(text, before, kind, run)), cost }));
  }

  const stars = (sign: string): Edit[] => {
    const found: Edit[] = [];
    for (let at = low; at < high; at++) if (text[at] === sign[0] && before.plain[at] === 1) found.push({ from: at, to: at, insert: '\\' });
    return found;
  };
  /** The other style's stars as underscores, where ours would run into them. */
  const swapped = (): Edit[] =>
    KINDS.filter((other) => other !== kind && other !== 'strike')
      .flatMap((other) => before.stretches[other])
      .filter((each) => each.from < Math.max(end, last?.to ?? 0) && each.to > Math.min(start, first?.from ?? start) && text[each.from] === '*')
      .flatMap(({ from: a, to: b, inner }) => [
        { from: a, to: inner[0], insert: '_'.repeat(inner[0] - a) },
        { from: inner[1], to: b, insert: '_'.repeat(b - inner[1]) },
      ]);
  const ways: { sign: string; extra: Edit[] }[] = SIGNS[kind].map((sign) => ({ sign, extra: [] }));
  for (const more of [stars, swapped]) for (const sign of SIGNS[kind]) if (more(sign).length > 0) ways.push({ sign, extra: more(sign) });
  /** Every way of writing it comes before a letter nobody selected. */
  for (const dear of [false, true])
    for (const { sign, extra } of ways)
      for (const { runs, cost } of tries) {
        if (cost >= LETTER_COST !== dear) continue;
        /** Inside a mark that goes nothing can stand. */
        if (runs.some((run) => run.some((at) => [...drops, ...extra].some((each) => at > each.from && at < each.to)))) continue;
        const edits = [...drops, ...extra, ...runs.flat().map((at) => ({ from: at, to: at, insert: sign }))].sort((a, b) => a.from - b.from || a.to - b.to);
        if (reads(text, before, write(text, edits), parse, bit, runs, own)) return edits;
      }
  return null;
};

/** The word `at` stands in or beside, on its line. */
const wordAt = (text: string, at: number, [low, high]: Range): Range => {
  const letter = (i: number): boolean => i >= low && i < high && /[\p{L}\p{N}\p{M}'’]/u.test(text[i]);
  let [from, to] = [at, at];
  while (letter(from - 1)) from--;
  while (letter(to)) to++;
  return [from, to];
};

/**
 * The change a press makes: off where every selected letter has the style, else on. With no selection it is the stretch the caret is in, or the
 * word, or nothing: an empty pair of marks would show as stars.
 */
export const emphasized = (text: string, from: number, to: number, kind: EmphasisKind, parse: Parse, tree: Tree = parse(text)): MarkdownChange | null => {
  const bit = BIT[kind];
  /** A character is never cut in half. */
  if (HALF.test(text.slice(from - 1, from + 1))) from--;
  if (HALF.test(text.slice(to - 1, to + 1))) to++;
  /** The blocks around the selection alone are parsed again for each try. */
  let [top, bottom] = [from, to];
  for (let node = tree.topNode.firstChild; node !== null; node = node.nextSibling)
    if (node.from <= to && node.to >= from) [top, bottom] = [Math.min(top, node.from), Math.max(bottom, node.to)];
  top = text.lastIndexOf('\n', top - 1) + 1;
  if (top > from) top = 0;
  let part = text.slice(top, bottom);
  let before = read(part, parse(part));
  let [a, b] = [from - top, to - top];
  if (a === b) {
    const inside = before.stretches[kind].filter((each) => each.from <= a && each.to >= a).pop();
    const line = before.lines.find((each) => each[0] <= a && each[1] >= a);
    if (inside !== undefined) [a, b] = inside.inner;
    else if (line !== undefined) [a, b] = wordAt(part, a, line);
    if (a === b) return null;
  }
  const lines = before.lines.filter((each) => each[0] < b && each[1] > a);
  /** Letters decide; where only signs are selected, they do. */
  const picked = (any: RegExp): number[] => {
    const found: number[] = [];
    for (const [low, high] of lines)
      for (let at = Math.max(a, low); at < Math.min(b, high); at++) if (before.hidden[at] === 0 && any.test(String.fromCodePoint(part.codePointAt(at)!))) found.push(at);
    return found;
  };
  const letters = picked(LETTER);
  const asked = letters.length > 0 ? letters : picked(/\S/);
  if (asked.length === 0) return null;
  const on = !asked.every((at) => (before.bits[at] & bit) !== 0);

  const original = part;
  let caret: [number, number] = from === to ? [from - top, from - top] : [a, b];
  let last = true;
  /** From the last line to the first, so a line's own positions hold. */
  for (const line of lines.reverse()) {
    let [start, end] = [Math.max(a, line[0]), Math.min(b, line[1])];
    /** Its edges are at words the reader sees. */
    const bare = (at: number): boolean => before.hidden[at] === 1 || /\s/.test(part[at]);
    while (start < end && bare(start)) start++;
    while (end > start && bare(end - 1)) end--;
    if (start === end) continue;
    /** The same words are selected after it: the first line has their start, the last their end. */
    if (from !== to) caret = [start, last ? end : caret[1]];
    last = false;
    const edits = onLine(part, before, start, end, kind, on, line, parse);
    if (edits === null || edits.length === 0) continue;
    caret = [moved(edits, caret[0], true), moved(edits, caret[1], from === to)];
    part = write(part, edits);
    before = read(part, parse(part));
  }
  if (part === original) return null;
  let head = 0;
  while (head < original.length && original[head] === part[head]) head++;
  let tail = 0;
  while (tail < original.length - head && tail < part.length - head && original[original.length - 1 - tail] === part[part.length - 1 - tail]) tail++;
  return {
    from: top + head,
    to: top + original.length - tail,
    insert: part.slice(head, part.length - tail),
    select: [top + caret[0], top + Math.max(caret[0], caret[1])],
  };
};
