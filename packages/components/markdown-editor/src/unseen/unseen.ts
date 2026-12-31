/**
 * **Editing beside signs that are never seen**, which `./live` loads for `symbols="never"`. What a person takes out is what they see, and what they had stays what it
 * was: a sign goes only with all that it is about, a key steps over a letter and never over nothing, and an edit after which Markdown would read a sign as itself
 * is written another way:
 *
 * - `**a **` is not bold. A space at the edge stands outside the signs, and the next letter typed goes in with it.
 * - Bold does not go on in the next paragraph. Enter in it ends it there, and begins it again.
 * - One line break is no paragraph. Enter writes the empty line too, and that is a gap (`gaps.ts`), which every key passes.
 * - What a line begins with, a heading's sign, a bullet, a number, a quote's bar, is one thing (`drawn.ts`): the caret stands behind it, and Backspace there takes it whole.
 *
 * It is a filter on what the editor is about to do, so a key, a touch keyboard, a cut and a drag all come by here, and each is one undo step.
 */
import { cursorCharLeft, cursorCharRight, deleteGroupBackward, deleteGroupForward, isolateHistory, selectCharLeft, selectCharRight } from '@codemirror/commands';
import { syntaxTree } from '@codemirror/language';
import { Annotation, ChangeSet, EditorSelection, EditorState, findClusterBreak, Prec, StateEffect, StateField, Transaction } from '@codemirror/state';
import type { AnnotationType, Extension, Text, TransactionSpec } from '@codemirror/state';
import { Direction, keymap } from '@codemirror/view';
import type { Command, EditorView } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import type { Sign } from '../live/styling.js';
import type { Given } from '../live/live.js';
import { copied } from './copied.js';
import { nextLooks } from './next.js';
import { tables } from './tables.js';
export { tablesReady } from './tables.js';
import { fenced, isStars, OWN, typedSigns } from './typed.js';
import { DIVIDER, drawn, lineSignsOf, underlineSigns } from './drawn.js';
import type { LineSign } from './drawn.js';
import { isEmpty, isGap, isRaw, quoteOf } from './gaps.js';

type Range = { from: number; to: number };
/** The signs of bold, italic and strikethrough: the ones a space or a letter beside them can undo. */
const LOOK = /^[*_~]+$/;
const LOOK_OR_CODE = /^(?:[*_~]+|`+)$/;
const LETTER = /^[\p{L}\p{N}\p{M}]/u;
/** The signs out of sight on the line of a place. */
export type SignsOf = (state: EditorState, at: number) => (Sign & Partial<LineSign>)[];

/** Whether these signs are all there is between two places. */
const isOnly = (signs: readonly Range[], from: number, to: number): boolean =>
  signs.reduce((rest, sign) => rest - Math.max(0, Math.min(to, sign.to) - Math.max(from, sign.from)), to - from) <= 0;
/** The place on the other side of the signs beside `at`. */
const past = (signs: readonly Range[], at: number, forward: boolean): number => {
  const next = signs.find((sign) => (forward ? sign.from : sign.to) === at);
  return next === undefined ? at : past(signs, forward ? next.to : next.from, forward);
};
/** Those the signs belong to, the inner ones first. */
const ownersOf = (signs: readonly Sign[]): [from: number, to: number][] =>
  [...new Map(signs.map(({ owner }) => [owner.join(), owner])).values()].sort((a, b) => a[1] - a[0] - (b[1] - b[0]));
/** Those an edit may touch: on its first line and its last, and on the lines beside these, which a key may join, over a gap too. */
const near = (state: EditorState, signsOf: SignsOf, from: number, to: number): ReturnType<SignsOf> => {
  const { doc } = state;
  const [first, last] = [doc.lineAt(from).number, doc.lineAt(to).number];
  const found = [...new Set([first - 2, first - 1, first, last, last + 1, last + 2, last + 3])]
    .filter((number) => number > 0 && number <= doc.lines && ((number >= first - 1 && number <= last + 1) || isGap(state, number > last ? number - 1 : first - 1)))
    .flatMap((number) => signsOf(state, doc.line(number).from));
  /** An underline is told of by the two lines it stands between. */
  return found.filter((sign, index) => sign.isUnder !== true || found.findIndex(({ from: its }) => its === sign.from) === index);
};
const isOf = ([from, to]: readonly [number, number]) => ({ owner }: Sign): boolean => owner[0] === from && owner[1] === to;

/** The next line that way the caret can stand on. */
const aside = (state: EditorState, number: number, way: 1 | -1): number => {
  number += way;
  return isGap(state, number) ? number + way : number;
};

/** What goes when a person takes out `from` to `to` with the caret at `caret`, typing over it or not. */
const cutOf = (state: EditorState, given: ReturnType<SignsOf>, from: number, to: number, caret: number, isTyped: boolean): Range[] => {
  const { doc } = state;
  const all = given.filter(({ isRule }) => isRule !== true);
  const openers = all.filter(({ opens }) => opens === true);
  /** Backspace at the start of a heading makes it words again, and of an item too. A quote that went on is one line with the one before. */
  const own = caret >= to && to > from ? openers.find((sign) => sign.from <= from && sign.to >= to) : undefined;
  const wholeOf = ({ from: start, to: end, goesOn }: (typeof openers)[number]): Range[] => [{ from: goesOn === true ? doc.line(aside(state, doc.lineAt(start).number, -1)).to : start, to: end }];
  if (own !== undefined) return wholeOf(own);
  const signs = all.filter(({ opens }) => opens !== true);
  if (!isTyped && isOnly(all, from, to)) {
    /** A key that met a sign: the letter behind that is what was meant. */
    const forward = caret < to;
    /** Out of the middle of a sign first: something else than a key may take a part of one. */
    const met = all.find((sign) => sign.from < (forward ? to : from) && sign.to > (forward ? to : from));
    const at = past(forward ? all : signs, met === undefined ? (forward ? to : from) : forward ? met.to : met.from, forward);
    const opener = forward ? undefined : openers.find((sign) => sign.to === at);
    if (opener !== undefined) return wholeOf(opener);
    const line = doc.lineAt(at);
    const next = at === (forward ? line.to : line.from) ? at + (forward ? 1 : -1) : line.from + findClusterBreak(line.text, at - line.from, forward);
    if (forward) to = Math.min(doc.length, next);
    else from = Math.max(0, next);
  }
  /** The line break that is all that goes, but for signs. */
  const end = doc.lineAt(to).from - 1;
  const met = end >= from && isOnly(all, from, end) && isOnly(all, end + 1, to) ? end : -1;
  /** Two paragraphs are one step apart: the gap goes with its line break. */
  if (met >= 0 && !isTyped) {
    const [left, right] = [doc.lineAt(from).number, doc.lineAt(to).number];
    const isGone = caret >= to ? isGap(state, left) : isGap(state, right);
    if (isGone && caret >= to) {
      const over = left - 1;
      /** Of more than one empty line in sight the last goes, and the one before it is the gap then. */
      if (!isEmpty(doc.line(over).text) || over === 1 || isGap(state, over - 1) || !isEmpty(doc.line(over - 1).text)) from = doc.line(over).to;
    } else if (isGone) to = doc.line(aside(state, right - 1, 1)).from;
  }
  const isWords = (number: number): boolean => number > 0 && !isEmpty(doc.line(number).text);
  for (const rule of given) {
    if (rule.isRule !== true) continue;
    /** A line across goes whole. */
    if (rule.from < to && rule.to > from) [from, to] = [Math.min(from, rule.from), Math.max(to, rule.to)];
    /** A line break is not taken out where words would come to stand at it, or right over it: under them it would be the sign of a heading. It goes itself. */
    else if (met < 0) continue;
    else if (rule.to === from && isWords(doc.lineAt(to).number)) from = rule.from;
    else if (rule.from === to && (isWords(doc.lineAt(from).number) || isWords(doc.lineAt(from).number - 1))) to = rule.to;
  }
  const [first, last] = [doc.lineAt(from), doc.lineAt(to)];
  const kept: Range[] = [];
  for (const sign of openers) {
    /** A heading stays one while its line does, and is words where its line goes on from the one before. */
    if (first.from === last.from) kept.push(sign);
    else if (sign.from === to && from > first.from) to = sign.to;
  }
  /** Those the range begins or ends in: each that has no words left goes whole. What is typed over its words takes their place in it. */
  for (const owner of ownersOf(signs)) {
    const [start, end] = owner;
    if ((start >= from && end <= to) || end <= from || start >= to) continue;
    if (!isTyped && isOnly(signs, Math.min(start, from), from) && isOnly(signs, to, Math.max(end, to))) [from, to] = [Math.min(start, from), Math.max(end, to)];
    else kept.push(...signs.filter(isOf(owner)));
  }
  const cut: Range[] = [];
  let at = from;
  for (const sign of kept.filter((each) => each.to > from && each.from < to).sort((a, b) => a.from - b.from)) {
    if (sign.from > at) cut.push({ from: at, to: sign.from });
    at = Math.max(at, sign.to);
  }
  if (at < to) cut.push({ from: at, to });
  return cut;
};

/** A change, and the caret after it. */
type Made = { changes: ChangeSet; caret: number };

/** A line break where `from` to `to` is taken out: what is open there is closed before it and begun again after it. */
const broken = (state: EditorState, signs: readonly Sign[], from: number, to: number, cut: readonly Range[], insert: string): Made => {
  let [left, right] = [from, to];
  let [closing, opening] = ['', ''];
  for (const owner of ownersOf(signs)) {
    const [start, end] = owner;
    if (start >= left || end <= right) continue;
    /** At the edge of it the break stands outside. */
    if (isOnly(signs, start, left)) left = right = start;
    else if (isOnly(signs, right, end)) left = right = end;
    else {
      const textOf = (sign: Sign): string => state.sliceDoc(sign.from, sign.to);
      const its = signs.filter(isOf(owner));
      const [closers, openers] = [its.filter((sign) => sign.from >= right), its.filter((sign) => sign.to <= left)];
      /** One that goes over more lines stays one: a single line break does not end it. */
      if (closers.length === 0 || openers.length === 0) continue;
      closing += closers.map(textOf).join('');
      opening = openers.map(textOf).join('') + opening;
    }
  }
  const [first, last] = [state.doc.lineAt(left), state.doc.lineAt(right)];
  const before = closing === '' ? '' : /[ \t]*$/.exec(first.text.slice(0, left - first.from))![0];
  const after = opening === '' ? '' : /^[ \t]*/.exec(last.text.slice(right - last.from))![0];
  const changes = state.changes([
    ...cut,
    { from: left - before.length, to: left },
    { from: right, to: right + after.length },
    { from: left, insert: closing + before + insert + after + opening },
  ]);
  const caret = left < from ? from + insert.length : left > from ? changes.mapPos(left, 1) : left + closing.length + insert.length + after.length + opening.length;
  return { changes, caret };
};

/**
 * Where a letter typed at `at` goes. A look that begins or ends with other than a letter, or is written with `_`, is none with a letter right beside it (`x**(a)**`), so the
 * letter goes in with it. So it does before a star's sign in a look that three stars open (`***a** |**b** c*`): with a letter before it, it would be the end of that look.
 */
const besideOf = (doc: Text, signs: readonly Sign[], at: number, insert: string): number => {
  for (const forward of [true, false]) {
    if (!LETTER.test(forward ? insert.slice(-1) : insert)) continue;
    let to = at;
    for (let next: Sign | undefined; (next = signs.find((sign) => (forward ? sign.from === to && sign.owner[0] === to : sign.to === to && sign.owner[1] === to))) !== undefined; ) {
      if (!LOOK.test(doc.sliceString(next.from, next.to))) break;
      to = forward ? next.to : next.from;
    }
    const run = forward ? doc.sliceString(at, to) : doc.sliceString(to, at);
    const inner = forward ? doc.sliceString(to, to + 1) : doc.sliceString(to - 1, to);
    if (run !== '' && (run.includes('_') || !LETTER.test(inner) || new Set(run).size > 1 || (forward && run[0] === '*' && signs.some(({ from, owner: [start, end] }) => from === start && start < at && end > to && doc.sliceString(Math.max(0, start - 2), start + 3).includes('***'))))) return to;
  }
  return at;
};

const isBeside = ({ opens, isRule }: ReturnType<SignsOf>[number]): boolean => opens !== true && isRule !== true;
/** What is typed before what a line begins with goes behind it, and so does the caret: there is one place to the eye. */
const wordsAt = (signs: readonly Sign[], at: number): number => signs.reduce((now, sign) => (sign.opens === true && sign.from === now ? sign.to : now), at);

/** The words of a look go on at `at`, over the signs that end at `to` and the space after them, when the next letter is typed there. */
interface Going extends Range { at: number }

/** The signs that open a look, or close one, where a change left them: those side by side as one. */
const runsOf = (changes: ChangeSet, signs: readonly Sign[], doc: Text, isCloser: boolean, kind = LOOK): Range[] => {
  const runs: Range[] = [];
  for (const { from, to, owner } of signs) {
    if (!kind.test(doc.sliceString(from, to)) || (isCloser ? to !== owner[1] : from !== owner[0])) continue;
    const now = { from: changes.mapPos(from, 1), to: changes.mapPos(to, -1) };
    if (now.to - now.from !== to - from) continue;
    const last = runs[runs.length - 1];
    if (last?.to === now.from) last.to = now.to;
    else runs.push(now);
  }
  return runs;
};

/** With what Markdown would now read as signs written another way: a space that came to the inner edge of a look goes outside it, and two alike that met are one. */
const settled = ({ changes, caret }: Made, signs: readonly Sign[], doc: Text): Made & { going: Going | null } => {
  const text = changes.apply(doc);
  const made: { from: number; to?: number; insert?: string }[] = [];
  let going: Going | null = null;
  const openers = runsOf(changes, signs, doc, false, LOOK_OR_CODE);
  const met: Range[] = [];
  const isLeft = (run: Range): boolean => !met.some(({ from, to }) => run.from < to && run.to > from);
  for (const closer of runsOf(changes, signs, doc, true, LOOK_OR_CODE)) {
    const opener = openers.find(({ from }) => from === closer.to);
    if (opener === undefined || [...text.sliceString(closer.from, closer.to)].reverse().join('') !== text.sliceString(opener.from, opener.to)) continue;
    made.push({ from: closer.from, to: opener.to });
    if (caret >= closer.from) caret = Math.max(closer.from, caret - opener.to + closer.from);
    met.push({ from: closer.from, to: opener.to });
  }
  for (const { from, to } of runsOf(changes, signs, doc, true).filter(isLeft)) {
    const line = text.lineAt(from);
    const start = from - /[ \t]*$/.exec(line.text.slice(0, from - line.from))![0].length;
    if (start === from) continue;
    made.push({ from: start, to: from }, { from: to, insert: text.sliceString(start, from) });
    if (caret < start || caret > from) continue;
    caret += to - from;
    if (caret === to) going = { from: start, to: start + to - from, at: to };
  }
  for (const { from, to } of runsOf(changes, signs, doc, false).filter(isLeft)) {
    const line = text.lineAt(to);
    const end = to + /^[ \t]*/.exec(line.text.slice(to - line.from))![0].length;
    if (end === to) continue;
    made.push({ from: to, to: end }, { from, insert: text.sliceString(to, end) });
    if (caret >= to && caret < end) caret -= to - from;
  }
  return { changes: made.length === 0 ? changes : changes.compose(ChangeSet.of(made, text.length)), caret, going };
};

const goes = StateEffect.define<Going>();
const GOING = StateField.define<Going | null>({
  create: () => null,
  update: (value, { effects, docChanged, selection }) => effects.find((effect) => effect.is(goes))?.value ?? (docChanged || selection !== undefined ? null : value),
});

/** Whether a place is in a cell of a table, with the bar that ends it: a row written by hand has none yet. */
const isInCell = (state: EditorState, at: number): boolean => {
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(at, 0);
  while (node !== null && !/^Table(?:Row|Header)$/.test(node.name)) node = node.parent;
  return node !== null && node.getChildren('TableDelimiter').some(({ from }) => from >= at);
};

/** What a person does with the text; a command's edit is right as it is. */
const PERSONS = /^(?:delete|move|input$|input\.(?:type|paste|drop)$)/;
/** Enter in a list or a quote is the element's own, and goes by the name of its commands; one that ends them begins before the words, and breaks nothing. */
const NEXT_LINE = /^\n[\s>*+\-\d.)[\]]*$/;

/** A bar typed or pasted in a cell would end it, so it gets a `\`, but for one that is pasted with its own. A `\` that was typed before it is a letter, and stays. */
const barred = (over: string, insert: string, isTyped: boolean): string => {
  const own = /\\*$/.exec(over)![0];
  if (isTyped && insert === '|') return own.length % 2 === 1 ? '\\\\|' : '\\|';
  return (own + insert).replace(/(\\*)\|/g, (all: string, signs: string) => (signs.length % 2 === 1 ? all : `${signs}\\|`)).slice(own.length);
};

const filterOf = (signsOf: SignsOf, freed: Given['freed']): Extension =>
  EditorState.transactionFilter.of((transaction): TransactionSpec | readonly TransactionSpec[] => {
    const { startState: state, docChanged, effects } = transaction;
    const event = transaction.annotation(Transaction.userEvent) ?? '';
    if (!docChanged) {
      const { selection } = transaction;
      if (selection === undefined || !selection.main.empty || selection.ranges.length > 1 || transaction.annotation(stepping) === true) return transaction;
      const { head } = selection.main;
      const { number } = state.doc.lineAt(head);
      /** Into a gap goes on out of it, the same way. */
      const isOn = head >= state.selection.main.head;
      const own = !isGap(state, number) ? head : isOn ? state.doc.line(number + 1).from : state.doc.line(number - 1).to;
      const at = standing(signsOf(state, own), own);
      return at === head ? transaction : [transaction, { selection: { anchor: at }, sequential: true }];
    }
    const composes = event.startsWith('input.type.compose');
    if (!composes && !PERSONS.test(event) && event !== 'input.format') return transaction;
    const { main, ranges } = state.selection;
    const edits: (Range & { insert: string })[] = [];
    transaction.changes.iterChanges((from, to, _start, _end, inserted) => {
      const insert = inserted.toString();
      const isCell = insert.includes('|') && !insert.includes('\n') && /^input\.(?:type|paste)$/.test(event) && isInCell(state, from);
      edits.push({ from, to, insert: isCell ? barred(state.sliceDoc(state.doc.lineAt(from).from, from), insert, event === 'input.type') : insert });
    });
    const [{ from, to }] = edits;
    let [{ insert }] = edits;
    /** The next line of a quote is its next paragraph; one of a list in it is the list's. */
    if (event === 'input.format' && /^\n(?: {0,3}>)+ ?$/.test(insert)) insert = `${insert.trimEnd()}${insert}`;
    const isOne = edits.length === 1 && ranges.length === 1;
    const { doc } = state;
    if (isOne && main.empty && insert === '' && to - from === 1 && doc.sliceString(from, to) === '\n') {
      /** Words are not brought into code, nor into a table's row: the caret goes there, and the table is chosen, which the next press takes. */
      const isBack = main.head === to;
      const next = doc.line(aside(state, doc.lineAt(isBack ? to : from).number, isBack ? -1 : 1));
      const at = isBack ? next.to : next.from;
      const table = tableAt(state, next.from);
      if (table !== null && tableAt(state, main.head) === null) return { selection: EditorSelection.single(table.from, table.to), scrollIntoView: true, annotations: stepping.of(true) };
      if (isRaw(state, next.from) && !isRaw(state, doc.lineAt(main.head).from)) return { selection: { anchor: at }, scrollIntoView: true, annotations: stepping.of(true) };
    }
    const isBreak = isOne && insert.includes('\n') && (event !== 'input.format' || (NEXT_LINE.test(insert) && !signsOf(state, from).some((sign) => sign.opens === true && sign.to > from && sign.from <= from)));
    if (event === 'input.format' && !isBreak) return transaction;
    const written = ({ changes, caret }: Made, going: Going | null = null): TransactionSpec => ({
      changes,
      /** With several carets, or words dragged elsewhere, each goes with its text. */
      ...(ranges.length === 1 && event !== 'move' ? { selection: { anchor: caret } } : {}),
      effects: going === null ? effects : [...effects, goes.of(going)],
      scrollIntoView: true,
      userEvent: event,
      /** What it said of the undo steps beside it, and what the person did. */
      annotations: [isolateHistory, Transaction.addToHistory, OWN].flatMap((type: AnnotationType<unknown>) => {
        const value = transaction.annotation(type);
        return value === undefined ? [] : [type.of(value)];
      }),
    });

    const going = state.field(GOING);
    /** A change beside a composition would end it: what it writes stays where it is, and goes in with the next letter that is typed. */
    if (composes) return going !== null && isOne && from >= going.to && to === going.at && from + insert.length > going.to ? [transaction, { effects: goes.of({ ...going, at: from + insert.length }) }] : transaction;
    if (going !== null && isOne && to === going.at) {
      const [run, space] = [state.sliceDoc(going.from, going.to), state.sliceDoc(going.to, going.at)];
      if (from === to && !insert.includes('\n')) {
        const tail = /\s*$/.exec(insert)![0];
        const body = insert.slice(0, insert.length - tail.length);
        if (body === '') return [transaction, { effects: goes.of({ ...going, at: to + insert.length }) }];
        const changes = state.changes({ from: going.from, to, insert: space + body + run + tail });
        const end = going.from + space.length + body.length;
        const at = end + run.length + tail.length;
        return tail === '' ? written({ changes, caret: end }) : written({ changes, caret: at }, { from: end, to: end + run.length, at });
      }
      /** The space taken out again leaves the caret where it was: in the look. */
      if (insert === '' && from >= going.to) return [transaction, from === going.to ? { selection: { anchor: going.from } } : { effects: goes.of({ ...going, at: from }) }];
    }

    const all = near(state, signsOf, from, edits[edits.length - 1].to);
    const cuts = edits.map((edit) => (edit.from === edit.to ? [] : cutOf(state, all, edit.from, edit.to, main.head, edit.insert !== '')));
    const signs = all.filter(isBeside);
    const [cut] = cuts[0];
    const under = isOne && insert === '' && cuts[0].length === 1 && cut !== undefined && cut.to > state.doc.lineAt(cut.from).to ? all.find(({ isUnder, to: end }) => isUnder === true && end === cut.from) : undefined;
    const rule = isOne && from === to && insert !== '' && !insert.includes('\n') && !(state.field(isStars) && insert.trim() !== '') ? all.find((sign) => sign.isRule === true && (sign.from === from || sign.to === from || (sign.from === from + 1 && state.doc.lineAt(from).length === 0))) : undefined;
    let made: Made;
    /** A line that Delete brought to an empty one. */
    let isBrought = false;
    if (under !== undefined && cut !== undefined) {
      /** The line after an underlined heading comes to its words, and the underline stays under them. */
      const end = state.doc.lineAt(cut.to).to;
      made = { changes: state.changes([{ from: under.from, to: cut.to }, { from: end, insert: state.sliceDoc(under.from, under.to) }]), caret: under.from };
    } else if (isOne && insert === '' && cut !== undefined && cuts[0].length === 1 && all.some((sign) => sign.opens === true && sign.ends !== undefined && sign.goesOn !== true && sign.from === cut.from && sign.to === cut.to)) {
      /** An item or a quote that Backspace made words. */
      const changes = state.changes(freed(state.doc.toString(), cut.from, cut.to));
      made = { changes, caret: changes.mapPos(cut.to, 1) };
    } else if (rule !== undefined && (rule.from > from || !DIVIDER.test(state.sliceDoc(rule.from, from) + insert + state.sliceDoc(from, rule.to)))) {
      /** Beside a line across, words are a line of their own; with none between, they would be a heading over it. */
      const isAfter = rule.to === from;
      made = { changes: state.changes({ from, insert: isAfter ? `\n${insert}` : `${insert}${rule.from === from ? '\n\n' : '\n'}` }), caret: from + insert.length + (isAfter ? 1 : 0) };
    } else if (isBreak) made = broken(state, signs, cuts[0][0]?.from ?? from, cuts[0].at(-1)?.to ?? to, cuts[0], insert);
    else {
      const placeOf = (at: number, typed: string): number => besideOf(state.doc, signs, wordsAt(all, at), typed);
      const places = edits.map((edit, index) => (edit.insert === '' || edit.insert.includes('\n') ? edit.from : placeOf(cuts[index][0]?.from ?? edit.from, edit.insert)));
      const changes = state.changes(edits.flatMap((edit, index) => [...cuts[index], { from: places[index], insert: edit.insert }]));
      const end = cuts[0].at(-1)?.to ?? to;
      isBrought = isOne && insert === '' && main.empty && main.head === from && wordsAt(all, end) > end && state.doc.lineAt(end).from === end;
      /** A word that a keyboard corrects away from the caret, as the one before a typed space, leaves the caret where it is. */
      const { empty, head } = transaction.newSelection.main;
      const isAside = isOne && insert !== '' && empty && (head < from || head > from + insert.length);
      /** Delete leaves the caret where it is; after Backspace it is behind the letter before, in that one's look. */
      made = { changes, caret: isAside ? changes.mapPos(head < from ? head : head - insert.length + to - from, 1) : isBrought ? changes.mapPos(wordsAt(all, end), 1) : insert === '' && main.empty && main.head === from ? changes.mapPos(from, -1) : insert === '' ? (cuts[0][0]?.from ?? from) : places[0] + insert.length };
    }
    /** Words on an empty line right over others would be one paragraph with them, unless they are a line of it. */
    const line = doc.lineAt(from);
    const over = isOne && rule === undefined && to <= line.to && insert.trim() !== '' && !insert.includes('\n') && isEmpty(line.text) && line.number < doc.lines ? doc.line(line.number + 1) : null;
    if (over !== null && !isEmpty(over.text) && (line.number === 1 || isEmpty(doc.line(line.number - 1).text)) && !isRaw(state, line.from))
      made.changes = made.changes.compose(ChangeSet.of({ from: made.changes.mapPos(line.to, 1), insert: `\n${quoteOf(line.text).trimEnd()}` }, made.changes.newLength));
    const last = settled(made, signs, state.doc);
    /** Most edits are none of this one's: they go on as they came. */
    if (!isBrought && JSON.stringify(last.changes) === JSON.stringify(transaction.changes)) return transaction;
    return written(last, isOne ? last.going : null);
  });

const tableAt = (state: EditorState, at: number): SyntaxNode | null => {
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(at, 1);
  while (node !== null && node.name !== 'Table') node = node.parent;
  return node;
};

/** Enter where no list, quote or cell takes it. */
const paragraph = (view: EditorView, parse: Given['parse']): boolean => {
  const { state } = view;
  const { main, ranges } = state.selection;
  const { from, text } = state.doc.lineAt(main.from);
  if (state.readOnly || ranges.length > 1 || isRaw(state, from)) return false;
  if (fenced(view, parse)) return true;
  view.dispatch(state.replaceSelection(isEmpty(text) ? '\n' : '\n\n'), { scrollIntoView: true, userEvent: 'input' });
  return true;
};
/** A line break in a quote stays in it. */
const softBreak: Command = (view) => {
  const { state } = view;
  const { from, text } = state.doc.lineAt(state.selection.main.from);
  const quote = quoteOf(text);
  if (state.readOnly || state.selection.ranges.length > 1 || quote === '' || isRaw(state, from)) return false;
  view.dispatch(state.replaceSelection(`\n${quote}`), { scrollIntoView: true, userEvent: 'input' });
  return true;
};
/** Up and down pass a gap, in the column they came from. */
const byLine =
  (forward: boolean, extend: boolean): Command =>
  (view) => {
    const { state } = view;
    const { main, ranges } = state.selection;
    if (ranges.length > 1 || (!extend && !main.empty)) return false;
    let next = view.moveVertically(main, forward);
    if (!isGap(state, state.doc.lineAt(next.head).number)) return false;
    next = view.moveVertically(next, forward);
    view.dispatch({ selection: extend ? EditorSelection.range(main.anchor, next.head, next.goalColumn) : next, scrollIntoView: true, userEvent: 'select' });
    return true;
  };

/** A step that a key's own command goes on from. */
const stepping = Annotation.define<boolean>();
/** Where the caret stands that is put at `at`: behind what the line begins with, as there is nothing to write before a bullet, and at the end of an underlined heading's words. */
const standing = (signs: ReturnType<SignsOf>, at: number): number => {
  for (const { from, to, ends, isRule, opens } of signs) if (ends !== undefined && isRule !== true && opens === true && at >= from && at < to) at = to;
  return signs.find(({ to, isUnder }) => isUnder === true && to === at)?.from ?? at;
};

/** Two places on the two sides of a sign are one to the eye: a key goes on from the one it leads to. */
const beyond =
  (signsOf: SignsOf, way: 'left' | 'right' | 'back' | 'on', run: Command, extend = false): Command =>
  (view: EditorView) => {
    const { state } = view;
    const { main, ranges } = state.selection;
    const { anchor, head } = main;
    if (ranges.length === 1 && (extend || main.empty)) {
      const forward = way === 'on' || (way !== 'back' && (way === 'right') === (view.textDirectionAt(head) === Direction.LTR));
      const signs = signsOf(state, head);
      const at = past(signs.filter(({ isRule }) => isRule !== true), head, forward);
      if (at !== head) {
        view.dispatch({ selection: EditorSelection.single(extend ? anchor : at, at), annotations: stepping.of(true) });
        const done = run(view);
        /** At the text's start or end there was no further to go. */
        const { main: now } = view.state.selection;
        if (now.empty && now.head === at) view.dispatch({ selection: { anchor: standing(signs, at) } });
        return done;
      }
    }
    return run(view);
  };

/** With what the line begins with, and the underline it is the words of, or is. */
const withLines =
  (signsOf: SignsOf): SignsOf =>
  (state, at) => {
    const { from, to } = state.doc.lineAt(at);
    return [...lineSignsOf(state, from, to), ...signsOf(state, at), ...underlineSigns(state).filter((under) => under.from === to || under.to === to)];
  };

export const unseen = (given: Given): Extension => {
  const signsOf = withLines(given.words);
  const other = (state: EditorState, at: number, forward: boolean): number => past(signsOf(state, at), at, forward);
  return [
    drawn,
    GOING,
    /** Asked last of these: over what they made of a letter. */
    typedSigns(given),
    /** Before the filter: of two, the first is asked last. */
    nextLooks(
      given,
      other,
      (state) => {
        const { head } = state.selection.main;
        const all = signsOf(state, head);
        return state.field(GOING)?.from ?? besideOf(state.doc, all.filter(isBeside), wordsAt(all, head), 'x');
      },
    ),
    filterOf(signsOf, given.freed),
    tables(given),
    copied(other, (state, at) => wordsAt(signsOf(state, at), at)),
    Prec.high(
      keymap.of([
        { key: 'Enter', run: (view) => paragraph(view, given.parse), shift: softBreak },
        { key: 'ArrowDown', run: byLine(true, false), shift: byLine(true, true) },
        { key: 'ArrowUp', run: byLine(false, false), shift: byLine(false, true) },
        { key: 'ArrowLeft', run: beyond(signsOf, 'left', cursorCharLeft), shift: beyond(signsOf, 'left', selectCharLeft, true) },
        { key: 'ArrowRight', run: beyond(signsOf, 'right', cursorCharRight), shift: beyond(signsOf, 'right', selectCharRight, true) },
        { key: 'Mod-Backspace', mac: 'Alt-Backspace', run: beyond(signsOf, 'back', deleteGroupBackward) },
        { key: 'Mod-Delete', mac: 'Alt-Delete', run: beyond(signsOf, 'on', deleteGroupForward) },
      ]),
    ),
  ];
};
