/**
 * **Bold, italic and strikethrough, by what the parser says is styled**, so a selection that cuts through a stretch is read right. Where a
 * mark may stand is Markdown's to say (beside a letter, a quote sign or another mark it may be text), so the places are tried, the least change
 * first, and one is kept only when the parser reads the new text as it was meant. With none, the text stays as it is. Pure: text in, change out.
 *
 * Each try parses one leaf (a paragraph, a heading, a cell) and not the block around it: a list is one block however long it is.
 */
/* eslint-disable no-bitwise -- each position keeps its three styles in one byte, so a text is one array and a try compares a byte a letter */
import type { SyntaxNode, Tree } from '@lezer/common';
import type { MarkdownChange } from './commands.js';

/** The emphases a command puts on or takes off. */
export type EmphasisKind = 'bold' | 'italic' | 'strike';
type Parse = (text: string) => Tree;

const BIT: Record<EmphasisKind, number> = { bold: 1, italic: 2, strike: 4 };
const KINDS = Object.keys(BIT) as EmphasisKind[];
const NODE: Record<string, EmphasisKind> = { StrongEmphasis: 'bold', Emphasis: 'italic', Strikethrough: 'strike' };
/** The second is for a place where the first would run into another star. */
const SIGNS: Record<EmphasisKind, string[]> = { bold: ['**', '__'], italic: ['*', '_'], strike: ['~~'] };

/** What holds words. */
const LEAF = /^(?:Paragraph|Task|TableCell|(?:ATX|Setext)Heading\d)$/;
/** Styled whole or not at all. */
const WHOLE = /^(?:InlineCode|Autolink|Escape|Entity|HTMLTag|URL)$/;
const LINK = /^(?:Link|Image)$/;
/** A link's own signs and address; its words are the reader's. */
const LINK_PART = /^(?:LinkMark|URL|LinkTitle|LinkLabel)$/;
const STYLE_MARK = /^(?:EmphasisMark|StrikethroughMark)$/;
/** What a line may not come to start with: it would be a list, a heading, a quote or a fence. */
export const BLOCK = /^[ \t]*(?:#{1,6}(?:[ \t]|$)|[-+*](?:[ \t]|$)|\d{1,9}[.)](?:[ \t]|$)|>|`{3}|~{3}|[-=*_ \t]+$|<)/;

const LETTER = /[\p{L}\p{N}]/u;
const IN_WORD = /[\p{L}\p{N}\p{M}'’]/u;

/** A character as the reader sees it: a letter with its accents, a whole emoji. */
export const SEGMENTER = /*@__PURE__*/ new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Tries for one line, and for one press: past them the text stays as it is. */
const LINE_TRIES = 200;
const PRESS_TRIES = 3000;
/** And characters parsed for the tries and the lines of one press. The first read of each leaf and the last one are not in it. */
const PRESS_CHARS = 3_000_000;

type Range = [from: number, to: number];
type Stretch = {
  from: number;
  to: number;
  /** The words, inside its marks. */
  inner: Range;
};
type Reading = {
  /** Each position's styles. */
  bits: Uint8Array;
  /** 1 where the reader sees nothing: a mark, a link's address, an escape's backslash. */
  hidden: Uint8Array;
  /** 1 where a star is the writer's own: not a mark, not in code or an address. */
  plain: Uint8Array;
  stretches: Record<EmphasisKind, Stretch[]>;
  /** Code, an address, an entity: styled whole or not at all. */
  wholes: Range[];
  /** Cut through only by taking them in: a mark cannot cross a link's edge. */
  links: Stretch[];
  structure: string;
};

const innerOf = ({ firstChild, lastChild, from, to }: SyntaxNode): Range => [firstChild?.to ?? from, lastChild?.from ?? to];

/** A word and a space: what follows is a paragraph's, and starts as a line does for the marks' rules. */
const AHEAD = 'a ';

/** A leaf's words, read. */
const read = (text: string, parse: Parse): Reading => {
  const size = text.length;
  const [bits, hidden, plain] = [new Uint8Array(size), new Uint8Array(size), new Uint8Array(size).fill(1)];
  const stretches: Reading['stretches'] = { bold: [], italic: [], strike: [] };
  const links: Stretch[] = [];
  const wholes: Range[] = [];
  let structure = '';
  parse(AHEAD + text).iterate({
    enter: ({ name, from, to, node }) => {
      const [a, b] = [Math.max(0, from - AHEAD.length), to - AHEAD.length];
      const kind = NODE[name];
      if (kind !== undefined) {
        for (let at = a; at < b; at++) bits[at] |= BIT[kind];
        const inner = /*@__NOINLINE__*/ innerOf(node);
        stretches[kind].push({ from: a, to: b, inner: [inner[0] - AHEAD.length, inner[1] - AHEAD.length] });
        return;
      }
      const part = LINK_PART.test(name) && LINK.test(node.parent?.name ?? '');
      if (part || STYLE_MARK.test(name)) {
        hidden.fill(1, a, b);
        plain.fill(0, a, b);
      } else if (WHOLE.test(name)) {
        wholes.push([a, b]);
        plain.fill(0, a, b);
      }
      if (STYLE_MARK.test(name)) return;
      /** An address's `<` and `>`, out of sight too. */
      if (name === 'LinkMark' && node.parent?.name === 'Autolink') hidden.fill(1, a, b);
      /** An escape the change itself writes is no change to the structure. */
      if (name === 'Escape') hidden[a] = 1;
      else structure += `${name}${name === 'URL' || name === 'CodeText' ? text.slice(a, b) : ''} `;
      if (LINK.test(name)) {
        const [open, close] = node.getChildren('LinkMark');
        if (close !== undefined) links.push({ from: a, to: b, inner: [open.to - AHEAD.length, close.from - AHEAD.length] });
      }
    },
  });
  return { bits, hidden, plain, stretches, wholes, links, structure };
};

/** A leaf's words: where they stand, as they are written, and with a quote's marks between its lines as spaces, as the parser reads them. */
type Leaf = {
  at: number;
  end: number;
  real: string;
  words: string;
};
const leavesOf = (text: string, tree: Tree, from: number, to: number): Leaf[] => {
  const found: Leaf[] = [];
  tree.iterate({
    from,
    to,
    enter: ({ name, from: start, to: end, node }) => {
      if (!LEAF.test(name)) return undefined;
      let [at, last] = [start, end];
      const quotes: Range[] = [];
      /** At any depth: one between two lines of a bold stretch is the stretch's. */
      node.cursor().iterate((inside) => {
        if (inside.name === 'QuoteMark') quotes.push([inside.from, inside.to]);
      });
      for (let child = node.firstChild; child !== null; child = child.nextSibling) {
        if (child.name === 'HeaderMark' || child.name === 'TaskMarker') [at, last] = child.from <= at ? [child.to, last] : [at, child.from];
      }
      const real = text.slice(at, last);
      let words = real;
      for (const [a, b] of quotes) if (a >= at && b <= last) words = words.slice(0, a - at) + ' '.repeat(b - a) + words.slice(b - at);
      if (words.trim() !== '') found.push({ at, end: last, real, words });
      return false;
    },
  });
  return found;
};

/** Where a mark may go, and what it costs: letters the reader did not ask about are dear, a comma is cheap. */
type Place = {
  at: number;
  cost: number;
};
/** More than all the signs and spaces at an edge together. */
const LETTER_COST = 100;
/** More places than this on one side are never needed, and every one is a parse. */
const PLACES = 12;

/**
 * The places from `at` outward and inward on one side, a whole character at a time. Inward it lets go of signs and spaces and never of a letter;
 * outward it takes in the rest of a word or of a whole. Marks, which the reader does not see, cost next to nothing to pass.
 */
const placesOf = (units: Intl.Segments, { hidden, bits }: Reading, at: number, inward: 1 | -1, low: number, high: number, others: number): Place[] => {
  const found: Place[] = [{ at, cost: 0 }];
  for (const step of [inward, -inward]) {
    let cost = 0;
    for (let next = at, count = 0; count < 4 * PLACES; count++) {
      const i = step > 0 ? next : next - 1;
      if (i < low || i >= high) break;
      const unit = units.containing(i) as Intl.SegmentData;
      const [from, to] = [unit.index, unit.index + unit.segment.length];
      if (from < low || to > high) break;
      if (hidden[i] === 0) {
        const letter = LETTER.test(unit.segment);
        /** Inward: a letter that was asked about stays. Outward: a space ends the word, but not inside another style or a link. */
        if (step === inward && letter) break;
        if (step !== inward && /\s/.test(unit.segment) && (bits[i] & others) === 0) break;
        cost += letter ? LETTER_COST : step === inward ? 1 : 3;
      } else cost += 0.01;
      next = step > 0 ? to : from;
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

/** Every stretch a run of `kind` may hold or be held by, and never cross. */
const othersOf = ({ links, stretches }: Reading, kind: EmphasisKind): Stretch[] => [...links, ...KINDS.flatMap((other) => (other === kind ? [] : stretches[other]))];

/** A run in as many as it takes to cross no edge of another style or a link, none of them empty or with a space at its end. */
const nested = (text: string, before: Reading, kind: EmphasisKind, [from, to]: Range): Range[] => {
  while (from < to && /\s/.test(text[from])) from++;
  while (to > from && /\s/.test(text[to - 1])) to--;
  if (before.hidden.subarray(from, to).indexOf(0) < 0) return [];
  for (const { from: low, to: high, inner } of othersOf(before, kind)) {
    if (from > low && from < high && to > inner[1]) return [[from, Math.min(inner[1], to)] as Range, [high, to] as Range].flatMap((run) => nested(text, before, kind, run));
    if (to > low && to < high && from < inner[0]) return [[from, low] as Range, [Math.max(inner[0], from), to] as Range].flatMap((run) => nested(text, before, kind, run));
  }
  return [[from, to]];
};

type Edit = {
  from: number;
  to: number;
  insert: string;
};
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

/** Whether a line came to start a block: the leaf is parsed alone, where nothing can. */
const startsBlock = (text: string, next: string): boolean => {
  const was = text.split('\n');
  return next.split('\n').some((line, i) => BLOCK.test(line) && !BLOCK.test(was[i]));
};

/** Whether `next` reads as `before` does, but for `bit`, which is where `runs` say. */
const reads = (text: string, before: Reading, next: string, parse: Parse, bit: number, runs: Range[], own: Stretch[]): boolean => {
  if (/*@__NOINLINE__*/ startsBlock(text, next)) return false;
  const now = read(next, parse);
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

/** What is left of one press's tries, and whether one may take in a letter nobody selected: not where only signs were. */
type Budget = {
  left: number;
  chars: number;
  letters: boolean;
};

/** One line's part of the press: on, or off. Null where no way of writing it reads back. */
const onLine = (text: string, before: Reading, from: number, to: number, kind: EmphasisKind, on: boolean, line: Range, parse: Parse, budget: Budget): Edit[] | null => {
  const bit = BIT[kind];
  const others = 7 & ~bit;
  const own = before.stretches[kind].filter((each) => (on ? each.from <= to && each.to >= from : each.inner[0] < to && each.inner[1] > from));
  const drops = own.flatMap((each) => [
    { from: each.from, to: each.inner[0], insert: '' },
    { from: each.inner[1], to: each.to, insert: '' },
  ]);
  /** What an edge cuts through is taken in. Off, only code and its like: the rest gives up its part of the style. */
  const passable = on ? othersOf(before, kind) : [];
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

  const units = SEGMENTER.segment(text);
  let tries: { runs: Range[]; cost: number }[];
  if (on) {
    const left = first !== null && first.from <= start ? [{ at: first.inner[0], cost: 0 }, { at: first.from, cost: 0.1 }] : placesOf(units, before, start, 1, low, high, others);
    const right = last !== null && last.to >= end ? [{ at: last.inner[1], cost: 0 }, { at: last.to, cost: 0.1 }] : placesOf(units, before, end, -1, low, high, others);
    tries = pairsOf(left, right)
      .filter(({ pair: [a, b] }) => a < b)
      .map(({ pair, cost }) => ({ runs: [pair], cost }));
  } else {
    if (first === null || last === null) return [];
    const [a, b] = [first.inner[0], last.inner[1]];
    /** What is left on each side keeps the style: its end may let go of more, and takes no selected letter back. */
    const left = start <= a ? [{ at: a, cost: 0 }] : placesOf(units, before, start, 1, a, b, others);
    const right = end >= b ? [{ at: b, cost: 0 }] : placesOf(units, before, end, -1, a, b, others);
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
  for (const more of [stars, swapped])
    for (const sign of SIGNS[kind]) {
      const extra = more(sign);
      if (extra.length > 0) ways.push({ sign, extra });
    }
  let count = 0;
  /** Every way of writing it comes before a letter nobody selected. */
  for (const dear of budget.letters ? [false, true] : [false])
    for (const { sign, extra } of ways)
      for (const { runs, cost } of tries) {
        if (cost >= LETTER_COST !== dear) continue;
        /** Inside a mark that goes nothing can stand. */
        if (runs.some((run) => run.some((at) => [...drops, ...extra].some((each) => at > each.from && at < each.to)))) continue;
        if (++count > LINE_TRIES || --budget.left < 0 || (budget.chars -= text.length) < 0) return null;
        const edits = [...drops, ...extra, ...runs.flat().map((at) => ({ from: at, to: at, insert: sign }))].sort((a, b) => a.from - b.from || a.to - b.to);
        if (reads(text, before, write(text, edits), parse, bit, runs, own)) return edits;
      }
  return null;
};

/** The word `at` stands in or beside. */
const wordAt = (text: string, at: number): Range => {
  const units = SEGMENTER.segment(text);
  let [from, to] = [at, at];
  for (let unit = units.containing(from - 1); from > 0 && unit !== undefined && IN_WORD.test(unit.segment); unit = units.containing(from - 1)) from = unit.index;
  for (let unit = units.containing(to); unit !== undefined && IN_WORD.test(unit.segment); unit = units.containing(to)) to = unit.index + unit.segment.length;
  return [from, to];
};

/** The blocks of a text, its links and its code: the change may move nothing but styles. */
const blocksOf = (tree: Tree): string => {
  let found = '';
  tree.iterate({
    enter: ({ name }) => {
      if (NODE[name] === undefined && !STYLE_MARK.test(name) && name !== 'Escape') found += `${name} `;
    },
  });
  return found;
};

type Done = {
  real: string;
  words: string;
  /** Where the selection's ends are in it. */
  select: Range;
};

/** The press on some lines that are read together. */
const onLines = ({ real, words }: Pick<Leaf, 'real' | 'words'>, from: number, to: number, kind: EmphasisKind, on: boolean, parse: Parse, budget: Budget): Done | null => {
  let [a, b] = [from, to];
  let select: Range | null = null;
  /** From the last line to the first. An edit may reach back into an earlier one, so each is found again: no edit adds a line or takes one. */
  for (let number = words.split('\n').length - 1; number >= 0; number--) {
    let low = 0;
    for (let i = 0; i < number; i++) low = words.indexOf('\n', low) + 1;
    const next = words.indexOf('\n', low);
    const high = next < 0 ? words.length : next;
    if (high <= a || low >= b) continue;
    if ((budget.chars -= words.length) < 0) return null;
    const before = read(words, parse);
    /** Its edges are at words the reader sees. */
    const bare = (at: number): boolean => before.hidden[at] === 1 || /\s/.test(words[at]);
    let [start, end] = [Math.max(a, low), Math.min(b, high)];
    while (start < end && bare(start)) start++;
    while (end > start && bare(end - 1)) end--;
    if (start === end) continue;
    /** The same words are selected after it: the first line has their start, the last their end. */
    select = [start, select === null ? end : select[1]];
    const edits = onLine(words, before, start, end, kind, on, [low, high], parse, budget);
    if (edits === null || edits.length === 0) continue;
    select = [moved(edits, select[0], true), moved(edits, select[1], false)];
    [a, b] = [moved(edits, a, true), moved(edits, b, false)];
    /** The same edits on both: they differ only where a quote's marks are spaces, and nothing is written there. */
    [real, words] = [write(real, edits), write(words, edits)];
  }
  return select === null ? null : { real, words, select };
};

/** A leaf's lines, in as many pieces as no style, link or code goes over: each is read alone, or a long paragraph would be read once for every line. */
const piecesOf = (words: string, { stretches, links, wholes }: Reading): Range[] => {
  const held = [...wholes, ...[...links, ...KINDS.flatMap((kind) => stretches[kind])].map((each): Range => [each.from, each.to])].sort((a, b) => a[0] - b[0]);
  const found: Range[] = [];
  let [low, next, reach] = [0, 0, 0];
  for (let at = words.indexOf('\n'); at >= 0; at = words.indexOf('\n', at + 1)) {
    for (; next < held.length && held[next][0] <= at; next++) reach = Math.max(reach, held[next][1]);
    if (reach > at) continue;
    found.push([low, at]);
    low = at + 1;
  }
  return [...found, [low, words.length]];
};

/** One leaf's part of the press. */
const onLeaf = (leaf: Leaf, before: Reading, from: number, to: number, kind: EmphasisKind, on: boolean, parse: Parse, budget: Budget): Done | null => {
  const pieces = piecesOf(leaf.words, before);
  if (pieces.length === 1) return onLines(leaf, from, to, kind, on, parse, budget);
  const [reals, texts]: [string[], string[]] = [[], []];
  let select: Range | null = null;
  let at = 0;
  for (const [low, high] of pieces) {
    const piece = { real: leaf.real.slice(low, high), words: leaf.words.slice(low, high) };
    const done = from < high && to > low ? onLines(piece, Math.max(from, low) - low, Math.min(to, high) - low, kind, on, parse, budget) : null;
    if (budget.left < 0 || budget.chars < 0) return null;
    if (done !== null) select = [select === null ? at + done.select[0] : select[0], at + done.select[1]];
    reals.push((done ?? piece).real);
    texts.push((done ?? piece).words);
    at += (done ?? piece).words.length + 1;
  }
  if (select === null) return null;
  /** A mark of one piece may have found its pair in another: then they are read together after all. */
  const words = texts.join('\n');
  const whole = read(words, parse);
  let start = 0;
  for (const each of texts) {
    const alone = read(each, parse);
    for (let i = 0; i < each.length; i++)
      if (alone.bits[i] !== whole.bits[start + i] || alone.hidden[i] !== whole.hidden[start + i]) return onLines(leaf, from, to, kind, on, parse, budget);
    start += each.length + 1;
  }
  return { real: reals.join('\n'), words, select };
};

/**
 * The change a press makes: off where every selected letter has the style, else on. With no selection it is the stretch the caret is in, or the
 * word, or nothing: an empty pair of marks would show as stars.
 */
export const emphasized = (text: string, from: number, to: number, kind: EmphasisKind, parse: Parse, tree: Tree = parse(text)): MarkdownChange | null => {
  const bit = BIT[kind];
  const caret = from === to;
  const parts = leavesOf(text, tree, from, to)
    .filter((leaf) => (caret ? leaf.at <= from && leaf.end >= to : leaf.at < to && leaf.end > from))
    .map((leaf) => {
      const before = read(leaf.words, parse);
      let [a, b] = [Math.max(0, from - leaf.at), Math.min(leaf.words.length, to - leaf.at)];
      if (caret) {
        const inside = before.stretches[kind].filter((each) => each.from <= a && each.to >= a).pop();
        [a, b] = inside?.inner ?? wordAt(leaf.words, a);
      } else {
        /** A character is never cut in half. */
        const units = SEGMENTER.segment(leaf.words);
        a = units.containing(a)?.index ?? a;
        const last = b > 0 ? units.containing(b - 1) : undefined;
        if (last !== undefined) b = last.index + last.segment.length;
      }
      return { leaf, before, a, b };
    })
    .filter(({ a, b }) => a < b);

  /** Letters decide; where only signs are selected, they do. Undefined: there is none. */
  const all = (any: RegExp): boolean | undefined => {
    let found: boolean | undefined;
    for (const { leaf, before, a, b } of parts)
      for (let at = a; at < b; at++) {
        if (before.hidden[at] === 1 || !any.test(String.fromCodePoint(leaf.words.codePointAt(at) as number))) continue;
        if ((before.bits[at] & bit) === 0) return false;
        found = true;
      }
    return found;
  };
  const letters = all(LETTER);
  const styled = letters ?? all(/\S/);
  if (styled === undefined) return null;

  const budget: Budget = { left: PRESS_TRIES, chars: PRESS_CHARS, letters: letters !== undefined };
  const edits: Edit[] = [];
  let select: Range | null = null;
  /** The first and the last leaf with words in the selection. */
  let styledFrom: number | undefined;
  let styledTo = to;
  for (const { leaf, before, a, b } of parts) {
    const done = onLeaf(leaf, before, a, b, kind, !styled, parse, budget);
    /** A press that ran out of tries does nothing, and never half of it. */
    if (budget.left < 0 || budget.chars < 0) return null;
    if (done === null) continue;
    styledFrom ??= leaf.at;
    styledTo = leaf.end;
    const at = moved(edits, leaf.at, true);
    select = [select === null ? at + done.select[0] : select[0], at + done.select[1]];
    if (done.real !== leaf.real) edits.push({ from: leaf.at, to: leaf.end, insert: done.real });
  }
  if (edits.length === 0 || select === null) return null;
  /** What was selected and cannot be styled (a list's number, a code block) stays selected. */
  if (!caret) {
    if (LETTER.test(text.slice(from, styledFrom))) select = [from, select[1]];
    if (LETTER.test(text.slice(styledTo, to))) select = [select[0], moved(edits, to, true)];
  }

  /** The leaves were parsed alone: the blocks they are in are read once more, as they will stand. */
  let [top, bottom] = [edits[0].from, edits[edits.length - 1].to];
  for (let node = tree.topNode.firstChild; node !== null; node = node.nextSibling) if (node.from <= bottom && node.to >= top) [top, bottom] = [Math.min(top, node.from), Math.max(bottom, node.to)];
  top = top === 0 ? 0 : text.lastIndexOf('\n', top - 1) + 1;
  const part = text.slice(top, bottom);
  const next = write(
    part,
    edits.map((each) => ({ from: each.from - top, to: each.to - top, insert: each.insert })),
  );
  if (blocksOf(parse(next)) !== blocksOf(parse(part))) return null;

  let head = 0;
  while (head < part.length && part[head] === next[head]) head++;
  let tail = 0;
  while (tail < part.length - head && tail < next.length - head && part[part.length - 1 - tail] === next[next.length - 1 - tail]) tail++;
  /** A caret stays on its letter. */
  if (caret) {
    const { leaf, a, b } = parts[0];
    const place = Math.min(select[0] + Math.min(Math.max(from - leaf.at, a), b) - a, select[1]);
    select = [place, place];
  }
  return { from: top + head, to: top + part.length - tail, insert: next.slice(head, next.length - tail), select };
};
