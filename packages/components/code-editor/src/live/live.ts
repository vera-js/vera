/**
 * **The live code editor over the author's textarea**: its look, line numbers, folding, indenting and the problems marked in the text. The element
 * loads it by its own bare name, so a page that never shows an editor never pays for it. The language is the page's, by a plugin.
 */
import { indentLess, indentMore } from '@codemirror/commands';
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import { lintKeymap, setDiagnostics } from '@codemirror/lint';
import type { Diagnostic } from '@codemirror/lint';
import { Compartment } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { createFieldEditor } from '@verajs/field-editor';
import type { FieldEditor, FieldOptions } from '@verajs/field-editor';
import { LOOK, WORDS } from './look.js';

/** A problem in the text. A place past its end is the end. */
export type CodeProblem = {
  from: number;
  to: number;
  severity: 'error' | 'warning' | 'info' | 'hint';
  message: string;
};
/** What the host's attributes ask for. */
export type Shown = {
  numbers: boolean;
  folding: boolean;
  wrap: boolean;
};

export type LiveOptions = Omit<FieldOptions, 'language' | 'code'> & { shown: Shown };

export type Live = FieldEditor & {
  /** Indents the lines of the selection by one step, or takes one off. False where nothing may be written. */
  indent: (less: boolean) => boolean;
  show: (shown: Shown) => void;
  problems: (list: readonly CodeProblem[]) => void;
};

const { comment, invalid, keyword, literal, meta, string, regexp, tagName, typeName, className, attributeName, heading, strong, emphasis, link } = tags;
/** The closest name of a word wins, so a string is not colored as the literal it also is. A fallback: a highlighter of the page's, given by a plugin, replaces it. */
const highlighting = syntaxHighlighting(
  HighlightStyle.define([
    { tag: [keyword, tagName, heading], color: WORDS.keyword },
    { tag: [string, regexp, link], color: WORDS.string },
    { tag: [literal, typeName, className, attributeName], color: WORDS.value },
    { tag: [comment, meta], color: WORDS.comment },
    { tag: invalid, color: WORDS.invalid },
    { tag: strong, fontWeight: 'bold' },
    { tag: emphasis, fontStyle: 'italic' },
  ]),
  { fallback: true },
);

const extensionsOf = ({ numbers, folding, wrap }: Shown): Extension => [
  numbers ? lineNumbers() : [],
  folding ? [foldGutter(), keymap.of(foldKeymap)] : [],
  wrap ? EditorView.lineWrapping : [],
];

export const createLive = ({ shown, ...options }: LiveOptions): Live => {
  const asked = new Compartment();
  const editor = createFieldEditor({
    ...options,
    code: true,
    language: [asked.of(extensionsOf(shown)), bracketMatching(), indentOnInput(), keymap.of(lintKeymap), highlighting, EditorView.theme(LOOK)],
  });
  const { view } = editor;
  /** Not spread: `state` is read anew at each use. */
  return Object.assign(editor, {
    indent: (less: boolean) => (less ? indentLess : indentMore)(view),
    show: (now: Shown) => view.dispatch({ effects: asked.reconfigure(extensionsOf(now)) }),
    problems: (list: readonly CodeProblem[]) => {
      const { length } = view.state.doc;
      const inside = (at: number): number => Math.max(0, Math.min(at, length));
      const marks = list.map(({ from, to, severity, message }): Diagnostic => ({ from: inside(from), to: Math.max(inside(from), inside(to)), severity, message }));
      view.dispatch(setDiagnostics(view.state, marks));
    },
  });
};
