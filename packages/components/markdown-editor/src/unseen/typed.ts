/**
 * **Signs that are typed stay as typed**, for `symbols="never"`: `2*3*4`, `2024. A year` and `<b>` are what was meant. Each letter may change what is seen by that letter and
 * nothing else; where Markdown would read a sign, a `\` is written before it, which is out of sight. What people type to make bold or a list turns when it is finished, in a step
 * of its own, so one undo brings the signs back.
 */
import { isolateHistory } from '@codemirror/commands';
import { syntaxTree } from '@codemirror/language';
import { Annotation, EditorState, MapMode, Prec, StateEffect, StateField, Transaction } from '@codemirror/state';
import type { ChangeSet, Extension, Text, TransactionSpec } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type { SyntaxNode, Tree } from '@lezer/common';
import type { Given } from '../live/live.js';
import { isRaw } from './gaps.js';

type Parse = Given['parse'];

/** What could be read as a sign in the paragraph: one can pair over the end of a line. */
const SIGNS = /[*_~`[\]<>&#+=|\\-]|^[ \t]*\d+[.)]|^ {3}/m;
const PUNCTUATION = /[!-/:-@[-`{-~]/;
const HIDDEN = /Mark$|^(?:TableDelimiter|TaskMarker|LinkTitle|LinkLabel|HorizontalRule|HardBreak|CodeInfo)$/;
const LOOKS = /^(?:StrongEmphasis|Emphasis|Strikethrough|InlineCode|CodeBlock|FencedCode|Link|Image|LinkReference|HTMLTag|HTMLBlock|Comment|CommentBlock|ProcessingInstruction|Entity|(?:ATX|Setext)Heading\d|Table|Blockquote|ListItem)$/;

/** Each character with the looks and blocks it is in; null out of sight. */
type Reading = (string | null)[];
const read = (parse: Parse, text: string): Reading => {
  const found: Reading = Array.from({ length: text.length }, () => '');
  parse(text).iterate({
    enter: ({ name, from, to, node }) => {
      if (LOOKS.test(name)) for (let at = from; at < to; at++) found[at] = found[at] === null ? null : `${found[at]}${name} `;
      if (HIDDEN.test(name) || (name === 'URL' && /^(?:Link|Image)$/.test(node.parent?.name ?? ''))) for (let at = from; at < to; at++) found[at] = null;
      if (name === 'Escape') found[from] = null;
    },
  });
  return found;
};

/** The lines of `doc`, which `state` is about to have, that are read together with those from `from` to `to`: to an empty line or an item on both sides, and over it from a line that is set in, which a list may own. */
const linesAround = (state: EditorState, doc: Text, from: number, to: number): [number, number] => {
  const [top, bottom] = [doc.lineAt(from).number, doc.lineAt(to).number];
  let [first, last] = [top, bottom];
  const isEnd = (number: number): boolean => doc.line(number).text.trim() === '';
  /** An item that is not set in begins anew: long lists have no empty line. A number in a paragraph's line may begin nothing. */
  const isItem = (number: number): boolean => {
    const { from: at, text } = doc.line(number);
    if (/^[-*+]\s+\S/.test(text)) return true;
    return /^\d+[.)]\s+\S/.test(text) && syntaxTree(state).resolveInner(number > top ? at - doc.length + state.doc.length : at, 1).name === 'ListMark';
  };
  while (first > 1 && !(first < top && isItem(first)) && (!isEnd(first - 1) || /^\s/.test(doc.line(first).text) || isEnd(first))) first--;
  while (last < doc.lines && !isEnd(last + 1) && !isItem(last + 1)) last++;
  return [doc.line(first).from, doc.line(last).to];
};

/**
 * The places a `\` goes to, so that nothing but the edit is seen; none where nothing has to, or nothing helps. `own` is what the person did, `place` where the text changed: a
 * letter may have come with the signs of its look, or been brought into one.
 */
const escapesFor = (parse: Parse, state: EditorState, oldDoc: Text, doc: Text, own: ChangeSet, place: readonly [from: number, to: number], reading?: Reading): number[] => {
  const [low, high] = linesAround(state, doc, ...place);
  const [now, old] = [doc.sliceString(low, high), oldDoc.sliceString(low, high - doc.length + oldDoc.length)];
  const before = read(parse, old);
  /** What is to be seen, but for the spaces: each letter with its look, and for a typed one those beside it. */
  const want: { letter: string; look: string; isNew: boolean }[] = [];
  let at = 0;
  let isTyped = false;
  const keep = (end: number): void => {
    for (; at < end; at++) if (before[at] !== null && old[at].trim() !== '') want.push({ letter: old[at], look: before[at] ?? '', isNew: false });
  };
  own.iterChanges((from, to, _start, _end, inserted) => {
    keep(Math.min(from - low, old.length));
    const text = inserted.toString();
    isTyped ||= text.trim() !== '';
    const look = `${before[from - low - 1] ?? ''} ${before.slice(Math.max(0, from - low)).find((each) => each !== null) ?? ''}`;
    for (const letter of text.replace(/\s/g, '')) want.push({ letter, look, isNew: true });
    at = Math.max(at, to - low);
  });
  keep(old.length);
  /** As it stands: read once, by whoever asks. */
  const asItIs = reading ?? read(parse, now);
  const isCome = doc.length - oldDoc.length === own.newLength - own.length;
  const isAsSeen = (escapes: readonly number[]): boolean => {
    let text = '';
    let last = 0;
    for (const each of escapes) {
      text += `${now.slice(last, each)}\\`;
      last = each;
    }
    text += now.slice(last);
    const after = escapes.length === 0 ? asItIs : read(parse, text);
    const places = [...after.keys()].filter((each) => after[each] !== null && text[each].trim() !== '');
    return (
      places.length === want.length &&
      want.every(({ letter, look, isNew }, i) => {
        const its = after[places[i]] ?? '';
        if (text[places[i]] !== letter) return false;
        /** What a deletion takes a look from is its own affair, and so is the look a letter came with; one that nobody asked for is not. */
        return its === look || (isNew ? !isCome : !isTyped && its.split(' ').every((each) => look.includes(each))) || (isNew && its.split(' ').every((each) => look.includes(each)));
      })
    );
  };
  if (isAsSeen([])) return [];
  const signs = [...asItIs.keys()].filter((each) => PUNCTUATION.test(now[each]));
  /** What is tried is read anew each time: fewer in a long text, or one letter would take a fifth of a second. */
  let left = Math.max(3, Math.min(48, 60000 / now.length));
  /** Every backtick of a run gets one: Markdown begins code at a backtick behind one that has a `\`, and the parser here does not. */
  const whole = (some: readonly number[]): number[] => signs.filter((at) => some.some((each) => at === each || (now[each] === '`' && /^`+$/.test(now.slice(Math.min(at, each), Math.max(at, each) + 1)))));
  const inText = (escapes: readonly number[]): number[] => escapes.map((each) => low + each);
  const helps = (some: readonly number[]): number[] | null => {
    const escapes = left-- > 0 ? whole(some) : [];
    return escapes.length > 0 && isAsSeen(escapes) ? inText(escapes) : null;
  };
  /** The typed ones first, then what the line begins with, then the nearest, on the other lines too. */
  const [start, end] = [place[0] - low, place[1] - low];
  const line = now.lastIndexOf('\n', start - 1) + 1;
  const typed = signs.filter((each) => each >= start && each < end);
  const first = signs.filter((each) => each >= line).slice(0, 1);
  /** Its like before others: a backtick pairs with one however far away, and no `\` helps in the code between. */
  const isOther = (each: number): number => (now[each] === now[typed[0]] ? 0 : now.length);
  const rest = [...signs].sort((a, b) => isOther(a) + Math.abs(start - a) - isOther(b) - Math.abs(start - b)).slice(0, 24);
  /** What a `<` begins is ended there: a `\` further in is one that a reader of HTML may show. */
  const tag = /<[^<>]*$/.exec(now.slice(0, start));
  const tried = [...new Set([...(tag === null || !signs.includes(tag.index) ? [] : [tag.index]), ...typed, ...first, ...rest])];
  /** One, and then two, as `\` and a star typed behind it. */
  for (const some of [...tried.map((each) => [each]), ...tried.slice(1).map((each) => [tried[0], each])]) {
    const found = helps(some);
    if (found !== null) return found;
  }
  /** All of them, but what has a `\` already. */
  const isWritten = (each: number): boolean => now[each] === '\\' && asItIs[each] === null;
  const all = signs.filter((each) => !isWritten(each) && !isWritten(each - 1));
  return isAsSeen(all) ? inText(all) : [];
};

const codeAt = (state: EditorState, at: number): SyntaxNode | null => {
  for (let node: SyntaxNode | null = syntaxTree(state).resolveInner(at, 0); node !== null; node = node.parent) if (node.name === 'InlineCode' && node.from < at && node.to > at) return node;
  return null;
};
const isCode = (state: EditorState, at: number): boolean => codeAt(state, at) !== null || isRaw(state, at);

/** A backtick in code would end it: the code gets longer signs, and at its edge the backtick stands beside it. */
const tickIn = (state: EditorState, code: SyntaxNode, at: number): TransactionSpec => {
  const { from, to } = code;
  const length = code.getChild('CodeMark')!.to - from;
  const isStart = at === from + length;
  if (isStart || at === to - length) return { changes: { from: isStart ? from : to, insert: '\\`' }, selection: { anchor: (isStart ? from : to) + 2 } };
  const words = `${state.sliceDoc(from + length, at)}\`${state.sliceDoc(at, to - length)}`;
  const runs = (words.match(/`+/g) ?? []).map((run) => run.length);
  let more = 0;
  while (runs.includes(length + more)) more++;
  const signs = '`'.repeat(more);
  return { changes: [{ from, insert: signs }, { from: at, insert: '`' }, { from: to, insert: signs }], selection: { anchor: at + more + 1 } };
};

/** What the person did, before any rule wrote it another way. */
export const OWN = Annotation.define<ChangeSet>();
const asked = Prec.lowest(
  EditorState.transactionFilter.of((transaction) => {
    const { changes } = transaction;
    const event = transaction.annotation(Transaction.userEvent);
    let isOwn = event === 'input.type' || event === 'input';
    /** A line break that brings more, a quote's `> `, is a key's own. */
    if (event === 'input') changes.iterChanges((_a, _b, _start, _end, inserted) => (isOwn &&= inserted.toString().trim() === ''));
    return isOwn ? [transaction, { annotations: OWN.of(changes) }] : transaction;
  }),
);

const WRITTEN = StateEffect.define<number[]>();
/** The `\` written here, while they stand: one that was in the text is never taken out. */
const allWritten = StateField.define<number[]>({
  create: () => [],
  update: (all, { changes, docChanged, effects }) => {
    const kept = docChanged ? all.flatMap((at) => changes.mapPos(at, 1, MapMode.TrackAfter) ?? []) : all;
    const more = effects.flatMap((each) => (each.is(WRITTEN) ? each.value : []));
    return more.length === 0 ? kept : [...kept, ...more];
  },
});

type Pending = { state: EditorState; changes: ChangeSet };
const LOOKED = StateEffect.define<null>();
/** The text before an input method began, and what changed since. */
const PENDING = StateField.define<Pending | null>({
  create: () => null,
  update: (was, transaction) => {
    const { changes, docChanged, effects, startState } = transaction;
    if (effects.some((each) => each.is(LOOKED))) return null;
    /** Signs that a rule wrote since, as those of a look that was asked for before the word, are not the person's: it stays as it is. */
    const own = transaction.annotation(OWN);
    if (was !== null) return !docChanged ? was : /^(?:input\.type|delete)/.test(transaction.annotation(Transaction.userEvent) ?? '') && (own === undefined || own === changes) ? { state: was.state, changes: was.changes.compose(changes) } : null;
    return docChanged && transaction.isUserEvent('input.type.compose') && !isCode(startState, startState.selection.main.head) ? { state: startState, changes } : null;
  },
});

/** Behind the end of code that stands there a letter would make a line of the code of it: the way to a paragraph under it. Null elsewhere, and behind an end just typed by hand. */
const belowEnd = (state: EditorState): { changes: { from: number; to: number; insert: string }; selection: { anchor: number } } | null => {
  const { doc, selection: { main: { empty, head } } } = state;
  const { from, to, text } = doc.lineAt(head);
  const [, lead = '', sign] = /^([\s>]*)(`{3,}|~{3,})\s*$/.exec(text) ?? [];
  if (!empty || head !== to || sign === undefined || state.field(ended)?.from === from) return null;
  const start = from + lead.length;
  const code = has(syntaxTree(state), start, 'FencedCode');
  if (code === null || code.from === start || code.lastChild?.from !== start) return null;
  const at = start + sign.length;
  /** What stands right under it stays a paragraph of its own. */
  const isClose = to < doc.length && /[^\s>]/.test(doc.lineAt(to + 1).text);
  return { changes: { from: at, to, insert: `\n${lead}${isClose ? `\n${lead.trimEnd()}` : ''}` }, selection: { anchor: at + 1 + lead.length } };
};

const stays = (parse: Parse): Extension => {
  const kept = (transaction: Transaction): TransactionSpec | readonly TransactionSpec[] => {
    const { startState: state, docChanged, newSelection } = transaction;
    let { changes, newDoc } = transaction;
    let made: TransactionSpec = transaction;
    const event = transaction.annotation(Transaction.userEvent) ?? '';
    if (!docChanged || !/^(?:input$|input\.type$|delete)/.test(event) || newSelection.ranges.length > 1) return transaction;
    const { main } = state.selection;
    /** A word that was composed is looked at when it is done, with what came since. */
    if (state.field(PENDING) !== null || (state.field(isStars) && newDoc.sliceString(main.head, newSelection.main.head).trim() !== '')) return transaction;
    /** Whether all of it was typed at the caret: a keyboard may correct a word elsewhere. */
    let isAtCaret = event === 'input.type';
    changes.iterChangedRanges((from, to) => (isAtCaret &&= from === main.head && to === main.head));
    const below = isAtCaret ? belowEnd(state) : null;
    const letters = below === null ? '' : newDoc.sliceString(main.head, newSelection.main.head);
    if (below !== null && letters.trim() !== '') {
      /** As if it was typed there. */
      const { state: under } = state.update({ ...below, filter: false });
      const { anchor } = below.selection;
      const typedThere = under.changes({ from: anchor, insert: letters });
      const spec = { changes: typedThere, selection: { anchor: anchor + letters.length }, annotations: OWN.of(typedThere), scrollIntoView: true, userEvent: event };
      const next = under.update({ ...spec, filter: false });
      const all = [kept(next)].flat();
      return [below, ...all.map((each) => ({ ...(each === next ? spec : each), sequential: true }))];
    }
    if (isCode(state, main.head)) {
      const code = codeAt(state, main.head);
      let isTick = false;
      transaction.annotation(OWN)?.iterChanges((from, to, _start, _end, inserted) => (isTick = from === to && from === main.head && inserted.toString() === '`'));
      return code !== null && isTick ? { ...tickIn(state, code, main.head), scrollIntoView: true, userEvent: event } : transaction;
    }
    const own = transaction.annotation(OWN);
    if (own === undefined && event === 'input') return transaction;
    /** Between a `\` out of sight and its sign there is no place: a letter goes before both. */
    const { head } = main;
    if (main.empty && own === changes && syntaxTree(state).resolveInner(head, 0).name === 'Escape') {
      changes = state.changes({ from: head - 1, insert: newDoc.sliceString(head, newSelection.main.head) });
      newDoc = changes.apply(state.doc);
      made = { changes, selection: { anchor: newSelection.main.head - 1 }, scrollIntoView: true, userEvent: event };
    }
    let [from, to] = [newDoc.length, 0];
    changes.iterChanges((_a, _b, start, end) => {
      [from, to] = [Math.min(from, start), Math.max(to, end)];
    });
    const line = newDoc.lineAt(from);
    const over = newDoc.sliceString(line.from, from);
    const typed = newDoc.sliceString(from, to);
    const [low, high] = linesAround(state, newDoc, from, to);
    const text = newDoc.sliceString(low, high);
    if (!SIGNS.test(text)) return made;
    /** No `\` helps against the fourth space, which makes code of what comes behind it. */
    const [lead] = /^ */.exec(line.text)!;
    if (typed === ' ' && over.trim() === '' && lead.length > 3) return read(parse, `${newDoc.sliceString(low, line.from) + lead}x`).at(-1)?.includes('CodeBlock') === true ? [] : transaction;
    const mine = state.field(allWritten).map((each) => changes.mapPos(each, 1));
    /** A stretch of the page's own (`./raw`) that this letter closed: nothing in it is a sign, and what was written before one while it was open goes. */
    const reading = read(parse, text);
    const isIn = (each: number): boolean => reading[each - low]?.includes('Entity') === true;
    if (isIn(to - 1) && !/&#?\w+;$/.test(over + typed)) {
      const off = mine.filter((each) => isIn(each) && newDoc.sliceString(each, each + 1) === '\\');
      return off.length === 0 ? made : [made, { changes: off.map((each) => ({ from: each, to: each + 1 })), sequential: true }];
    }
    const escapes = escapesFor(parse, state, state.doc, newDoc, own ?? changes, [from, to], reading);
    if (escapes.length > 0) return [made, { changes: escapes.map((at) => ({ from: at, insert: '\\' })), effects: WRITTEN.of(escapes.map((at, i) => at + i)), sequential: true }];
    /** A sign alone at a line's start is one, and is none before a letter: `#1`, `-5`, `3.14`. */
    const lone = /^\s*\d*(?=\\[#+*.)=-]+$)/.exec(over);
    const at = line.from + (lone?.[0].length ?? 0);
    if (lone !== null && /^[\p{L}\p{N}]/u.test(typed) && mine.includes(at)) {
      const without = read(parse, text.slice(0, at - low) + text.slice(at + 1 - low));
      if (reading[at - low] === null && without.every((each, index) => each === reading[index < at - low ? index : index + 1])) return [made, { changes: { from: at, to: at + 1 }, sequential: true }];
    }
    return made;
  };
  return EditorState.transactionFilter.of(kept);
};

/** The signs of another look may stand right before one: `**_both_**`. */
const WORDS = /(?:^|[\s([{"'“‘«])([*_~]*?)(\*{1,3}|_{1,3}|~~|`)((?:(?!\2)[^\s]|[^\s](?:(?!\2).)*[^\s]))\2$/;
/** A link or an image: its words, and an address with no space in it, but a title behind one. */
const LINK = /(?:^|[\s([{"'“‘«])[*_~]*(\[(?=[^\]])|!\[)((?:[^[\]]|\[[^[\]]*\])*)\]\(((?:[^\s()<>\\]|\([^\s()<>\\]*\))+)(?: (?:"[^"]*"|'[^']*'))?\)$/;
/** At most two digits: `2024. A year` is a year. */
const LINE = /^(?:[-*+] |\d{1,2}[.)] |#{1,6} |> |\[[ xX]\] |---|\*\*\*)$/;
const ITEM = /^[\s>]*(?:[-*+]|\d+[.)]) +$/;
const FENCE = /^(`{3,}|~{3,}) ?([\w+#.-]*)$/;

const has = (tree: Tree, at: number, name: string): SyntaxNode | null => {
  for (let node: SyntaxNode | null = tree.resolveInner(at, 1); node !== null; node = node.parent) if (node.name.replace(/\d$/, '') === name) return node;
  return null;
};

/** A row of a table: where its line begins, and its text with the bars as bars. Null where it is none. */
const rowAt = (doc: Text, number: number): { from: number; to: number; text: string; cells: number } | null => {
  const { from, to, text } = doc.line(Math.max(1, number));
  const plain = text.trimEnd().replace(/\\(?=[|:-])/g, '');
  return number > 0 && /^\|.*\|$/.test(plain) ? { from, to, text: plain, cells: plain.split('|').length - 2 } : null;
};
/** The line of dashes under a row makes a table of the two, with a row to write in; a row right under a table is its next. A gap may be between. */
const tableAt = (state: EditorState, parse: Parse, head: number): TransactionSpec | null => {
  const { doc } = state;
  const { number, to } = doc.lineAt(head);
  const row = head === to ? rowAt(doc, number) : null;
  const over = rowAt(doc, number - 1) ?? (number > 2 && doc.line(number - 1).length === 0 ? rowAt(doc, number - 2) : null);
  if (row === null || over === null || over.cells !== row.cells) return null;
  const { cells, text } = row;
  const table = has(syntaxTree(state), over.from, 'Table');
  let [low, from, insert, back] = [linesAround(state, doc, over.from, over.from)[0], over.from, `${over.text}\n${text}\n|${'  |'.repeat(cells)}`, 3 * cells - 1];
  /** The row that was ready is taken for it. */
  if (table !== null) [low, from, insert, back] = [table.from, /^[\s|]*$/.test(over.text) ? over.from - 1 : over.to, `\n${text}`, 2];
  const next = state.sliceDoc(low, from) + insert;
  if (next === state.sliceDoc(low, to) || has(parse(next), (table?.from ?? from) - low, 'Table')?.to !== next.length) return null;
  return { changes: { from, to, insert }, selection: { anchor: from + insert.length - back } };
};

const STARS = StateEffect.define<null>();
/** Whether three stars became a line across a moment ago: a letter behind them makes them stars again, as those of `***both***`. */
export const isStars = StateField.define<boolean>({
  create: () => false,
  update: (was, { effects, docChanged, selection }) => effects.some((each) => each.is(STARS)) || (was && !docChanged && selection === undefined),
});

/** An end of code that was typed by hand: where its line begins, and whether it took the place of the one under it. */
type End = { from: number; took: boolean } | null;
const ENDED = StateEffect.define<End>();
/** The end typed last, while the caret is on its line. */
const ended = StateField.define<End>({
  create: () => null,
  update: (was, transaction) => {
    const { changes, docChanged, effects, newDoc, newSelection, selection } = transaction;
    for (const each of effects) if (each.is(ENDED)) return each.value;
    if (!docChanged) return selection === undefined ? was : null;
    const { head } = newSelection.main;
    const { from, to, text } = newDoc.lineAt(head);
    if (was !== null && changes.mapPos(was.from, -1) === from) return { from, took: was.took && !transaction.isUserEvent('undo') };
    return head === to && transaction.isUserEvent('input.type') && /^[\s>]*(?:`{3,}|~{3,})$/.test(text) ? { from, took: false } : null;
  },
});
/** An end of code typed right over the one that was there takes its place, or that one would open code anew. With a letter behind it, it is a line of the code, and the end comes back. */
const endAt = (state: EditorState, head: number): TransactionSpec | null => {
  const { doc } = state;
  const { from, to, text } = doc.lineAt(head);
  const [, sign, more = ''] = /^(`{3,}|~{3,})(.*)$/.exec(text) ?? [];
  if (head !== to || sign === undefined) return null;
  const own = state.field(ended);
  if (own?.from === from && own.took) return more.trim() === '' ? null : { changes: { from: to, insert: `\n${sign}` }, effects: ENDED.of(null) };
  if (more !== '' || to === doc.length) return null;
  const under = doc.lineAt(to + 1);
  const code = under.text === sign ? has(syntaxTree(state), from, 'FencedCode') : null;
  return code !== null && code.from < from && code.to === to ? { changes: { from: to, to: under.to }, effects: ENDED.of({ from, took: true }) } : null;
};

/** What was just finished at the caret, turned; null where it is no such thing, or would not read as one. */
const turnAt = (state: EditorState, { parse, opens }: Given): TransactionSpec | null => {
  const { head, empty } = state.selection.main;
  if (!empty) return null;
  const end = endAt(state, head);
  if (end !== null || isCode(state, head)) return end;
  const { from, to } = state.doc.lineAt(head);
  const letter = state.sliceDoc(head - 1, head);
  if (letter === '|') return tableAt(state, parse, head);
  if (!/[*_~`\s)-]/.test(letter) || !PUNCTUATION.test(state.sliceDoc(from, head))) return null;
  const [low, high] = linesAround(state, state.doc, head, head);
  const text = state.sliceDoc(low, high);
  const reading = read(parse, text);
  const [line, caret] = [from - low, head - low];
  /** The line as it is seen, up to the caret, and where each of its characters is. */
  const places: number[] = [];
  for (let at = line; at < caret; at++) if (reading[at] !== null) places.push(at);
  const seen = places.map((at) => text[at]).join('');
  const startOf = (index: number): number => (index > 0 ? places[index - 1] + 1 : line);
  /** Where a sign that is seen begins, with the `\` before it. */
  const signAt = (index: number): number => places[index] - (reading[places[index] - 1] === null && text[places[index] - 1] === '\\' ? 1 : 0);
  const start = seen.trimStart();
  const isRule = /^(?:-|\*){3}$/.test(start);
  if (LINE.test(start) && (!isRule || head === to)) {
    const at = places[seen.length - start.length];
    const own = text[at - 1] === '\\' && at > line ? at - 1 : at;
    const next = text.slice(0, own) + start + text.slice(caret);
    const isTask = start[0] === '[';
    const name = isTask ? 'Task' : start[0] === '#' ? 'ATXHeading' : start[0] === '>' ? 'Blockquote' : isRule ? 'HorizontalRule' : 'ListItem';
    /** Already so, or not to be so here: in an item it is how its words begin. */
    if (next === text || !(isTask ? ITEM : /^[\s>]*$/).test(text.slice(line, own)) || has(parse(next), own, name) === null) return null;
    return { changes: { from: low + own, to: head, insert: start }, selection: { anchor: low + own + start.length }, effects: start === '***' ? STARS.of(null) : [] };
  }
  const made = (open: number, insert: string, name: string): TransactionSpec | null => {
    const lead = signAt(open);
    const next = text.slice(0, lead) + insert + text.slice(caret);
    /** All that was written, and nothing more. */
    if (next === text || has(parse(next), lead, name)?.to !== lead + insert.length) return null;
    return { changes: { from: low + lead, to: head, insert }, selection: { anchor: low + lead + insert.length } };
  };
  if (seen.endsWith(')')) {
    const [all, opener, words, address] = LINK.exec(seen) ?? [''];
    if (all === '' || !opens(address)) return null;
    const open = seen.length - all.length + all.indexOf(opener);
    const middle = open + opener.length + words.length;
    return made(open, opener + text.slice(startOf(open + opener.length), signAt(middle)) + seen.slice(middle), opener === '[' ? 'Link' : 'Image');
  }
  if (/[\p{L}\p{N}]/u.test(text.slice(caret, caret + 1))) return null;
  /** The backticks in sight are of no code yet: two or more go on until as many come. */
  const ticks = [...seen.matchAll(/`+/g)];
  const longer = ticks.find(([run]) => run.length > 1);
  if (longer !== undefined && seen.endsWith('`')) {
    const [{ index }, last] = [longer, ticks.at(-1)![0]];
    const body = seen.slice(index + last.length, -last.length);
    return longer[0] === last && body.trim() !== '' && /^$|[\s([{"'“‘«*_~]/.test(seen.slice(index - 1, index)) ? made(index, last + body + last, 'InlineCode') : null;
  }
  const [, before = '', sign, words] = WORDS.exec(seen) ?? [];
  /** Two stars before a third are not finished by two. */
  if (sign === undefined || words[0] === sign[0] || before.endsWith(sign[0])) return null;
  const open = seen.length - words.length - 2 * sign.length;
  const body = sign === '`' ? words : text.slice(startOf(open + sign.length), signAt(seen.length - sign.length));
  return made(open, sign + body + sign, { '`': 'InlineCode', '~~': 'Strikethrough' }[sign] ?? (sign.length === 2 ? 'StrongEmphasis' : 'Emphasis'));
};

/** Three backticks or tildes, and a language: with Enter behind them the code between two such lines. */
export const fenced = (view: EditorView, parse: Parse): boolean => {
  const { state } = view;
  const { from, to, text } = state.doc.lineAt(state.selection.main.head);
  const [, sign, language] = FENCE.exec(text.replace(/\\(?=[!-/:-@[-`{-~])/g, '')) ?? [];
  if (sign === undefined || !state.selection.main.empty || state.selection.main.head !== to) return false;
  const insert = `${sign}${language}\n`;
  const [low] = linesAround(state, state.doc, from, to);
  if (has(parse(state.sliceDoc(low, from) + insert), from - low, 'FencedCode') === null) return false;
  view.dispatch({ changes: { from, to, insert: `${insert}\n${sign}` }, selection: { anchor: from + insert.length }, annotations: isolateHistory.of('full'), scrollIntoView: true, userEvent: 'input.format' });
  return true;
};

/** A word that an input method wrote behind an end of code (`at`), taken out and typed anew under it, in one step. Its place is that of the change: the caret may be elsewhere by now, and stays there. Null where anything else changed. */
const goneBelow = (state: EditorState, changes: ChangeSet, at: { from: number; to: number }): TransactionSpec | null => {
  const { doc, selection } = state;
  const all: number[][] = [];
  changes.iterChangedRanges((...range) => all.push(range));
  if (all.length !== 1) return null;
  const [[was, wasTo, start, end]] = all;
  const insert = doc.sliceString(start, end).trim();
  if (was < at.from || wasTo > at.to || insert === '') return null;
  const { from } = at;
  const out = state.update({ changes: { from, to: end + at.to - wasTo }, selection: { anchor: from }, effects: LOOKED.of(null), filter: false });
  const typed = out.state.update({ changes: { from, insert }, selection: { anchor: from + insert.length }, userEvent: 'input.type' });
  const { main, ranges } = selection;
  const isThere = ranges.length === 1 && main.empty && main.head >= start && main.head <= end;
  return {
    changes: out.changes.compose(typed.changes),
    selection: isThere ? typed.newSelection : selection.map(out.changes).map(typed.changes),
    effects: [LOOKED.of(null), ...typed.effects],
    scrollIntoView: isThere,
    userEvent: 'input.type.signs',
  };
};

/** What an input method wrote is looked at once, when it is done: a word it is writing is not to be touched. */
const composed = (given: Given): Extension =>
  EditorView.domEventHandlers({
    compositionend: (_event, view) => {
      setTimeout(() => {
        const pending = view.state.field(PENDING, false);
        if (pending == null || view.composing) return;
        const { doc } = view.state;
        const below = belowEnd(pending.state);
        if (below !== null) {
          const moved = goneBelow(view.state, pending.changes, below.changes);
          view.dispatch(moved ?? { effects: LOOKED.of(null), userEvent: 'input.type.signs' });
          if (moved?.scrollIntoView === true) turn(view, given);
          return;
        }
        let [from, to] = [doc.length, 0];
        pending.changes.iterChangedRanges((_a, _b, start, end) => ([from, to] = [Math.min(from, start), Math.max(to, end)]));
        const isLeft = from > to;
        const escapes = isLeft ? [] : escapesFor(given.parse, view.state, pending.state.doc, doc, pending.changes, [from, to]);
        view.dispatch({ changes: escapes.map((at) => ({ from: at, insert: '\\' })), effects: LOOKED.of(null), userEvent: 'input.type.signs' });
        turn(view, given);
      }, 100);
      return false;
    },
  });

const turn = (view: EditorView, given: Given): void => {
  const turned = turnAt(view.state, given);
  if (turned !== null) view.dispatch({ ...turned, annotations: isolateHistory.of('full'), scrollIntoView: true, userEvent: 'input.format' });
};

export const typedSigns = (given: Given): Extension => [
  allWritten,
  PENDING,
  isStars,
  ended,
  asked,
  stays(given.parse),
  composed(given),
  /** The last to hear of a letter: one that hears of it later would be told of the text before the turn after the one behind it. */
  Prec.lowest(
    EditorView.updateListener.of(({ docChanged, transactions, view }) => {
      if (docChanged && transactions.some((each) => each.annotation(Transaction.userEvent) === 'input.type')) turn(view, given);
    }),
  ),
];
