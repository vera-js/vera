/**
 * **Marks on the words of a text**: a comment, a misspelling, what a checker found. They are the page's, stay on their words while the text changes, and
 * are never in the text itself. An entry of its own: an editor without it never loads it.
 *
 * A mark whose words are all taken out goes with them, and undo brings it back. The page is told of both, since its list of comments is elsewhere.
 */
import { invertedEffects, isolateHistory } from '@codemirror/commands';
import { ChangeSet, StateEffect, StateField } from '@codemirror/state';
import type { ChangeDesc, EditorState, Extension } from '@codemirror/state';
import { Decoration, EditorView, hoverTooltip, keymap, showTooltip } from '@codemirror/view';
import type { DecorationSet, Tooltip, ViewUpdate } from '@codemirror/view';
import { asHeld, BORDER, BORDER_CONTROL, DANGER, FG, FOCUS, HOVER, RADIUS, SHADOW, SURFACE, WARNING } from '@verajs/components-utils';
import { changesBetween } from './merge.js';
import { viewIn } from './view-in.js';

/** What the page can do about a mark, by a button beside its note. */
export type MarkAction = { name: string; label: string };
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
  /** Where the notes are open. */
  open: number | null;
};

const give = StateEffect.define<{ source: string; marks: readonly Placed[] }>();
const putBack = StateEffect.define<Placed & { turn: number | undefined }>({
  map: (value, change) => ({ ...value, from: change.mapPos(value.from, 1), to: change.mapPos(value.to, -1) }),
});
const show = StateEffect.define<number | null>();

const heldOf = (value: Decoration): Held => (value.spec as { held: Held }).held;
const decorated = ({ held, from, to }: Placed) =>
  Decoration.mark({ held, class: 'vera-mark', attributes: { 'data-vera-part': 'mark', 'data-kind': held.kind } }).range(from, to);
const listOf = (marks: DecorationSet, from = 0, to?: number): Placed[] => {
  const found: Placed[] = [];
  marks.between(from, to ?? 1e9, (start, end, value) => void found.push({ held: heldOf(value), from: start, to: end }));
  return found;
};
/** Those a change takes the words of, where they were. */
const lostTo = (marks: DecorationSet, changes: ChangeDesc): Placed[] => {
  const left = marks.map(changes);
  if (left.size === marks.size) return [];
  const kept = new Set(listOf(left).map(({ held }) => held));
  return listOf(marks).filter(({ held }) => !kept.has(held));
};

const MARKS = StateField.define<State>({
  create: () => ({ marks: Decoration.none, turns: {}, gone: [], back: [], open: null }),
  update(value, transaction) {
    let { marks, turns, open } = value;
    let gone: readonly Held[] = [];
    const back: Held[] = [];
    if (transaction.docChanged && marks.size > 0) {
      gone = lostTo(marks, transaction.changes).map(({ held }) => held);
      marks = marks.map(transaction.changes);
    }
    if (transaction.docChanged || transaction.selection) open = null;
    for (const effect of transaction.effects) {
      if (effect.is(give)) {
        const { source, marks: list } = effect.value;
        turns = { ...turns, [source]: (turns[source] ?? 0) + 1 };
        marks = marks.update({ filter: (_from, _to, mark) => heldOf(mark).source !== source, add: list.map(decorated), sort: true });
        open = null;
      } else if (effect.is(putBack)) {
        const { held, from, to, turn } = effect.value;
        if (turn !== turns[held.source] || from >= to) continue;
        marks = marks.update({ add: [decorated({ held, from, to })] });
        back.push(held);
      } else if (effect.is(show)) open = effect.value;
    }
    const same = marks === value.marks && open === value.open && gone.length + back.length + value.gone.length + value.back.length === 0;
    return same ? value : { marks, turns, gone, back, open };
  },
  provide: (field) => [EditorView.decorations.from(field, ({ marks }) => marks), showTooltip.compute([field], (state) => noteAt(state, state.field(field).open))],
});

const nameOf = ({ source, id }: Held): MarkName => ({ source, id });
const markOf = ({ held: { source: _source, ...mark }, from, to }: Placed): Mark => ({ ...mark, from, to });
const tell = (view: EditorView, name: string, detail: MarkActionDetail | MarksChangeDetail | MarkCurrentDetail): void => {
  const win = view.dom.ownerDocument.defaultView;
  if (win !== null) view.dom.dispatchEvent(new win.CustomEvent(name, { detail, bubbles: true }));
};

/** The notes of the marks at a place, each with its buttons. Text, never markup. */
const drawn = (view: EditorView, at: readonly Placed[]): HTMLElement => {
  const doc = view.dom.ownerDocument;
  const box = doc.createElement('div');
  box.setAttribute('data-vera-part', 'mark-note');
  for (const placed of at) {
    const { held } = placed;
    const row = box.appendChild(doc.createElement('div'));
    row.setAttribute('data-kind', held.kind);
    if (held.note) row.appendChild(doc.createElement('p')).textContent = held.note;
    for (const { name, label } of held.actions ?? []) {
      const button = row.appendChild(doc.createElement('button'));
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        /** Where it is now, and not where it was when this was drawn. */
        const now = listOf(view.state.field(MARKS).marks).find((other) => other.held === held);
        view.focus();
        view.dispatch({ effects: show.of(null) });
        if (now !== undefined) tell(view, 'markaction', { source: held.source, mark: markOf(now), action: name });
      });
    }
  }
  box.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    /** Spent: a dialog around the editor stays. */
    event.preventDefault();
    event.stopPropagation();
    view.focus();
    view.dispatch({ effects: show.of(null) });
  });
  return box;
};
const tells = ({ held }: Placed): boolean => Boolean(held.note) || (held.actions?.length ?? 0) > 0;
const noteAt = (state: EditorState, at: number | null): Tooltip | null => {
  const found = at === null ? [] : listOf(state.field(MARKS).marks, at, at).filter(tells);
  return found.length === 0 ? null : { pos: Math.min(...found.map(({ from }) => from)), above: false, create: (view) => ({ dom: drawn(view, found) }) };
};

/** Selects a mark's words, opens its note and says it. */
const goTo = (view: EditorView, { held, from, to }: Placed, label: string): void => {
  const { state } = view;
  view.dispatch({
    selection: { anchor: from, head: to },
    effects: [show.of(from), EditorView.announce.of(`${state.sliceDoc(from, Math.min(to, from + 100))}. ${held.note ?? label}`)],
    scrollIntoView: true,
  });
};
/** The next one after the selection, or the one before it, and around the end. */
const step = (label: string, back: boolean) => (view: EditorView): boolean => {
  const all = listOf(view.state.field(MARKS).marks);
  if (all.length === 0) return false;
  const { from, to, empty } = view.state.selection.main;
  const next = back ? (all.filter((each) => each.from < from).pop() ?? all[all.length - 1]) : (all.find((each) => (empty ? each.from >= from : each.from > from || (each.from === from && each.to > to))) ?? all[0]);
  goTo(view, next, label);
  return true;
};
/** Into the open note's first button, or opens the note of the mark the caret is in. */
const intoNote = (view: EditorView): boolean => {
  const { open } = view.state.field(MARKS);
  if (open === null) {
    const at = view.state.selection.main.head;
    if (noteAt(view.state, at) === null) return false;
    view.dispatch({ effects: show.of(at) });
  }
  view.dom.querySelector<HTMLElement>('[data-vera-part="mark-note"] button')?.focus();
  return true;
};
const closeNote = (view: EditorView): boolean => {
  if (view.state.field(MARKS).open === null) return false;
  view.dispatch({ effects: show.of(null) });
  return true;
};

const LOOK = {
  '.vera-mark': { textDecoration: `underline 2px ${WARNING}`, textUnderlineOffset: '3px', textDecorationSkipInk: 'none' },
  '.vera-mark[data-kind=spelling]': { textDecoration: `underline wavy 1px ${DANGER}` },
  '.cm-tooltip:has([data-vera-part=mark-note])': { color: FG, backgroundColor: SURFACE, border: `1px solid ${BORDER}`, borderRadius: RADIUS, boxShadow: SHADOW },
  '[data-vera-part=mark-note]': { maxInlineSize: '40ch', padding: '4px 8px', whiteSpace: 'normal' },
  '[data-vera-part=mark-note] p': { margin: '4px 0' },
  '[data-vera-part=mark-note] button': {
    font: 'inherit',
    minHeight: '24px',
    marginInlineEnd: '4px',
    color: FG,
    background: HOVER,
    border: `1px solid ${BORDER_CONTROL}`,
    borderRadius: RADIUS,
  },
  '[data-vera-part=mark-note] button:focus-visible': { outline: `2px solid ${FOCUS}`, outlineOffset: '1px' },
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
    if (JSON.stringify(marks) !== JSON.stringify(currentOf(startState))) tell(view, 'markcurrent', { marks });
  }
  if (gone.length + back.length > 0) tell(view, 'markschange', { gone, back });
};

/**
 * For a plugin's `extensions`. F8 goes to the next mark and Shift with F8 to the one before, with its note; Ctrl or Cmd with the period goes to the
 * note's buttons, and Escape closes it.
 */
export const marks = ({ label = 'Marked' }: MarksOptions = {}): Extension => [
  MARKS,
  invertedEffects.of(({ startState, changes, docChanged }) => {
    const { marks: before, turns } = startState.field(MARKS);
    if (!docChanged || before.size === 0) return [];
    return lostTo(before, changes).map((placed) => putBack.of({ ...placed, turn: turns[placed.held.source] }));
  }),
  keymap.of([
    { key: 'F8', run: step(label, false), shift: step(label, true) },
    { key: 'Mod-.', run: intoNote },
    { key: 'Escape', run: closeNote },
  ]),
  /** A press opens a note as a pointer over it does: a finger has no hover. */
  EditorView.domEventHandlers({
    click: (event, view) => {
      const at = view.posAtCoords({ x: event.clientX, y: event.clientY });
      if (at !== null && view.state.selection.main.empty && noteAt(view.state, at) !== null) view.dispatch({ effects: show.of(at) });
      return false;
    },
  }),
  hoverTooltip((view, at) => (view.state.field(MARKS).open === null ? noteAt(view.state, at) : null)),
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
  const placed = list.flatMap(({ from, to, id, kind, note, actions }): Placed[] => {
    const start = Math.max(0, Math.min(from, counted.length));
    const end = Math.max(start, Math.min(to, counted.length));
    const at = { from: changes.mapPos(start, 1), to: changes.mapPos(end, -1) };
    if (at.from >= at.to || view.state.sliceDoc(at.from, at.to) !== counted.slice(start, end)) return [];
    return [{ held: { source, id, kind, note, actions }, ...at }];
  });
  view.dispatch({ effects: give.of({ source, marks: placed }) });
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
  view.dispatch({ changes: { from: placed.from, to: placed.to, insert: text }, userEvent: 'input.replace', annotations: isolateHistory.of('full') });
  return !view.state.doc.eq(before);
};
