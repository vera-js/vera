/**
 * **Where a person was in a text, kept over a reload or for the next time**: the selection, and what undo knows. It is plain data, for a page to keep where it
 * likes, and it is laid on the textarea before its editor loads, as an editor that moves to another window leaves it.
 */
import { history, historyField, redo, undo } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { KEPT } from './kept.js';
import type { KeptField } from './kept.js';
import { viewIn } from './view-in.js';

/** For `JSON.stringify`. What is in it may change with a version; one that is not understood is not used. */
export type Place = { version: 1; text: string; from: number; to: number; undone?: unknown };

/** Says whether a text is the same one, without holding it: its length, and a sum over its letters by their places, below a prime. */
const markOf = (text: string): string => {
  let sum = 0;
  for (let i = 0; i < text.length; i++) sum = (sum * 65_599 + text.charCodeAt(i)) % 4_294_967_291;
  return `${text.length}-${sum.toString(36)}`;
};
const fieldOf = (editor: Element): KeptField | null => editor.querySelector('textarea');

/** The place now; null with no textarea. `undo: false` leaves out what undo knows, which holds every text that was taken out. */
export const placeOf = (editor: Element, { undo: withUndo = true }: { undo?: boolean | undefined } = {}): Place | null => {
  const field = fieldOf(editor);
  if (field === null) return null;
  const { value } = field;
  const place: Place = { version: 1, text: markOf(value), from: field.selectionStart, to: field.selectionEnd };
  const state = viewIn(editor)?.state;
  /** A script's value that the editor has not taken in yet: its places are of another text. */
  if (!state || state.doc.toString() !== value) return place;
  const { from, to } = state.selection.main;
  return { ...place, from, to, ...(withUndo ? { undone: (state.toJSON({ history: historyField }) as { history: unknown }).history } : {}) };
};

/** What undo knew, as the editor holds it; undefined where it is not of this text, or cannot be read. */
const undoneOf = (doc: string, undone: unknown): unknown => {
  try {
    const state = EditorState.fromJSON({ doc, selection: { ranges: [{ anchor: 0, head: 0 }], main: 0 }, history: undone }, { extensions: history() }, { history: historyField });
    /** A step of another text throws only once its text is made: every one is taken back, and every one done again. */
    for (const step of [undo, redo]) {
      let now = state;
      while (step({ state: now, dispatch: (tr) => (now = tr.state) }));
    }
    return state.field(historyField);
  } catch {
    return undefined;
  }
};

/**
 * Before the live editor loads: the caret goes there, and undo goes on, where the text is the one the place was taken in. In another text only the caret is
 * put, at its place or the end. False, and nothing done, for no place, one that cannot be read, or once the live editor is there.
 */
export const restorePlace = (editor: Element, place: unknown): boolean => {
  const field = fieldOf(editor);
  const { version, text, from, to, undone } = (place ?? {}) as Partial<Place>;
  if (field === null || version !== 1 || !Number.isInteger(from) || !Number.isInteger(to) || viewIn(editor)) return false;
  const { value } = field;
  field.setSelectionRange(from!, to!);
  const known = undone === undefined || text !== markOf(value) ? undefined : undoneOf(value, undone);
  const left = field[KEPT];
  if (known !== undefined) field[KEPT] = { text: value, undone: known };
  /** What a released editor left has a selection of its own, which would win over this one. */
  else if (left !== undefined) field[KEPT] = { text: left.text, undone: left.undone };
  return true;
};
