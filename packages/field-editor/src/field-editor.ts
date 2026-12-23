/**
 * **A CodeMirror editor over the author's `<textarea>`, of no language**: the value both ways, `input` and `change`, undo, the limits and the
 * textarea's own attributes. What is written in it is the caller's, by `language`.
 *
 * **The textarea stays the form's.** It is laid out but unseen, not moved or replaced, and its value is written before the page hears of any change, so a
 * submit, a reset, `required` and the page's own listeners are as they were.
 */
import { defaultKeymap, history, historyField, historyKeymap, isolateHistory, redoDepth, undoDepth } from '@codemirror/commands';
import { Annotation, ChangeSet, Compartment, EditorSelection, EditorState, Prec, StateEffect, Transaction } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { asHeld, receiveInField, tellField, writeField } from '@verajs/components-utils';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import { changesBetween, mergeOf } from './merge.js';

/** The text, and the selection in it. */
export type TextState = { text: string; from: number; to: number };
/** A replacement, and the selection after it. */
export type TextChange = { from: number; to: number; insert: string; select: readonly [number, number] };

/** What the caller hands over. */
export type FieldOptions = {
  field: HTMLTextAreaElement;
  /** The text's accessible name. */
  label: string;
  /** Asked at each key before the editor's own: true where it was taken. */
  onKeyDown: (event: KeyboardEvent) => boolean;
  onPaste: (event: ClipboardEvent) => boolean;
  onDrop: (event: DragEvent) => boolean;
  /** After the text or the selection moved. */
  onMove: () => void;
  /** The language and its look, before the textarea's own attributes. */
  language: Extension;
  /** Code, not prose: left to right, and nothing corrected or capitalized where the textarea does not ask for it. */
  code?: boolean;
  /** The plugins', after the editor's own: one that must come first says so by CodeMirror's `Prec`. */
  extensions?: Extension;
};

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

/**
 * On a textarea whose editor was released: what undo knows, for the next one over the same text. An element that moves to another window, or is taken
 * out and put back, is wired anew. Not over an empty text: a page that clears one textarea for its next entry would have the last one's words brought back.
 * So a text its writer emptied is not brought back after a move.
 */
const KEPT = Symbol();
type Kept = { text: string; undone: unknown; selection: EditorSelection };

/** A change that came from the textarea: it is there already. */
const fromField = Annotation.define<boolean>();

/**
 * The editor's own colors are for a light page: on a dark one its caret, its focus line and its placeholder were not to be seen. These follow the
 * text's color, and a `language` before them has the last word.
 */
const look = EditorView.theme({
  '&.cm-focused': { outline: '2px solid currentcolor' },
  '.cm-content': { caretColor: 'currentcolor' },
  '.cm-placeholder': { color: 'inherit', opacity: '.75' },
});

export const createFieldEditor = (options: FieldOptions): FieldEditor => {
  const { label, code = false } = options;
  const field: HTMLTextAreaElement & { [KEPT]?: Kept } = options.field;
  const kept = field[KEPT]?.text === field.value ? field[KEPT] : undefined;
  field[KEPT] = undefined;
  const rights = new Compartment();
  /** What was last written to the textarea, as it reads back: a value that is not this is the page's. */
  let written = field.value;
  /** The page's changes that the editor has not taken in yet, on its text as it is now: `written` is that text with them. */
  let pending: ChangeSet | null = null;
  /** They are another document: no undo step. */
  let arrived = false;
  let released = false;
  /** A composition's end is waited for. */
  let waiting = false;
  /** The text when focus last came or went: `change` is told where it differs. */
  let changedSince = field.value;

  const rightsOf = (): Extension => {
    const off = field.matches(':disabled');
    const attributes: Record<string, string> = {
      'aria-label': label,
      'aria-multiline': 'true',
      role: 'textbox',
      spellcheck: String((!code || field.hasAttribute('spellcheck')) && field.spellcheck),
      dir: field.dir || (code ? 'ltr' : 'auto'),
    };
    for (const [name, value] of [
      ['lang', field.lang],
      ['autocapitalize', field.getAttribute('autocapitalize') ?? (code ? 'off' : 'sentences')],
      ['autocorrect', field.getAttribute('autocorrect') ?? (code ? 'off' : 'on')],
      ['enterkeyhint', field.enterKeyHint],
      ['aria-describedby', field.getAttribute('aria-describedby') ?? ''],
      ['aria-required', field.required ? 'true' : ''],
      ['aria-invalid', field.getAttribute('aria-invalid') ?? ''],
      ['aria-readonly', field.readOnly ? 'true' : ''],
      ['aria-disabled', off ? 'true' : ''],
    ])
      if (value !== '') attributes[name] = value;
    return [
      EditorState.readOnly.of(field.readOnly || off),
      /** A read-only text is focused and read by the caret, as a textarea's is; a disabled one is not. */
      EditorView.editable.of(!off),
      EditorView.contentAttributes.of(attributes),
      field.placeholder === '' ? [] : placeholder(field.placeholder),
      /**
       * Counted as the textarea counts: a line break is one. Refused only where it would grow past the limit, as typing is there. The highest transaction filter is the
       * last one asked, so what counts is what a plugin's filter made of the edit; a `changeFilter` is asked before those.
       */
      field.maxLength < 0
        ? []
        : Prec.highest(
            EditorState.transactionFilter.of((transaction) => {
              if (!transaction.docChanged || transaction.isUserEvent('undo') || transaction.isUserEvent('redo')) return transaction;
              const { changes, effects, newDoc, startState } = transaction;
              return newDoc.length <= field.maxLength || newDoc.length <= startState.doc.length ? transaction : { effects: StateEffect.mapEffects(effects, changes.invertedDesc) };
            }),
          ),
    ];
  };

  const write = (text: string): void => {
    /** Not by `field.value`: React would ignore the `input` after it. */
    writeField(field, text);
    written = field.value;
  };

  /** Nobody wrote in it yet: what comes now is the text itself, fetched after the editor was there, and taking it back would leave an empty page. */
  const untouched = (text: string): boolean => text === '' && undoDepth(view.state) === 0 && redoDepth(view.state) === 0;

  /** What the page wrote since our last write is kept beside what is typed, not under it. */
  const take = (): void => {
    const { value } = field;
    if (value === written) return;
    if (pending === null && untouched(written)) arrived = true;
    const theirs = ChangeSet.of(changesBetween(written, value), written.length);
    pending = pending === null ? theirs : pending.compose(theirs);
    /** What a script wrote is no change of the user's; one of theirs before it is still to be told. */
    if (changedSince === written) changedSince = value;
    written = value;
  };

  /** The page's changes in the editor, as a step of their own. Not while a composition runs: a change from outside would end it. */
  const settle = (): void => {
    if (pending === null) return;
    if (view.composing) return settleSoon();
    const changes = pending;
    pending = null;
    view.dispatch({
      changes,
      /** The textarea has it already: no filter may refuse it. */
      filter: false,
      annotations: [fromField.of(true), arrived ? Transaction.addToHistory.of(false) : isolateHistory.of('full')],
    });
    arrived = false;
  };
  /**
   * After the listeners: in one of them, those after it would hear of the later text first. A composition is asked about, not listened for: one in an
   * `EditContext` tells the element nothing. Its last change may come 50 ms after it, so its end is waited out too.
   */
  const settleSoon = (): void => {
    if (pending === null || waiting) return;
    if (!view.composing) return queueMicrotask(settle);
    waiting = true;
    const wait = (): void => {
      waiting = pending !== null && view.composing;
      setTimeout(waiting ? wait : settle, 100);
    };
    wait();
  };

  const view = new EditorView({
    root: field.getRootNode() as Document | ShadowRoot,
    state: EditorState.create({
      doc: field.value,
      selection: kept?.selection ?? EditorSelection.single(field.selectionStart, field.selectionEnd),
      extensions: [
        EditorView.domEventHandlers({
          keydown: (event) => options.onKeyDown(event),
          paste: (event) => options.onPaste(event),
          drop: (event) => options.onDrop(event),
          focus: () => {
            live.adopt();
            return false;
          },
        }),
        history(),
        kept === undefined ? [] : historyField.init(() => kept.undone),
        /** Tab is not in it: it leaves the text. */
        keymap.of([...historyKeymap, ...defaultKeymap]),
        options.language,
        look,
        rights.of(rightsOf()),
        options.extensions ?? [],
        EditorView.updateListener.of(({ changes, docChanged, selectionSet, focusChanged, state, transactions }) => {
          if (docChanged && !transactions.every((each) => each.annotation(fromField) === true)) {
            take();
            pending = pending && pending.map(changes);
            write((pending === null ? state.doc : pending.apply(state.doc)).toString());
            tellField(field, 'input');
            /** The page may have written another value as it heard. */
            take();
            settleSoon();
          }
          if (docChanged || selectionSet || focusChanged) options.onMove();
          /** The textarea's own `change`, at the moment it would fire. */
          if (focusChanged && !view.hasFocus) {
            const changed = changedSince !== written;
            changedSince = written;
            if (changed) tellField(field, 'change');
            take();
            settleSoon();
          }
        }),
      ],
    }),
  });

  const live: FieldEditor = {
    view,
    get state() {
      const { from, to } = view.state.selection.main;
      return { text: view.state.doc.toString(), from, to };
    },
    apply({ from, to, insert, select }) {
      if (view.state.readOnly) return false;
      const before = view.state.doc;
      /** Only what differs, so a mark or a fold on the words a command leaves as they are stays. */
      const changes = changesBetween(before.sliceString(from, to), asHeld(insert)).map((edit) => ({ from: from + edit.from, to: from + edit.to, insert: edit.insert }));
      const transaction = view.state.update({ changes, userEvent: 'input.format', annotations: isolateHistory.of('full') });
      view.dispatch(transaction);
      if (view.state.doc.eq(before)) return false;
      /** The selection comes in a second step: a filter may refuse the change, and then its place could be outside the text. One that made another change of it has set its own. */
      const { length } = view.state.doc;
      if (transaction.selection === undefined) view.dispatch({ selection: EditorSelection.single(Math.min(select[0], length), Math.min(select[1], length)), scrollIntoView: true });
      view.focus();
      return true;
    },
    set(text, arrival = false) {
      writeField(field, text);
      take();
      changedSince = written;
      if (arrival && pending !== null) arrived = true;
      settle();
    },
    async receive(given, { from: base, undo = true } = {}) {
      /** One that ends may still tell its last change, as `settleSoon` has it. */
      while (view.composing) await new Promise((resolve) => setTimeout(resolve, 100));
      if (released) return receiveInField(field, given, { from: base ?? written });
      live.adopt();
      const now = written;
      const merged = mergeOf(base === undefined ? now : asHeld(base), now, asHeld(given));
      if ('clashes' in merged) return { taken: false, now, clashes: merged.clashes };
      if (merged.edits.length === 0) return { taken: true };
      const changes = ChangeSet.of(merged.edits, now.length);
      writeField(field, changes.apply(view.state.doc).toString());
      if (changedSince === written) changedSince = field.value;
      written = field.value;
      view.dispatch({
        changes,
        filter: false,
        annotations: [fromField.of(true), undo && !untouched(now) ? isolateHistory.of('full') : Transaction.addToHistory.of(false)],
      });
      return { taken: true };
    },
    inside: (at, or) => (typeof at === 'number' && !Number.isNaN(at) ? Math.max(0, Math.min(Math.trunc(at), view.state.doc.length)) : or),
    select(from, to) {
      const start = live.inside(from, 0);
      view.dispatch({ selection: { anchor: start, head: live.inside(to, start) }, scrollIntoView: true });
    },
    reveal: (at) => view.dispatch({ effects: EditorView.scrollIntoView(live.inside(at, 0), { y: 'center' }) }),
    follow: () => view.dispatch({ effects: rights.reconfigure(rightsOf()) }),
    adopt() {
      take();
      settle();
    },
    release() {
      released = true;
      const { main } = view.state.selection;
      const { from, to } = pending === null ? main : main.map(pending);
      /** Else its steps are of another text. */
      if (pending === null && written !== '' && field.value === written) field[KEPT] = { text: written, undone: view.state.field(historyField), selection: view.state.selection };
      pending = null;
      view.destroy();
      field.setSelectionRange(from, to);
    },
  };
  return live;
};
