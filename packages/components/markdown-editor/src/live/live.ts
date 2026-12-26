/**
 * **The live Markdown editor over the author's textarea**: the language, its look, and bold, italic and strikethrough by the editor's own tree.
 * The element loads it by its own bare name, so a page that never shows an editor never pays for it, and one where it cannot load keeps the
 * textarea. What is the same for any language is `@verajs/field-editor`'s.
 */
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { syntaxTree } from '@codemirror/language';
import { Compartment, Prec } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { createFieldEditor } from '@verajs/field-editor';
import type { FieldEditor, FieldOptions } from '@verajs/field-editor';
import { COMMANDS, entered, formatted, freed, marksAt, pastedLink } from '../markdown-editor/commands.js';
import type { MarkdownCommand } from '../markdown-editor/commands.js';
import { emphasized } from '../markdown-editor/emphasis.js';
import { fencesOf } from '../markdown-editor/lines.js';
import { movedBlock } from '../markdown-editor/move.js';
import { NAMES } from '../markdown-editor/names.js';
import { adoptLook } from './look.js';
import { styling, symbolsShown, unseenAt } from './styling.js';
import { drawnTables, stepCell } from './tables.js';
import type { unseen } from '../unseen/unseen.js';
import type { EmphasisKind, MarkdownChange, MarkdownMarks, MarkdownState, Symbols } from '../types.js';

/** What `./unseen` gives, for `never`: the caller has loaded it. */
export type Rules = typeof unseen | null;
/** What the element hands over. */
export type LiveOptions = Omit<FieldOptions, 'language'> & { symbols: Symbols; rules: Rules };

/** The live editor, once it is loaded. */
export interface Live extends FieldEditor {
  /** The names of the commands there are. */
  readonly names: readonly string[];
  /** What a command makes of the text, or of another one, or null: also for a name that is none of ours. */
  format: (name: string, value?: string, given?: MarkdownState) => MarkdownChange | null;
  /** What the caret's line says of each command. */
  marks: () => MarkdownMarks;
  /** Enter in a list or a quote; null where it is the editor's own. */
  entered: () => MarkdownChange | null;
  /** An address pasted over words, as their link. */
  linked: (pasted: string) => MarkdownChange | null;
  showSymbols: (when: Symbols, rules: Rules) => void;
  /** Goes to the next cell of the table the caret is in, or the one before. */
  stepCell: (back: boolean) => boolean;
}

/**
 * A letter of a tag is that letter. The language's own HTML support would put `</div>` after `<div>`, which is more than was typed; it has no
 * option for it, so these two are typed before it is asked.
 */
const asTyped = EditorView.inputHandler.of((view, _from, _to, text, insert) => {
  if (view.composing || view.state.readOnly || (text !== '>' && text !== '/')) return false;
  view.dispatch(insert());
  return true;
});
/** After the plugins': one may read `->` as an arrow, or close tags. */
const { language, support } = markdown({ base: markdownLanguage, addKeymap: false, completeHTMLTags: false, pasteURLAsLink: false });
const MARKDOWN = [language, Prec.low([asTyped, support])];

/** Worked out by the editor's own tree; the others by the text's lines. */
const isEmphasis = (name: string): name is EmphasisKind => name === 'bold' || name === 'italic' || name === 'strike';
const isCommand = (name: string): name is MarkdownCommand => Object.hasOwn(COMMANDS, name);

const symbolsOf = (when: Symbols, rules: Rules): Extension => [symbolsShown.of(when), rules === null ? [] : rules(unseenAt, freed)];

const { parser } = markdownLanguage;
const parse = (text: string) => parser.parse(text);

export const createLive = ({ symbols, rules, ...options }: LiveOptions): Live => {
  const signs = new Compartment();
  const editor = createFieldEditor({
    ...options,
    language: [
      MARKDOWN,
      EditorView.lineWrapping,
      styling(),
      drawnTables(),
      signs.of(symbolsOf(symbols, rules)),
    ],
  });
  const { view } = editor;
  adoptLook(options.field);
  /** Kept while the text is the same: the marks are read at each caret move. */
  let known: { text: string; fences: [number, number][] } = { text: '', fences: [] };
  const emphasis = (kind: EmphasisKind, given?: MarkdownState): MarkdownChange | null => {
    const { text, from, to } = given ?? editor.state;
    const tree = syntaxTree(view.state);
    return emphasized(text, from, to, kind, parse, given !== undefined || tree.length < text.length ? undefined : tree);
  };
  /** Not spread: `state` is read anew at each use. */
  return Object.assign(editor, {
    names: NAMES,
    format: (name: string, value?: string, given?: MarkdownState) => {
      if (isEmphasis(name)) return emphasis(name, given);
      const state = given ?? editor.state;
      if (name === 'move-up' || name === 'move-down') return movedBlock(state, name === 'move-up');
      return isCommand(name) ? formatted(state, name, value) : null;
    },
    marks: () => {
      const { state } = editor;
      if (known.text !== state.text) known = { text: state.text, fences: fencesOf(state.text) };
      return /*@__NOINLINE__*/ marksAt(state, known.fences);
    },
    entered: () => entered(editor.state),
    linked: (pasted: string) => pastedLink(editor.state, pasted),
    showSymbols: (when: Symbols, rules: Rules) => view.dispatch({ effects: signs.reconfigure(symbolsOf(when, rules)) }),
    stepCell: (back: boolean) => stepCell(view, back),
  });
};
