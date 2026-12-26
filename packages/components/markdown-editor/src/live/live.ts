/**
 * **The live Markdown editor over the author's textarea**: the language, its look, and bold, italic and strikethrough by the editor's own tree.
 * The element loads it by its own bare name, so a page that never shows an editor never pays for it, and one where it cannot load keeps the
 * textarea. What is the same for any language is `@verajs/field-editor`'s.
 */
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { syntaxTree } from '@codemirror/language';
import { Compartment, Facet, Prec } from '@codemirror/state';
import type { EditorState, Extension, TransactionSpec } from '@codemirror/state';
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
import { kept } from './kept.js';
import { drawnTables, stepCell, typedIn } from './tables.js';
import type { unseen } from '../unseen/unseen.js';
import type { Tree } from '@lezer/common';
import type { EmphasisKind, MarkdownChange, MarkdownMarks, MarkdownState, MarkdownSyntax, Symbols } from '../types.js';

/** The looks of what is typed next, where a press can change them with nothing chosen. */
export type NextLooks = {
  /** Whether the caret stands in no word: in one, the word is meant. */
  isBetween: (state: EditorState) => boolean;
  on: (state: EditorState) => ReadonlySet<EmphasisKind>;
  toggle: (view: EditorView, kind: EmphasisKind) => void;
  /** A copy that comes back, in its place: its words alone where its looks cannot go in. */
  place: (state: EditorState, markdown: string, plain: string) => TransactionSpec;
};
const looks = Facet.define<NextLooks, NextLooks | undefined>({ combine: ([given]) => given });
/** What `./unseen` works with and is this module's, handed in so that it is not there twice. */
export type Given = {
  words: typeof unseenAt;
  freed: typeof freed;
  /** Bold, italic or strikethrough on these letters of a text and on no other, on or off. */
  restyle: (kind: EmphasisKind, state: MarkdownState) => MarkdownChange | null;
  parse: (text: string) => Tree;
  looks: typeof looks;
  typedIn: typeof typedIn;
};
/** What `./unseen` gives, for `never`: the caller has loaded it. */
export type Rules = typeof unseen | null;
/** What the element hands over. */
export type LiveOptions = Omit<FieldOptions, 'language'> & { symbols: Symbols; rules: Rules; syntax?: MarkdownSyntax[] };

/** The live editor, once it is loaded. */
export interface Live extends FieldEditor {
  /** The names of the commands there are. */
  readonly names: readonly string[];
  /** What a command makes of the text, or of another one, or null: also for a name that is none of ours. */
  format: (name: string, value?: string, given?: MarkdownState) => MarkdownChange | null;
  /** For a press that changes no text yet, what it does: bold, italic or strikethrough for what is typed next. Null where there is none. */
  waits: (name: string) => (() => void) | null;
  /** What the caret's line says of each command. */
  marks: () => MarkdownMarks;
  /** Enter in a list or a quote; null where it is the editor's own. */
  entered: () => MarkdownChange | null;
  /** An address pasted over words, as their link. */
  linked: (pasted: string) => MarkdownChange | null;
  /** Takes in a copy out of an editor of ours, with its looks. */
  kept: (data: DataTransfer) => boolean;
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
const languageOf = (syntax: MarkdownSyntax[]): { extension: Extension; parse: (text: string) => Tree } => {
  const { language, support } = markdown({ base: markdownLanguage, extensions: syntax, addKeymap: false, completeHTMLTags: false, pasteURLAsLink: false });
  /** Its type says `Parser`; it is Lezer's for Markdown, which takes more rules. */
  const base = markdownLanguage.parser as typeof markdownLanguage.parser & { configure: (more: MarkdownSyntax) => typeof markdownLanguage.parser };
  const parser = syntax.length === 0 ? base : base.configure(syntax);
  return { extension: [language, Prec.low([asTyped, support])], parse: (text) => parser.parse(text) };
};
/** With no plugin's rules in it, one for all editors. */
const MARKDOWN = languageOf([]);

/** Worked out by the editor's own tree; the others by the text's lines. */
const isEmphasis = (name: string): name is EmphasisKind => name === 'bold' || name === 'italic' || name === 'strike';
const isCommand = (name: string): name is MarkdownCommand => Object.hasOwn(COMMANDS, name);

export const createLive = ({ symbols, rules, syntax = [], ...options }: LiveOptions): Live => {
  const { extension, parse } = syntax.length === 0 ? MARKDOWN : languageOf(syntax);
  const restyle: Given['restyle'] = (kind, { text, from, to }) => emphasized(text, from, to, kind, parse, undefined, true);
  const symbolsOf = (when: Symbols, its: Rules): Extension => [symbolsShown.of(when), its === null ? [] : its({ words: unseenAt, freed, restyle, parse, looks, typedIn })];
  const signs = new Compartment();
  const editor = createFieldEditor({
    ...options,
    language: [
      extension,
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
  /** Those of the next letter, with the caret in no word. */
  const next = (): NextLooks | undefined => {
    const its = view.state.facet(looks);
    return its?.isBetween(view.state) === true ? its : undefined;
  };
  /** Not spread: `state` is read anew at each use. */
  return Object.assign(editor, {
    names: NAMES,
    format: (name: string, value?: string, given?: MarkdownState) => {
      if (isEmphasis(name)) return given === undefined && next() !== undefined ? null : emphasis(name, given);
      const state = given ?? editor.state;
      if (name === 'move-up' || name === 'move-down') return movedBlock(state, name === 'move-up');
      return isCommand(name) ? formatted(state, name, value) : null;
    },
    waits: (name: string) => {
      const its = isEmphasis(name) ? next() : undefined;
      return its === undefined ? null : () => its.toggle(view, name as EmphasisKind);
    },
    marks: () => {
      const { state } = editor;
      if (known.text !== state.text) known = { text: state.text, fences: fencesOf(state.text) };
      const marks = /*@__NOINLINE__*/ marksAt(state, known.fences);
      const its = next()?.on(view.state);
      return its === undefined ? marks : { ...marks, on: new Set([...[...marks.on].filter((name) => !isEmphasis(name)), ...its]) };
    },
    entered: () => entered(editor.state),
    linked: (pasted: string) => pastedLink(editor.state, pasted),
    kept: (data: DataTransfer) => {
      const { text, from, to } = editor.state;
      const markdown = fencesOf(text).some(([start, end]) => from > start && from <= end) ? null : kept(data, parse);
      if (markdown === null) return false;
      const own = view.state.facet(looks);
      const end = from + markdown.length;
      const change = own === undefined ? { changes: { from, to, insert: markdown }, selection: { anchor: end }, userEvent: 'input.paste' } : own.place(view.state, markdown, data.getData('text/plain'));
      view.dispatch(change, { scrollIntoView: true });
      return true;
    },
    showSymbols: (when: Symbols, rules: Rules) => view.dispatch({ effects: signs.reconfigure(symbolsOf(when, rules)) }),
    stepCell: (back: boolean) => stepCell(view, back),
  });
};
