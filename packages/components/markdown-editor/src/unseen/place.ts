/**
 * **A copy that comes back into a text whose signs are never seen**: its words keep their looks, and those around it theirs. Signs put into signs are read in another way, which
 * nobody would see, so each way of writing it is read before it is taken.
 */
import { syntaxTree } from '@codemirror/language';
import { ChangeSet } from '@codemirror/state';
import type { EditorState, TransactionSpec } from '@codemirror/state';
import type { SyntaxNode } from '@lezer/common';
import type { Given } from '../live/live.js';
import { isBlocks, placed } from '../markdown-editor/placed.js';
import type { EmphasisKind } from '../types.js';

const KINDS: Record<string, EmphasisKind> = { StrongEmphasis: 'bold', Emphasis: 'italic', Strikethrough: 'strike' };
const LOOK_MARK = /^(?:EmphasisMark|StrikethroughMark)$/;
/** More changes of look than this in one line go in as they are written, or as words. */
const RUNS = 24;

type Letter = { at: number; letter: string; looks: Set<EmphasisKind> };

/** The letters that are seen, with their looks. The parser reads `lead` first. */
const read = (parse: Given['parse'], text: string, lead: string): Letter[] => {
  const looks = Array.from({ length: text.length }, () => new Set<EmphasisKind>());
  const isHidden = new Set<number>();
  parse(lead + text).iterate({
    enter: ({ name, from, to, node }) => {
      const [start, end] = [from - lead.length, to - lead.length];
      const isSign = /Mark$|^LinkTitle$|^LinkLabel$/.test(name) || (name === 'URL' && /^(?:Link|Image)$/.test(node.parent?.name ?? ''));
      if (KINDS[name] !== undefined) for (let at = Math.max(start, 0); at < end; at++) looks[at].add(KINDS[name]);
      else if (isSign) for (let at = start; at < end; at++) isHidden.add(at);
      else if (name === 'Escape') isHidden.add(start);
    },
  });
  return looks.flatMap((its, at) => (isHidden.has(at) || text[at].trim() === '' ? [] : [{ at, letter: text[at], looks: its }]));
};
const lettersIn = (letters: readonly Letter[]): string => letters.map(({ letter }) => letter).join('');
const spelled = (letters: readonly Letter[]): string => letters.map(({ letter, looks }) => letter + [...looks].sort().join()).join('|');

/** Where writing goes on behind the last letter that was pasted, which ends at `at`: in a look that ends there, behind a link and code, and after the spaces that came along. */
const endOf = (text: string, at: number, pasted: string): number => {
  const rest = text.slice(at);
  const shut = /^(?:[*_~]*(?:`+|\]\([^)\n]*\)))+/.exec(rest);
  const space = /[ \t]*$/.exec(pasted)![0].length;
  if (shut !== null) return at + shut[0].length + space;
  return space === 0 ? at : at + /^[*_~]*/.exec(rest)![0].length + space;
};

/** All of a text in one line, without what each line begins with. */
const inLine = (text: string): string => text.replace(/(?:\s*\n\s*|^)(?:(?:[-+*>]|#+|\d+[.)])\s+)*/g, (sign, at: number) => (at === 0 && !sign.includes('\n') ? '' : ' '));

/** Null where only the words may go in. */
const withLooks = (state: EditorState, markdown: string, { parse, restyle }: Given, past: (state: EditorState, at: number, forward: boolean) => number): TransactionSpec | null => {
  const { from, to } = state.selection.main;
  const text = state.doc.toString();
  let leaf: SyntaxNode | null = syntaxTree(state).resolveInner(from, -1);
  let isLink = false;
  for (; leaf !== null && !/^(?:Paragraph|Task|Table(?:Cell|Row|Header)|(?:ATX|Setext)Heading\d)$/.test(leaf.name); leaf = leaf.parent) {
    /** Between ticks everything is a letter. */
    if (leaf.name === 'InlineCode' && leaf.from < from && leaf.to > from) return null;
    isLink ||= leaf.name === 'Link' && leaf.from < from && leaf.to > from;
  }
  const isCell = leaf?.name.startsWith('Table') === true;
  if (isCell && /^\|/m.test(markdown)) return null;
  const words = isCell ? inLine(markdown).replace(/\\?\|/g, '\\|') : markdown;
  /** The rules for a person's paste close what is open around a line break, and begin it again. */
  if (!isCell && isBlocks(words)) {
    const all = read(parse, text, '');
    const [over, under] = [all.filter(({ at }) => at < from), all.filter(({ at }) => at >= to)];
    const own = lettersIn(read(parse, words, ''));
    /** A paragraph goes on in the words beside it, but where a look that ends there cannot be written against them. */
    for (const joins of [true, false]) {
      const change = placed({ text, from, to }, words, joins);
      const { changes, newDoc } = state.update({ changes: { from: change.from, to: change.to, insert: change.insert }, userEvent: 'input.paste' });
      const next = newDoc.toString();
      /** Two of one look that meet are one: `**a****b**` would show its stars. */
      const [low, high] = [changes.mapPos(change.from, -1), changes.mapPos(change.to, 1)];
      const meets = [...next.matchAll(/(\*\*|~~)\1/g)].filter(({ index }) => index + 4 >= low && index <= high).map(({ index }) => ({ from: index, to: index + 4 }));
      for (const cuts of meets.length === 0 ? [[]] : [[], meets]) {
        const cut = ChangeSet.of(cuts, next.length);
        const now = cuts.length === 0 ? next : cut.apply(newDoc).toString();
        const letters = read(parse, now, '');
        const end = letters.length - under.length;
        if (end <= over.length || spelled(letters.slice(0, over.length)) !== spelled(over) || lettersIn(letters.slice(over.length, end)) !== own || spelled(letters.slice(end)) !== spelled(under)) continue;
        return { changes: changes.compose(cut), selection: { anchor: endOf(now, letters[end - 1].at + 1, words) }, userEvent: 'input.format' };
      }
    }
    return null;
  }

  /** The lines of the block, read alone; what a quote's lines begin with is no word. */
  const [low, high] = leaf === null || to > leaf.to ? [state.doc.lineAt(from).from, state.doc.lineAt(to).to] : [Math.min(leaf.from, from), Math.max(leaf.to, to)];
  const lettersOf = (part: string): Letter[] => read(parse, part.replace(/\n[ \t>]+/g, (sign) => `\n${' '.repeat(sign.length - 1)}`), 'a ');
  const region = text.slice(low, high);
  const there = lettersOf(region);
  const [over, under] = [there.filter(({ at }) => at < from - low), there.filter(({ at }) => at >= to - low)];
  const own = lettersOf(words);
  const want = spelled([...over, ...own, ...under]);
  const places = [...new Set([from, ...(from === to ? [past(state, from, true), past(state, from, false)] : [])])].filter((at) => at >= low && at <= high).map((at) => at - low);
  /** With the letters it reads as; the place of a paste that has none. */
  const done = (next: string, letters: readonly Letter[], at: number): TransactionSpec => {
    const end = own.length === 0 ? at + words.length : endOf(next, letters[over.length + own.length - 1].at + 1, words);
    return { changes: { from: low, to: high, insert: next }, selection: { anchor: low + end }, userEvent: 'input.format' };
  };
  const cut = to - from;
  for (const at of places) {
    const next = region.slice(0, at) + words + region.slice(at + cut);
    const now = lettersOf(next);
    if (spelled(now) === want) return done(next, now, at);
  }

  /** The words without their looks, which they are given again one after the other. */
  let bare = words;
  const signs: [number, number][] = [];
  parse(`a ${words}`).iterate({
    enter: ({ name, from: start, to: end, node }) => {
      const inLink = isLink && node.parent?.name === 'Link';
      if (LOOK_MARK.test(name) || (inLink && /^(?:LinkMark|URL|LinkTitle|LinkLabel)$/.test(name))) signs.push([start - 2, end - 2]);
    },
  });
  for (const [start, end] of signs.reverse()) bare = bare.slice(0, start) + bare.slice(end);
  for (const at of places) {
    let next = region.slice(0, at) + bare + region.slice(at + cut);
    let left = RUNS;
    for (const kind of Object.values(KINDS)) {
      for (let i = 0; i < own.length && left > 0; ) {
        const letters = lettersOf(next).slice(over.length, over.length + own.length);
        if (letters.length < own.length) break;
        const isOff = (each: number): boolean => letters[each].looks.has(kind) !== own[each].looks.has(kind);
        while (i < own.length && !isOff(i)) i++;
        if (i === own.length) break;
        const start = i;
        while (i < own.length && isOff(i) && own[i].looks.has(kind) === own[start].looks.has(kind)) i++;
        left--;
        const change = restyle(kind, { text: next, from: letters[start].at, to: letters[i - 1].at + 1 });
        if (change !== null) next = next.slice(0, change.from) + change.insert + next.slice(change.to);
      }
    }
    const now = lettersOf(next);
    const end = over.length + own.length;
    /** A look of its own it may lose, where Markdown has no way to write it; one of the words around it never. */
    if (spelled(now.slice(0, over.length)) === spelled(over) && spelled(now.slice(end)) === spelled(under) && lettersIn(now.slice(over.length, end)) === lettersIn(own)) return done(next, now, at);
  }
  return null;
};

/** `plain`: the words alone, for where the looks cannot go: they take the look of where they stand. */
export const placeIn = (state: EditorState, markdown: string, plain: string, given: Given, past: (state: EditorState, at: number, forward: boolean) => number): TransactionSpec => {
  const { from, to } = state.selection.main;
  const made = withLooks(state, markdown, given, past);
  if (made !== null) return made;
  let isLine = false;
  /** A cell is one line, and code between ticks ends at a paragraph's end. */
  for (let node: SyntaxNode | null = syntaxTree(state).resolveInner(from, -1); node !== null; node = node.parent) isLine ||= node.name === 'InlineCode' || node.name === 'Table';
  const words = plain.replace(/\r/g, '');
  /** The last of more lines right against a sign would keep it from opening its look. */
  const insert = isLine ? inLine(words) : words.includes('\n') && /[*_~[]/.test(state.sliceDoc(to, to + 1)) ? `${words}\n\n` : words;
  return { changes: { from, to, insert }, selection: { anchor: from + insert.length }, userEvent: 'input.paste' };
};
