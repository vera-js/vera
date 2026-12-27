import type { markdown } from '@codemirror/lang-markdown';
import type { EditorState, Extension, TransactionSpec } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import type { Tree } from '@lezer/common';

/** Rules for the parser of Markdown, as `@lezer/markdown` takes them. */
export type MarkdownSyntax = NonNullable<NonNullable<Parameters<typeof markdown>[0]>['extensions']>;

/** What a plugin is: an object with any of these. `commands` and `paste` are pure, and answer null to leave it to the next one or the browser. */
export type MarkdownPlugin = {
  name: string;
  /** By the name a button's `data-vera-command` has, or the tag's `data-format`. */
  commands?: Record<string, (state: MarkdownState, value?: string) => MarkdownChange | null>;
  /** A command's name by its keys, with its value after a space: `{ 'Mod-Shift-e': 'mark', 'Mod-Alt-t': 'table 3' }`. `Mod` is Meta on Apple platforms and Control elsewhere. */
  keys?: Record<string, string>;
  paste?: (data: DataTransfer, state: MarkdownState) => MarkdownChange | null;
  /** CodeMirror extensions, asked once, as the live editor loads: it may import them then. One that throws leaves the textarea. */
  extensions?: () => Extension | Promise<Extension>;
  /** What the editor's Markdown has beside its own, read as the live editor loads. */
  syntax?: MarkdownSyntax;
};

/** `beforeformat`'s detail. */
export type MarkdownFormatDetail = { name: string; value: string | undefined; change: MarkdownChange };
/** `beforefiles`' detail: the files, where in the text they would go, and the words that were pasted beside them (Excel and Word copy a picture of the words too). */
export type MarkdownFilesDetail = { files: File[]; at: number; text: string };

/** One of `commands()`'s list. */
export type MarkdownCommandState = {
  name: string;
  /** Its keys as a plugin writes them, `Mod-b`; null with none. */
  keys: string | null;
  /** Whether the caret stands in it, so a press would take it off. False where nobody can say: a plugin's own. */
  on: boolean;
  /** `heading`'s level at the caret, while it is on. */
  value?: string | undefined;
};

/** The methods of the element, and of a textarea that `./plain` serves. */
export type MarkdownMethods = {
  format: (name: string, value?: string) => boolean;
  insert: (text: string, at?: number) => boolean;
  select: (from: number, to?: number) => boolean;
  reveal: (at: number) => boolean;
  commands: () => MarkdownCommandState[];
  receive: (text: string, options?: ReceiveOptions) => Promise<Received>;
  ready: () => Promise<boolean>;
};

/** The element as a page has it. */
export interface MarkdownEditor extends HTMLElement, MarkdownMethods {
  plugins?: MarkdownPlugin[];
  readonly selection: { from: number; to: number } | null;
  /** Type-only, for a TSX handler. On the element and not global: both editors send `beforeformat`, each with its own detail, and an app may use `beforefiles` itself. */
  readonly '~events'?: { beforeformat: CustomEvent<MarkdownFormatDetail>; beforefiles: CustomEvent<MarkdownFilesDetail> };
}

/** When the signs are in sight, by the host's `symbols`: where the caret is, always, or never. */
export type Symbols = 'caret' | 'always' | 'never';

/** A text and what is selected in it. */
export type MarkdownState = {
  text: string;
  from: number;
  to: number;
};

/** One replacement, and the selection after it. */
export type MarkdownChange = {
  from: number;
  to: number;
  insert: string;
  select: [from: number, to: number];
};

/** One replacement in the text. */
export type Edit = {
  from: number;
  to: number;
  insert: string;
};

/** What the caret's line says of each command: true where a press would take it off. `heading` is the level. */
export type MarkdownMarks = {
  heading: number;
  on: ReadonlySet<string>;
};

/** The emphases a command puts on or takes off. */
export type EmphasisKind = 'bold' | 'italic' | 'strike';

/** The looks of what is typed next, where a press can change them with nothing chosen. */
export type NextLooks = {
  /** Whether the caret stands in no word: in one, the word is meant. */
  isBetween: (state: EditorState) => boolean;
  on: (state: EditorState) => ReadonlySet<EmphasisKind>;
  toggle: (view: EditorView, kind: EmphasisKind) => void;
  /** A copy that comes back, in its place: its words alone where its looks cannot go in. */
  place: (state: EditorState, markdown: string, plain: string) => TransactionSpec;
};

/** What a span is. */
export type InlineKind = 'bold' | 'italic' | 'strike' | 'code' | 'link';

/** A styled stretch: its two marks as `[from, to]`, and the words between them. */
export type Span = {
  kind: InlineKind;
  open: [from: number, to: number];
  close: [from: number, to: number];
};

/** What a list's line is. */
export type ListKind = 'bullets' | 'numbers' | 'tasks';

/** A line's parts, as positions in the text: the quote's marks, then the indent and the item's mark, then a heading's, then the words. */
export type Line = {
  from: number;
  to: number;
  /** After the quote's marks; `from` with none. */
  quoted: number;
  list: ListKind | null;
  /** The item's mark with the space after it, its box included; both at the indent's end with none. */
  mark: [from: number, to: number];
  /** `-`, `12.` and so on, with no space and no box. */
  sign: string;
  heading: number;
  words: number;
  /** The end of the line of `===` or `---` that makes it a heading; `to` with none. */
  under: number;
};

/** What opens a menu, and where it may. */
export type SuggestSign = {
  /** The sign: `/`, `:`, `@`, `[[`. */
  open: string;
  /** What it must begin: a word (the default), the line's words, or nothing. */
  begins?: 'word' | 'line' | 'anywhere' | undefined;
  /** Also in code, an address, an HTML tag and front matter. */
  inCode?: boolean | undefined;
  /** What is typed after it may have spaces in it. */
  spaces?: boolean | undefined;
  /** How many characters after it open the menu. Default: 0. */
  min?: number | undefined;
};

/** The tree of the text, read at least as far as `upto`; null where that is not known yet. */
export type TreeOf = (upto: number) => Tree | null;

/** The quotes around words, and those of a quote in a quote. A space in one is written with it. */
export type TypographyQuotes = readonly [open: string, close: string, innerOpen: string, innerClose: string];
