/** The types that more than one file of the package uses, or that it gives out. */
import type { EditorView } from '@codemirror/view';
import type { Received, ReceiveOptions } from '@verajs/components-utils';

/** The text, and the selection in it. */
export type TextState = { text: string; from: number; to: number };

/** A replacement, and the selection after it. */
export type TextChange = { from: number; to: number; insert: string; select: readonly [number, number] };

/** A CodeMirror view in a textarea's place, and what its host asks of it. */
export type FieldEditor = {
  readonly view: EditorView;
  readonly state: TextState;
  /** One undo step; false where nothing may be written. */
  apply: (change: TextChange) => boolean;
  /** A text from outside: an undo step of its own, or none where `arrival` says it is another document. */
  set: (text: string, arrival?: boolean) => void;
  /** A text from outside, put beside what was typed since the one it was made from. Waits for a composition's end. */
  receive: (text: string, options?: ReceiveOptions) => Promise<Received>;
  /** A place in the text for `at`, or `or` where it is no number. CodeMirror throws a RangeError at one that is NaN or past the end. */
  inside: (at: unknown, or: number) => number;
  /** Selects, and scrolls there. No focus. */
  select: (from: number, to: number) => void;
  /** Scrolls a place to the middle. The selection stays. */
  reveal: (at: number) => void;
  /** Reads the textarea's own attributes again. */
  follow: () => void;
  /** Takes a value the page wrote on the textarea since our last write. */
  adopt: () => void;
  release: () => void;
};

/** A stretch of a text, by the places of its two ends. */
export type TextRange = { from: number; to: number };

/** A stretch, and what is put in its place. */
export interface TextEdit extends TextRange { insert: string }
