/**
 * **The live code editor over the author's textarea**: its look, line numbers, folding, indenting and the problems marked in the text. The element
 * loads it by its own bare name, so a page that never shows an editor never pays for it. The language is the page's, by a plugin.
 */
import { indentLess, indentMore } from '@codemirror/commands';
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import { forEachDiagnostic, lintGutter, lintKeymap, setDiagnostics } from '@codemirror/lint';
import type { Diagnostic } from '@codemirror/lint';
import { Compartment } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { createFieldEditor } from '@verajs/field-editor';
import type { FieldEditor, FieldOptions } from '@verajs/field-editor';
import { LOOK, WORDS } from './look.js';

/** A problem in the text. A place past its end is the end; a `from` that is no number is the start, a `to` that is none is `from`. */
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
  /** Selects, and scrolls there. No focus. */
  select: (from: number, to: number) => void;
  /** Scrolls a place to the middle. The selection stays. */
  reveal: (at: number) => void;
  /** The plugins' extensions, in place of those before. */
  plug: (extensions: Extension) => void;
};

/** Said to a screen reader while an error is marked: the eighth function key then goes to it. */
const WRONG = EditorView.contentAttributes.of({ 'aria-invalid': 'true' });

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
  /** A problem is marked beside its line too, where one sees it with the line off screen, as VS Code does. */
  numbers ? [lineNumbers(), lintGutter()] : [],
  folding ? [foldGutter(), keymap.of(foldKeymap)] : [],
  wrap ? EditorView.lineWrapping : [],
];

export const createLive = ({ shown, extensions = [], ...options }: LiveOptions): Live => {
  const asked = new Compartment();
  const plugged = new Compartment();
  const flagged = new Compartment();
  /** Written only when it changes. */
  let wrong = false;
  let numbered = shown.numbers;
  const editor = createFieldEditor({
    ...options,
    code: true,
    language: [asked.of(extensionsOf(shown)), flagged.of([]), bracketMatching(), indentOnInput(), keymap.of(lintKeymap), highlighting, EditorView.theme(LOOK)],
    extensions: plugged.of(extensions),
  });
  const { view } = editor;
  /** A place in the text. CodeMirror throws a RangeError at one that is NaN or past the end. */
  const inside = (at: unknown, or: number): number => (typeof at === 'number' && !Number.isNaN(at) ? Math.max(0, Math.min(Math.trunc(at), view.state.doc.length)) : or);
  /** Not spread: `state` is read anew at each use. */
  return Object.assign(editor, {
    indent: (less: boolean) => (less ? indentLess : indentMore)(view),
    show: (now: Shown) => {
      view.dispatch({ effects: asked.reconfigure(extensionsOf(now)) });
      /** A gutter put back starts with no mark: the problems in the text, where edits have moved them, are marked there again. */
      if (now.numbers && !numbered) {
        const kept: Diagnostic[] = [];
        forEachDiagnostic(view.state, (problem, from, to) => kept.push({ ...problem, from, to }));
        if (kept.length > 0) view.dispatch(setDiagnostics(view.state, kept));
      }
      numbered = now.numbers;
    },
    problems: (list: readonly CodeProblem[]) => {
      const marks = list.map(({ from, to, severity, message }): Diagnostic => {
        const start = inside(from, 0);
        return { from: start, to: Math.max(start, inside(to, start)), severity, message };
      });
      const now = marks.some(({ severity }) => severity === 'error');
      view.dispatch(setDiagnostics(view.state, marks), now === wrong ? {} : { effects: flagged.reconfigure(now ? WRONG : []) });
      wrong = now;
    },
    select: (from: number, to: number) => {
      const start = inside(from, 0);
      view.dispatch({ selection: { anchor: start, head: inside(to, start) }, scrollIntoView: true });
    },
    reveal: (at: number) => view.dispatch({ effects: EditorView.scrollIntoView(inside(at, 0), { y: 'center' }) }),
    plug: (now: Extension) => view.dispatch({ effects: plugged.reconfigure(now) }),
  });
};
