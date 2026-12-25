/**
 * **Editing beside signs that are never seen**, which `./live` loads for `symbols="never"`. What a person takes out is what they see, and what they had stays what it
 * was: a sign goes only with all that it is about, a key steps over a letter and never over nothing, and an edit after which Markdown would read a sign as itself
 * is written another way:
 *
 * - `**a **` is not bold. A space at the edge stands outside the signs, and the next letter typed goes in with it.
 * - Bold does not go on in the next paragraph. Enter in it ends it there, and begins it again.
 *
 * It is a filter on what the editor is about to do, so a key, a touch keyboard, a cut and a drag all come by here, and each is one undo step.
 */
import { cursorCharLeft, cursorCharRight, deleteGroupBackward, deleteGroupForward, isolateHistory, selectCharLeft, selectCharRight } from '@codemirror/commands';
import { ChangeSet, EditorSelection, EditorState, findClusterBreak, Prec, StateEffect, StateField, Transaction } from '@codemirror/state';
import type { AnnotationType, Extension, Text, TransactionSpec } from '@codemirror/state';
import { Direction, keymap } from '@codemirror/view';
import type { Command, EditorView } from '@codemirror/view';
import type { Sign } from '../live/styling.js';

type Range = { from: number; to: number };
/** The signs of bold, italic and strikethrough: the ones a space or a letter beside them can undo. */
const LOOK = /^[*_~]+$/;
const LOOK_OR_CODE = /^(?:[*_~]+|`+)$/;
const LETTER = /^[\p{L}\p{N}\p{M}]/u;
/** The signs out of sight on the line of a place. */
export type SignsOf = (state: EditorState, at: number) => Sign[];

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
/** Those an edit may touch: on its first line and its last, and on the lines beside these, which a key may join. */
const near = (state: EditorState, signsOf: SignsOf, from: number, to: number): Sign[] => {
  const { doc } = state;
  const [first, last] = [doc.lineAt(from).number, doc.lineAt(to).number];
  return [...new Set([first - 1, first, last, last + 1])].filter((number) => number > 0 && number <= doc.lines).flatMap((number) => signsOf(state, doc.line(number).from));
};
const isOf = ([from, to]: readonly [number, number]) => ({ owner }: Sign): boolean => owner[0] === from && owner[1] === to;

/** What goes when a person takes out `from` to `to` with the caret at `caret`, typing over it or not. */
const cutOf = ({ doc }: EditorState, all: readonly Sign[], from: number, to: number, caret: number, isTyped: boolean): Range[] => {
  const openers = all.filter(({ opens }) => opens === true);
  /** Backspace at the start of a heading makes it words again. */
  if (caret >= to && openers.some((sign) => sign.from <= from && sign.to >= to)) return [{ from, to }];
  const signs = all.filter(({ opens }) => opens !== true);
  if (!isTyped && isOnly(all, from, to)) {
    /** A key that met a sign: the letter behind that is what was meant. */
    const forward = caret < to;
    /** Out of the middle of a sign first: something else than a key may take a part of one. */
    const met = all.find((sign) => sign.from < (forward ? to : from) && sign.to > (forward ? to : from));
    const at = past(forward ? all : signs, met === undefined ? (forward ? to : from) : forward ? met.to : met.from, forward);
    const opener = forward ? undefined : openers.find((sign) => sign.to === at);
    if (opener !== undefined) return [{ from: opener.from, to: opener.to }];
    const line = doc.lineAt(at);
    const next = at === (forward ? line.to : line.from) ? at + (forward ? 1 : -1) : line.from + findClusterBreak(line.text, at - line.from, forward);
    if (forward) to = Math.min(doc.length, next);
    else from = Math.max(0, next);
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
 * letter goes in with it.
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
    if (run !== '' && (run.includes('_') || !LETTER.test(inner) || new Set(run).size > 1)) return to;
  }
  return at;
};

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

/** What a person does with the text; a command's edit is right as it is. */
const PERSONS = /^(?:delete|move|input$|input\.(?:type|paste|drop)$)/;
/** Enter in a list or a quote is the element's own, and goes by the name of its commands. */
const NEXT_LINE = /^\n[\s>*+\-\d.)[\]]*$/;

const filterOf = (signsOf: SignsOf): Extension =>
  EditorState.transactionFilter.of((transaction): TransactionSpec | readonly TransactionSpec[] => {
    const { startState: state, docChanged, effects } = transaction;
    const event = transaction.annotation(Transaction.userEvent) ?? '';
    if (!docChanged) return transaction;
    const composes = event.startsWith('input.type.compose');
    if (!composes && !PERSONS.test(event) && event !== 'input.format') return transaction;
    const { main, ranges } = state.selection;
    const edits: (Range & { insert: string })[] = [];
    transaction.changes.iterChanges((from, to, _start, _end, inserted) => void edits.push({ from, to, insert: inserted.toString() }));
    const [{ from, to, insert }] = edits;
    const isOne = edits.length === 1 && ranges.length === 1;
    const isBreak = isOne && insert.includes('\n') && (event !== 'input.format' || NEXT_LINE.test(insert));
    if (event === 'input.format' && !isBreak) return transaction;
    const written = ({ changes, caret }: Made, going: Going | null = null): TransactionSpec => ({
      changes,
      /** With several carets, or words dragged elsewhere, each goes with its text. */
      ...(isOne && event !== 'move' ? { selection: { anchor: caret } } : {}),
      effects: going === null ? effects : [...effects, goes.of(going)],
      scrollIntoView: true,
      userEvent: event,
      /** What it said of the undo steps beside it. */
      annotations: [isolateHistory, Transaction.addToHistory].flatMap((type: AnnotationType<unknown>) => {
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
    const signs = all.filter(({ opens }) => opens !== true);
    let made: Made;
    if (isBreak) made = broken(state, signs, cuts[0][0]?.from ?? from, cuts[0].at(-1)?.to ?? to, cuts[0], insert);
    else {
      /** What is typed before a heading's sign goes behind it: there is one place to the eye. */
      const placeOf = (at: number, typed: string): number => besideOf(state.doc, signs, all.find((sign) => sign.opens === true && sign.from === at)?.to ?? at, typed);
      const places = edits.map((edit, index) => (edit.insert === '' || edit.insert.includes('\n') ? edit.from : placeOf(cuts[index][0]?.from ?? edit.from, edit.insert)));
      const changes = state.changes(edits.flatMap((edit, index) => [...cuts[index], { from: places[index], insert: edit.insert }]));
      /** Delete leaves the caret where it is; after Backspace it is behind the letter before, in that one's look. */
      made = { changes, caret: insert === '' && main.empty && main.head === from ? changes.mapPos(from, -1) : insert === '' ? (cuts[0][0]?.from ?? from) : places[0] + insert.length };
    }
    const last = settled(made, signs, state.doc);
    /** Most edits are none of this one's: they go on as they came. */
    if (JSON.stringify(last.changes) === JSON.stringify(transaction.changes)) return transaction;
    return written(last, isOne ? last.going : null);
  });

/** Two places on the two sides of a sign are one to the eye: a key goes on from the one it leads to. */
const beyond =
  (signsOf: SignsOf, way: 'left' | 'right' | 'back' | 'on', run: Command, extend = false): Command =>
  (view: EditorView) => {
    const { state } = view;
    const { main, ranges } = state.selection;
    const { anchor, head } = main;
    if (ranges.length === 1 && (extend || main.empty)) {
      const forward = way === 'on' || (way !== 'back' && (way === 'right') === (view.textDirectionAt(head) === Direction.LTR));
      const at = past(signsOf(state, head), head, forward);
      if (at !== head) view.dispatch({ selection: EditorSelection.single(extend ? anchor : at, at) });
    }
    return run(view);
  };

export const unseen = (signsOf: SignsOf): Extension => [
  GOING,
  filterOf(signsOf),
  Prec.high(
    keymap.of([
      { key: 'ArrowLeft', run: beyond(signsOf, 'left', cursorCharLeft), shift: beyond(signsOf, 'left', selectCharLeft, true) },
      { key: 'ArrowRight', run: beyond(signsOf, 'right', cursorCharRight), shift: beyond(signsOf, 'right', selectCharRight, true) },
      { key: 'Mod-Backspace', mac: 'Alt-Backspace', run: beyond(signsOf, 'back', deleteGroupBackward) },
      { key: 'Mod-Delete', mac: 'Alt-Delete', run: beyond(signsOf, 'on', deleteGroupForward) },
    ]),
  ),
];
