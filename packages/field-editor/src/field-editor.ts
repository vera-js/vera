/**
 * **A CodeMirror editor over the author's `<textarea>`, of no language**: the value both ways, `input` and `change`, undo, the limits and the
 * textarea's own attributes. What is written in it is the caller's, by `language`.
 *
 * **The textarea stays the form's.** It is laid out but unseen, not moved or replaced, and its value is written before the page hears of any change, so a
 * submit, a reset, `required` and the page's own listeners are as they were.
 */
import { defaultKeymap, history, historyKeymap, isolateHistory } from '@codemirror/commands';
import { Annotation, Compartment, EditorSelection, EditorState, Transaction } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { tellField, writeField } from '@verajs/components-utils';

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
  /** Reads the textarea's own attributes again. */
  follow: () => void;
  /** Takes a value the page wrote on the textarea since our last write. */
  adopt: () => void;
  release: () => void;
};

/** A change that came from the textarea: it is there already. */
const fromField = Annotation.define<boolean>();

/** The smallest replacement that makes `now` of `before`, so a caret outside it stays. */
const difference = (before: string, now: string): { from: number; to: number; insert: string } => {
  const most = Math.min(before.length, now.length);
  let from = 0;
  while (from < most && before.charCodeAt(from) === now.charCodeAt(from)) from++;
  let tail = 0;
  while (tail < most - from && before.charCodeAt(before.length - 1 - tail) === now.charCodeAt(now.length - 1 - tail)) tail++;
  return { from, to: before.length - tail, insert: now.slice(from, now.length - tail) };
};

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
  const { field, label, code = false } = options;
  const rights = new Compartment();
  /** What was last written to the textarea, as it reads back: a value that is not this is the page's. */
  let written = field.value;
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
      /** Counted as the textarea counts: a line break is one. Refused only where it would grow past the limit, as typing is there. */
      field.maxLength < 0
        ? []
        : EditorState.changeFilter.of((transaction) => {
            const next = transaction.newDoc.length;
            return transaction.annotation(fromField) === true || transaction.isUserEvent('undo') || transaction.isUserEvent('redo') || next <= field.maxLength || next <= transaction.startState.doc.length;
          }),
    ];
  };

  const write = (text: string): void => {
    /** Not by `field.value`: React would ignore the `input` after it. */
    writeField(field, text);
    written = field.value;
  };

  const view = new EditorView({
    root: field.getRootNode() as Document | ShadowRoot,
    state: EditorState.create({
      doc: field.value,
      selection: EditorSelection.single(field.selectionStart, field.selectionEnd),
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
        /** Tab is not in it: it leaves the text. */
        keymap.of([...historyKeymap, ...defaultKeymap]),
        options.language,
        look,
        rights.of(rightsOf()),
        options.extensions ?? [],
        EditorView.updateListener.of(({ docChanged, selectionSet, focusChanged, state, transactions }) => {
          if (docChanged && !transactions.every((each) => each.annotation(fromField) === true)) {
            write(state.doc.toString());
            tellField(field, 'input');
          }
          if (docChanged || selectionSet || focusChanged) options.onMove();
          /** The textarea's own `change`, at the moment it would fire. */
          if (focusChanged && !view.hasFocus && changedSince !== field.value) tellField(field, 'change');
          if (focusChanged) changedSince = field.value;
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
      /** The selection follows in a second step: a filter may refuse the change, and then its place could be outside the text. */
      view.dispatch({ changes: { from, to, insert }, userEvent: 'input.format', annotations: isolateHistory.of('full') });
      if (view.state.doc.eq(before)) return false;
      const { length } = view.state.doc;
      view.dispatch({ selection: EditorSelection.single(Math.min(select[0], length), Math.min(select[1], length)), scrollIntoView: true });
      view.focus();
      return true;
    },
    set(text, arrival = false) {
      write(text);
      /** What a script wrote is no change of the user's. */
      changedSince = written;
      const change = difference(view.state.doc.toString(), written);
      if (change.from === change.to && change.insert === '') return;
      view.dispatch({
        changes: change,
        annotations: [fromField.of(true), arrival ? Transaction.addToHistory.of(false) : isolateHistory.of('full')],
      });
    },
    follow: () => view.dispatch({ effects: rights.reconfigure(rightsOf()) }),
    adopt() {
      if (field.value !== written) live.set(field.value);
    },
    release() {
      const { from, to } = view.state.selection.main;
      view.destroy();
      field.setSelectionRange(from, to);
    },
  };
  return live;
};
