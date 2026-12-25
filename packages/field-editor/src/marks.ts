/**
 * **Marks on the words of a text**: a comment, a misspelling, what a checker found. They are the page's, stay on their words while the text changes, and
 * are never in the text itself. An entry of its own: an editor without it never loads it.
 *
 * A mark whose words are all taken out goes with them, and undo brings it back. The page is told of both, since its list of comments is elsewhere.
 */
import { invertedEffects, isolateHistory } from '@codemirror/commands';
import { ChangeSet, StateEffect, StateField } from '@codemirror/state';
import type { ChangeDesc, EditorState, Extension } from '@codemirror/state';
import { Decoration, EditorView, keymap } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';
import { asHeld, DANGER, WARNING } from '@verajs/components-utils';
import { changesBetween } from './merge.js';
import { createNote, tell } from './note.js';
import { placesIn, viewIn } from './view-in.js';

/** What the page can do about a mark, by a button beside its note. */
export type MarkAction = { name: string; label: string };
/** A place in the text that is marked, with what is said of it and what may be done. */
export type Mark = {
  /** Its own in its source. */
  id: string;
  from: number;
  to: number;
  /** For its look, by `data-kind`: `spelling` has one of ours. */
  kind: string;
  /** What is said of it, as text. */
  note?: string | undefined;
  actions?: readonly MarkAction[] | undefined;
};
/** One of a source's marks, by its id. */
export type MarkName = { source: string; id: string };
/** `markaction`: a button was pressed, and what it does is the page's. The mark is where it is now. */
export type MarkActionDetail = { source: string; mark: Mark; action: string };
/** `markschange`: whose words were taken out, and whose came back by undo. */
export type MarksChangeDetail = { gone: readonly MarkName[]; back: readonly MarkName[] };
/** `markcurrent`: those the caret is in now. */
export type MarkCurrentDetail = { marks: readonly MarkName[] };
/** The words of `marks()`. */
export type MarksOptions = {
  /** What a screen reader is told where a mark has no note. Default: Marked. */
  label?: string | undefined;
};

type Held = MarkName & Omit<Mark, 'id' | 'from' | 'to'>;
type Placed = { held: Held; from: number; to: number };
type State = {
  marks: DecorationSet;
  /** How often each source gave its list: one that undo brings back is of a list the page has replaced. */
  turns: Readonly<Record<string, number>>;
  gone: readonly Held[];
  back: readonly Held[];
};

const give = StateEffect.define<{ source: string; marks: readonly Placed[] }>();
const putBack = StateEffect.define<Placed & { turn: number | undefined }>({
  map: (value, change) => ({ ...value, from: change.mapPos(value.from, 1), to: change.mapPos(value.to, -1) }),
});

const heldOf = (value: Decoration): Held => (value.spec as { held: Held }).held;
const decorated = ({ held, from, to }: Placed) =>
  Decoration.mark({ held, class: 'vera-mark', attributes: { 'data-vera-part': 'mark', 'data-kind': held.kind } }).range(from, to);
const listOf = (marks: DecorationSet, from = 0, to?: number): Placed[] => {
  const found: Placed[] = [];
  marks.between(from, to ?? 1e9, (start, end, value) => void found.push({ held: heldOf(value), from: start, to: end }));
  return found;
};
/** The mark whose words are written over: its own words are replaced, so by its places alone it would stay on the new ones. */
const done = StateEffect.define<Held>();
/** Those a change takes the words of, or writes new ones over, where they were. */
const lostTo = (marks: DecorationSet, { changes, effects }: { changes: ChangeDesc; effects: readonly StateEffect<unknown>[] }): Placed[] => {
  const over = new Set(effects.flatMap((effect) => (effect.is(done) ? [effect.value] : [])));
  const left = marks.map(changes);
  if (left.size === marks.size && over.size === 0) return [];
  const kept = new Set(listOf(left).map(({ held }) => held));
  return listOf(marks).filter(({ held }) => !kept.has(held) || over.has(held));
};

const MARKS = StateField.define<State>({
  create: () => ({ marks: Decoration.none, turns: {}, gone: [], back: [] }),
  update(value, transaction) {
    let { marks, turns } = value;
    let gone: readonly Held[] = [];
    const back: Held[] = [];
    if (transaction.docChanged && marks.size > 0) {
      const lost = new Set(lostTo(marks, transaction).map(({ held }) => held));
      gone = [...lost];
      marks = marks.map(transaction.changes);
      if (lost.size > 0) marks = marks.update({ filter: (_from, _to, mark) => !lost.has(heldOf(mark)) });
    }
    for (const effect of transaction.effects) {
      if (effect.is(give)) {
        const { source, marks: list } = effect.value;
        turns = { ...turns, [source]: (turns[source] ?? 0) + 1 };
        marks = marks.update({ filter: (_from, _to, mark) => heldOf(mark).source !== source, add: list.map(decorated), sort: true });
      } else if (effect.is(putBack)) {
        const { held, from, to, turn } = effect.value;
        if (turn !== turns[held.source] || from >= to) continue;
        marks = marks.update({ add: [decorated({ held, from, to })] });
        back.push(held);
      }
    }
    const same = marks === value.marks && gone.length + back.length + value.gone.length + value.back.length === 0;
    return same ? value : { marks, turns, gone, back };
  },
  provide: (field) => EditorView.decorations.from(field, ({ marks }) => marks),
});

const nameOf = ({ source, id }: Held): MarkName => ({ source, id });
const markOf = ({ held: { source: _source, ...mark }, from, to }: Placed): Mark => ({ ...mark, from, to });

const NOTE = createNote('mark-note', (state, at) => {
  const found = listOf(state.field(MARKS).marks, at, at).filter(({ held }) => Boolean(held.note) || (held.actions?.length ?? 0) > 0);
  if (found.length === 0) return null;
  const rows = found.map(({ held }) => ({
    kind: held.kind,
    lines: held.note ? [held.note] : [],
    buttons: (held.actions ?? []).map(({ name, label }) => ({
      label,
      press: (view: EditorView): void => {
        /** Where it is now, and not where it was when this was drawn. */
        const now = listOf(view.state.field(MARKS).marks).find((other) => other.held === held);
        if (now !== undefined) tell(view, 'markaction', { source: held.source, mark: markOf(now), action: name } satisfies MarkActionDetail);
      },
    })),
  }));
  return { from: Math.min(...found.map(({ from }) => from)), rows };
});

/** Selects a mark's words, opens its note and says it. */
const goTo = (view: EditorView, placed: Placed, label: string): void => {
  const { held, from, to } = placed;
  NOTE.goTo(view, placed, `${view.state.sliceDoc(from, Math.min(to, from + 100))}. ${held.note ?? label}`);
};
const step = (label: string, back: boolean) => (view: EditorView): boolean => {
  const next = NOTE.next(view.state, listOf(view.state.field(MARKS).marks), back);
  if (next !== undefined) goTo(view, next, label);
  return next !== undefined;
};

const LOOK = {
  '.vera-mark': { textDecoration: `underline 2px ${WARNING}`, textUnderlineOffset: '3px', textDecorationSkipInk: 'none' },
  '.vera-mark[data-kind=spelling]': { textDecoration: `underline wavy 1px ${DANGER}` },
};

/** Those the caret is in. */
const currentOf = (state: EditorState): MarkName[] => {
  const { head } = state.selection.main;
  const held = state.field(MARKS, false);
  return held === undefined ? [] : listOf(held.marks, head, head).map((placed) => nameOf(placed.held));
};

/** Tells the page what a change did to the marks, and which ones the caret is in. Nothing is kept here: a page may give one extension to several editors. */
const telling = ({ view, state, transactions, docChanged, selectionSet, startState }: ViewUpdate): void => {
  const gone: MarkName[] = [];
  const back: MarkName[] = [];
  for (const transaction of transactions) {
    const value = transaction.state.field(MARKS);
    if (value === transaction.startState.field(MARKS, false)) continue;
    gone.push(...value.gone.map(nameOf));
    back.push(...value.back.map(nameOf));
  }
  if (docChanged || selectionSet || state.field(MARKS) !== startState.field(MARKS, false)) {
    const marks = currentOf(state);
    /** Before `markschange`: a page may give a new list in its handler, and that one's own `markcurrent` has to be the last heard. */
    if (JSON.stringify(marks) !== JSON.stringify(currentOf(startState))) tell(view, 'markcurrent', { marks } satisfies MarkCurrentDetail);
  }
  if (gone.length + back.length > 0) tell(view, 'markschange', { gone, back } satisfies MarksChangeDetail);
};

/**
 * For a plugin's `extensions`. The eighth function key goes to the next mark, with Shift to the one before, with its note; Ctrl or Cmd with the period goes to the
 * note's buttons, and Escape closes it.
 */
export const marks = ({ label = 'Marked' }: MarksOptions = {}): Extension => [
  MARKS,
  invertedEffects.of((transaction) => {
    if (!transaction.docChanged) return [];
    const { marks: before, turns } = transaction.startState.field(MARKS);
    return [
      ...lostTo(before, transaction).map((placed) => putBack.of({ ...placed, turn: turns[placed.held.source] })),
      /** For redo: what undo brings back is taken away again. */
      ...transaction.effects.flatMap((effect) => (effect.is(putBack) ? [done.of(effect.value.held)] : [])),
    ];
  }),
  keymap.of([{ key: 'F8', run: step(label, false), shift: step(label, true) }]),
  NOTE.extension,
  EditorView.updateListener.of(telling),
  EditorView.theme(LOOK),
];

/**
 * Puts a source's marks in place of the ones it gave before, and leaves the other sources'. `from` is the text the places are counted in, where that is
 * older than the textarea's value: each is moved past what was written since, and one whose words changed is left out. False where the live editor, or
 * `marks`, is not there.
 */
export const setMarks = (editor: Element, source: string, list: readonly Mark[], { from: read }: { from?: string | undefined } = {}): boolean => {
  const view = viewIn(editor);
  if (view === null || view.state.field(MARKS, false) === undefined) return false;
  const now = view.state.doc.toString();
  const counted = read === undefined ? (editor.querySelector('textarea')?.value ?? now) : asHeld(read);
  const changes = ChangeSet.of(changesBetween(counted, now), counted.length);
  const placed = list.flatMap(({ id, kind, note, actions, ...given }): Placed[] => {
    const read = placesIn(given, counted.length);
    if (read === null) return [];
    const at = { from: changes.mapPos(read.from, 1), to: changes.mapPos(read.to, -1) };
    if (at.from >= at.to || view.state.sliceDoc(at.from, at.to) !== counted.slice(read.from, read.to)) return [];
    return [{ held: { source, id, kind, note, actions }, ...at }];
  });
  view.dispatch({ effects: [give.of({ source, marks: placed }), NOTE.show.of(null)] });
  return true;
};

/** A source's marks where they are now, in the text's order. */
export const marksOf = (editor: Element, source: string): Mark[] => {
  const held = viewIn(editor)?.state.field(MARKS, false);
  return held === undefined ? [] : listOf(held.marks).filter((each) => each.held.source === source).map(markOf);
};

const find = (editor: Element, source: string, id: string): { view: EditorView; placed: Placed } | null => {
  const view = viewIn(editor);
  const held = view?.state.field(MARKS, false);
  const placed = held && listOf(held.marks).find((each) => each.held.source === source && each.held.id === id);
  return view && placed ? { view, placed } : null;
};

/** Selects a mark's words, scrolls there and opens its note. The focus stays where it is. False where it is not there any more. */
export const goToMark = (editor: Element, source: string, id: string): boolean => {
  const found = find(editor, source, id);
  if (found !== null) goTo(found.view, found.placed, '');
  return found !== null;
};

/** Puts `text` in the place of a mark's words, as one undo step the page's `input` hears. False where it is not there, or nothing may be written. */
export const replaceMark = (editor: Element, source: string, id: string, text: string): boolean => {
  const found = find(editor, source, id);
  if (found === null || found.view.state.readOnly) return false;
  const { view, placed } = found;
  const before = view.state.doc;
  view.dispatch({ changes: { from: placed.from, to: placed.to, insert: text }, effects: done.of(placed.held), userEvent: 'input.replace', annotations: isolateHistory.of('full') });
  /** The words that were there already leave the text as it was, and the mark is done all the same. */
  return !view.state.doc.eq(before) || find(editor, source, id) === null;
};
