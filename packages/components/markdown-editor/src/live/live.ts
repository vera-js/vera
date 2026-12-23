/**
 * **The live Markdown editor over the author's textarea**: the language, its look, and bold, italic and strikethrough by the editor's own tree.
 * The element loads it by its own bare name, so a page that never shows an editor never pays for it, and one where it cannot load keeps the
 * textarea. What is the same for any language is `@verajs/field-editor`'s.
 */
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { syntaxTree } from '@codemirror/language';
import { Compartment, Prec } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { createFieldEditor } from '@verajs/field-editor';
import type { FieldEditor, FieldOptions } from '@verajs/field-editor';
import type { MarkdownChange } from '../markdown-editor/commands.js';
import { emphasized } from '../markdown-editor/emphasis.js';
import type { EmphasisKind } from '../markdown-editor/emphasis.js';
import { movedBlock } from '../markdown-editor/move.js';
import { styling, symbolsShown } from './styling.js';
import { drawnTables, stepCell } from './tables.js';

/** What the element hands over. */
export type LiveOptions = Omit<FieldOptions, 'language'> & { symbols: boolean };

export type Live = FieldEditor & {
  /** Bold, italic or strikethrough, by the editor's own tree. */
  emphasis: (kind: EmphasisKind) => MarkdownChange | null;
  /** The block the caret is in, one place up or down. */
  moved: (up: boolean) => MarkdownChange | null;
  showSymbols: (on: boolean) => void;
  /** Goes to the next cell of the table the caret is in, or the one before. */
  stepCell: (back: boolean) => boolean;
};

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

const { parser } = markdownLanguage;
const parse = (text: string) => parser.parse(text);

export const createLive = ({ symbols, ...options }: LiveOptions): Live => {
  const signs = new Compartment();
  const editor = createFieldEditor({
    ...options,
    language: [
      MARKDOWN,
      EditorView.lineWrapping,
      styling(),
      drawnTables(),
      signs.of(symbolsShown.of(symbols)),
    ],
  });
  const { view } = editor;
  /** Not spread: `state` is read anew at each use. */
  return Object.assign(editor, {
    emphasis: (kind: EmphasisKind) => {
      const { text, from, to } = editor.state;
      const tree = syntaxTree(view.state);
      return emphasized(text, from, to, kind, parse, tree.length < text.length ? undefined : tree);
    },
    moved: (up: boolean) => movedBlock(editor.state, up),
    showSymbols: (on: boolean) => view.dispatch({ effects: signs.reconfigure(symbolsShown.of(on)) }),
    stepCell: (back: boolean) => stepCell(view, back),
  });
};
