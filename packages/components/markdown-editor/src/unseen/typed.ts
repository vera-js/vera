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
import type { SyntaxNode } from '@lezer/common';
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
  const inText = (escapes: readonly number[]): number[] => escapes.map((each) => low + each);
  const signs = [...asItIs.keys()].filter((each) => PUNCTUATION.test(now[each]));
  /** What is tried is read anew each time: fewer in a long text, or one letter would take a fifth of a second. */
  let left = Math.max(3, Math.min(48, 60000 / now.length));
  const helps = (escapes: readonly number[]): boolean => left-- > 0 && isAsSeen(escapes);
  /** The typed ones first, then what the line begins with, then the nearest, on the other lines too. */
  const [start, end] = [place[0] - low, place[1] - low];
  const line = now.lastIndexOf('\n', start - 1) + 1;
  const typed = signs.filter((each) => each >= start && each < end);
  const first = signs.filter((each) => each >= line).slice(0, 1);
  /** Its like before others: a backtick pairs with one however far away, and no `\` helps in the code between. */
  const isOther = (each: number): number => (now[each] === now[typed[0]] ? 0 : now.length);
  const rest = [...signs].sort((a, b) => isOther(a) + Math.abs(start - a) - isOther(b) - Math.abs(start - b)).slice(0, 24);
  const tried = [...new Set([...typed, ...first, ...rest])];
  for (const each of tried) if (helps([each])) return inText([each]);
  /** As `\` and a star typed behind it. */
  for (const each of tried.slice(1)) {
    const both = [tried[0], each].sort((a, b) => a - b);
    if (helps(both)) return inText(both);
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

type Pending = { doc: Text; changes: ChangeSet };
const LOOKED = StateEffect.define<null>();
/** The text before an input method began, and what changed since. */
const PENDING = StateField.define<Pending | null>({
  create: () => null,
  update: (was, transaction) => {
    const { changes, docChanged, effects, startState } = transaction;
    if (effects.some((each) => each.is(LOOKED))) return null;
    /** Signs that a rule wrote since, as those of a look that was asked for before the word, are not the person's: it stays as it is. */
    const own = transaction.annotation(OWN);
    if (was !== null) return !docChanged ? was : /^(?:input\.type|delete)/.test(transaction.annotation(Transaction.userEvent) ?? '') && (own === undefined || own === changes) ? { doc: was.doc, changes: was.changes.compose(changes) } : null;
    return docChanged && transaction.isUserEvent('input.type.compose') && !isCode(startState, startState.selection.main.head) ? { doc: startState.doc, changes } : null;
  },
});

const stays = (parse: Parse): Extension =>
  EditorState.transactionFilter.of((transaction): TransactionSpec | readonly TransactionSpec[] => {
    const { startState: state, docChanged, newSelection } = transaction;
    let { changes, newDoc } = transaction;
    let made: TransactionSpec = transaction;
    const event = transaction.annotation(Transaction.userEvent) ?? '';
    if (!docChanged || !/^(?:input$|input\.type$|delete)/.test(event) || newSelection.ranges.length > 1) return transaction;
    const { main } = state.selection;
    /** A word that was composed is looked at when it is done, with what came since. */
    if (state.field(PENDING) !== null) return transaction;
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
  });

const WORDS = /(?:^|[\s([{"'“‘«])(\*\*|~~|\*|_|`)((?:(?!\1)[^\s]|[^\s](?:(?!\1).)*[^\s]))\1$/;
const LINE = /^(?:[-*] |1[.)] |#{1,6} |---)$/;

/** What was just finished at the caret, turned; null where it is no such thing, or would not read as one. */
const turnAt = (state: EditorState, parse: Parse): TransactionSpec | null => {
  const { head, empty } = state.selection.main;
  if (!empty || isCode(state, head)) return null;
  const { from, to } = state.doc.lineAt(head);
  if (!/[*_~`\s-]/.test(state.sliceDoc(head - 1, head)) || !PUNCTUATION.test(state.sliceDoc(from, head))) return null;
  const [low, high] = linesAround(state, state.doc, head, head);
  const text = state.sliceDoc(low, high);
  const reading = read(parse, text);
  const [line, caret] = [from - low, head - low];
  /** The line as it is seen, up to the caret, and where each of its characters is. */
  const places: number[] = [];
  for (let at = line; at < caret; at++) if (reading[at] !== null) places.push(at);
  const seen = places.map((at) => text[at]).join('');
  const startOf = (index: number): number => (index > 0 ? places[index - 1] + 1 : line);
  const reads = (next: string, name: string, at: number): boolean => {
    for (let node: SyntaxNode | null = parse(next).resolveInner(at, 1); node !== null; node = node.parent) if (node.name.startsWith(name)) return true;
    return false;
  };
  const start = seen.trimStart();
  if (LINE.test(start) && (start !== '---' || head === to)) {
    const at = places[seen.length - start.length];
    const own = text[at - 1] === '\\' && at > line ? at - 1 : at;
    const next = text.slice(0, own) + start + text.slice(caret);
    const name = start[0] === '#' ? 'ATXHeading' : start === '---' ? 'HorizontalRule' : 'ListItem';
    /** Already so, or not to be so here: in an item it is how its words begin. */
    if (next === text || !/^[\s>]*$/.test(text.slice(line, own)) || !reads(next, name, own)) return null;
    return { changes: { from: low + own, to: head, insert: start }, selection: { anchor: low + own + start.length } };
  }
  const found = WORDS.exec(seen);
  if (found === null || /[\p{L}\p{N}]/u.test(text.slice(caret, caret + 1))) return null;
  const [, sign, words] = found;
  const open = seen.length - words.length - 2 * sign.length;
  const [begin, inner, close] = [startOf(open), startOf(open + sign.length), startOf(seen.length - sign.length)];
  const body = sign === '`' ? words : text.slice(inner, close);
  const lead = begin < places[open] && text[begin] !== '\\' ? places[open] : begin;
  const next = text.slice(0, lead) + sign + body + sign + text.slice(caret);
  if (next === text || !reads(next, { '**': 'Strong', '~~': 'Strike', '`': 'InlineCode' }[sign] ?? 'Emphasis', lead)) return null;
  return { changes: { from: low + lead, to: head, insert: sign + body + sign }, selection: { anchor: low + lead + body.length + 2 * sign.length } };
};

/** What an input method wrote is looked at once, when it is done: a word it is writing is not to be touched. */
const composed = (parse: Parse): Extension =>
  EditorView.domEventHandlers({
    compositionend: (_event, view) => {
      setTimeout(() => {
        const pending = view.state.field(PENDING, false);
        if (pending == null || view.composing) return;
        const { doc } = view.state;
        let [from, to] = [doc.length, 0];
        pending.changes.iterChangedRanges((_a, _b, start, end) => ([from, to] = [Math.min(from, start), Math.max(to, end)]));
        const isLeft = from > to;
        const escapes = isLeft ? [] : escapesFor(parse, view.state, pending.doc, doc, pending.changes, [from, to]);
        view.dispatch({ changes: escapes.map((at) => ({ from: at, insert: '\\' })), effects: LOOKED.of(null), userEvent: 'input.type.signs' });
        turn(view, parse);
      }, 100);
      return false;
    },
  });

const turn = (view: EditorView, parse: Parse): void => {
  const turned = turnAt(view.state, parse);
  if (turned !== null) view.dispatch({ ...turned, annotations: isolateHistory.of('full'), scrollIntoView: true, userEvent: 'input.format' });
};

export const typedSigns = ({ parse }: Given): Extension => [
  allWritten,
  PENDING,
  asked,
  stays(parse),
  composed(parse),
  /** The last to hear of a letter: one that hears of it later would be told of the text before the turn after the one behind it. */
  Prec.lowest(
    EditorView.updateListener.of(({ docChanged, transactions, view }) => {
      if (docChanged && transactions.some((each) => each.annotation(Transaction.userEvent) === 'input.type')) turn(view, parse);
    }),
  ),
];
