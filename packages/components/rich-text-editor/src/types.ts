import type { Attrs, DOMOutputSpec, DOMParser as ProseParser, DOMSerializer, Fragment, MarkSpec, Node as ProseNode, NodeSpec, Schema, Slice } from 'prosemirror-model';
import type { Command, EditorState, Plugin } from 'prosemirror-state';
import type { LiveField } from '@verajs/components-utils';
import type { EditorView } from 'prosemirror-view';

/** One row of the `/` list: a command by its name, and its `value`, as a button has them. */
export type RichTextInsert = {
  label: string;
  /** Other words it is found by. */
  words?: string[];
  description?: string;
  command: string;
  value?: string;
  /** The heading it is listed under: the plugin's name without one. */
  group?: string;
};

/**
 * **A plugin, ours among them.** `nodes` and `marks` are ProseMirror's own specs, `parseDOM` and `toDOM` included; what they draw is walked by the
 * markup check. A command is ProseMirror's own, made for the button's `value`.
 */
export type RichTextPlugin = {
  name: string;
  /**
   * Its names take the place of the same names before it, ours included, where they would be refused as taken: a page's own `bold`, a `link`
   * mark with more attributes, an `active` of its own for one of our commands. A replaced node or mark keeps its place in the schema.
   */
  replaces?: boolean;
  nodes?: Record<string, NodeSpec>;
  marks?: Record<string, MarkSpec>;
  /** Elements beyond ours that its drawings and a paste may hold: a name, or one with attributes of its own. */
  elements?: MarkupElement[];
  /** By the name a button's `data-vera-command` has, or the tag's `data-format`, made for its `value`. */
  commands?: Record<string, (value?: string) => Command>;
  /** Whether a command is on at the selection, for a button's `aria-pressed`. */
  active?: Record<string, (state: EditorState, value?: string) => boolean>;
  /** A command's name by its keys: `Mod-Shift-h`. A later plugin is asked first, and passes on by answering false. */
  keys?: Record<string, string>;
  /** A command's words, by its name, for the keyboard shortcuts panel: a command with keys and words is shown there. */
  labels?: Record<string, string>;
  /** What it offers in the `/` list, in its order. */
  insert?: RichTextInsert[];
  /** Elements of its own `parseDOM`, or wrappers around them, that may go with no word said: neither held nor a reason to keep the textarea. */
  harmless?: string[];
  /** ProseMirror's own plugins, as they are: the line where our promises end. */
  proseMirror?: Plugin[];
};

/** `beforeformat`'s detail. */
export type RichTextFormatDetail = { name: string; value: string | undefined };

/** The methods of the element, and of a textarea that `./plain` serves. */
export type RichTextMethods = {
  format: (name: string, value?: string) => boolean;
  ready: () => Promise<boolean>;
};

/** The element as a page has it. */
export interface RichTextEditor extends HTMLElement, RichTextMethods {
  /** Type-only, for a TSX `onBeforeformat`: both editors send this name, each with its own detail, so it is on the element and not global. */
  readonly '~events'?: { beforeformat: CustomEvent<RichTextFormatDetail> };
  plugins?: RichTextPlugin[];
  /** On an empty block where the caret is. */
  prompt?: string;
  /** Said where the textarea is kept. */
  keptNote?: string;
  /** Said where the live editor could not load. */
  failedNote?: string;
  /** An image file pasted or dropped, sent where the page keeps pictures: the address it answers is put in as a figure. */
  upload?: (file: File) => Promise<string>;
  toolbar: string | null;
}

/** What the schema reads, by tag. */
export type Tags = { readonly inline: ReadonlySet<string>; readonly blocks: ReadonlySet<string>; readonly texts: ReadonlySet<string>; readonly atoms: ReadonlySet<string> };

/** One reading of the page's text, with what the rules note as they go. */
export type Reading = {
  tags: () => Tags;
  /** Tags that became another by a plugin's drawing: `mark>strong`. What its drawing writes is its own. */
  drawn: Set<string>;
  /**
   * Where a first reading would not write a text back as it was: the blocks in a holder, read each by itself; and each mark has a number of its own, in the page's
   * order, so two alike side by side stay two.
   */
  careful?: { inside: (holder: Element, kind: 'blocks' | 'item') => Fragment; count: () => number };
};

/**
 * What a node's or a mark's spec says of what it keeps, under `keeps`: the other tags it may be written with (`b` for a drawing of `strong`), and the elements its
 * drawing has inside whose attributes are kept too (a figure's `img`). With `pageOnly` it is read from the page's own text and from nothing else, and
 * with `source` it is written as its `html` says. One list for the reader, for `validate`, for the editor's drawing and for the writer.
 */
export type Keeps = { readonly tags?: readonly string[]; readonly inner?: readonly string[]; readonly pageOnly?: true; readonly source?: true };

/** How the content of one node or mark is read, so that nothing of it is lost. */
export type Bagging = {
  reading: Reading;
  keeps: Keeps;
  /** A holder of blocks, and whether it is one that begins with a paragraph: null for one of text, and for a mark. */
  holds: 'blocks' | 'item' | null;
  /** A mark, whose order among those around it is noted; what stands between two blocks is no mark's. */
  mark: boolean;
  /** What would be drawn for these attributes, or null where the plugin's drawing cannot say without its content. */
  drawing: (attrs: Attrs | null) => DOMOutputSpec | null;
};

/** What is lost, in a few words for development, and the page's element it is or is in. */
export type Loss = { what: string; at: Element | null };

/** One row of the table: a command's name, its words, and every key that runs it, in the order the plugins name them. */
export type KeyRow = { name: string; words: string; keys: string[] };

/** The live editor, once it is loaded. */
export interface Live extends LiveField {
  /** The engine's own view, for this package's tests: the element never hands it out. */
  prose: EditorView;
  /** Runs a command by its name; false where none has that name, it had nothing to do, the page refused it, or nothing may be written. */
  format: (name: string, value?: string) => boolean;
  /** Whether `name` is on at the selection, by the plugin that knows; false where none does. */
  isOn: (name: string, value?: string) => boolean;
  /** Whether a plugin has a command of that name. */
  has: (name: string) => boolean;
  /** Draws the placeholder and prompt again. */
  redraw: () => void;
  /**
   * Where the selection is drawn, in viewport pixels: the box around its two ends, or null where nothing is selected, the editor has no focus,
   * or the selection is out of what its scroller shows. Where a floating toolbar goes: in the top layer no pane clips it, so it is shown only
   * while what it is for is seen.
   */
  selectionBox: () => { left: number; right: number; top: number; bottom: number } | null;
  /** The toolbar that floats on the selection now (`toolbar="floating"`), or null for none: placed again, or given back. */
  float: (toolbar: HTMLElement | null) => void;
}

/** Kinds of a value: any text, or an address whose scheme is looked at. */
export type MarkupKind = 'text' | 'url';

/** An element that a plugin allows beside ours: a name, or one with attributes of its own. */
export type MarkupElement = string | { readonly tag: string; readonly attributes: Readonly<Record<string, MarkupKind>> };

/** What keeps a plugin's drawing and a pasted text from running anything. */
export type MarkupCheck = {
  /** What is wrong with a drawing, or null: words for the plugin's author, in production an empty text. `passed` answers for a value that the node's own `validate` let through. */
  refused: (answer: unknown, passed?: (value: string) => boolean) => string | null;
  /**
   * The body of a document that loads and runs nothing, with only what is allowed in it. It is for an editor's parser, whose schema drops what it does not name, and
   * never for a page: `class` and `data-…` are kept, and a page's styles and libraries listen to them. Parsed by `doc`'s own window, the
   * field's: a global `DOMParser` is another realm's in a frame, and there is none in a server's DOM.
   */
  clean: (html: string, doc: Document) => HTMLElement;
};

/** An attribute as the page wrote it. */
export type Pair = readonly [name: string, value: string];

/**
 * **What the schema does not name of an element of the page's**, on the node or the mark it became. Each part is there only where it says something:
 *
 * - `attributes`, in their order; and on the elements the drawing has inside, by tag, `inner`.
 * - `tag`, where the drawing has another (`b` for `strong`).
 * - `bare`: a holder's first words had no `<p>` around them; on a paragraph, its own words.
 * - `lacks`: elements of the drawing the page did not write (a `pre` with no `code`).
 * - `before` a block, and `after` the last one in a holder: what stood there, in the page's characters.
 * - `nth`: of two marks over the same words, the one with the lower number is the outer one; and two alike with a number each stay two.
 */
export type Own = {
  readonly attributes: readonly Pair[];
  readonly inner?: Readonly<Record<string, readonly Pair[]>>;
  readonly tag?: string;
  readonly bare?: true;
  readonly lacks?: readonly string[];
  readonly before?: string;
  readonly after?: string;
  readonly nth?: number;
};

/** One replacement on a document, what was typed on it since the page wrote, as places in it, and the document's own attributes that are others now. */
export type PageChange = { from: number; to: number; slice: Slice; typed: readonly (readonly [from: number, to: number])[]; whole?: Attrs };

/** The blocks used last, for the inserter. */
export type Recent = {
  /** The blocks used last, newest first, by their keys. */
  keys: () => readonly string[];
  /** `key` was used: it goes first. */
  use: (key: string) => void;
};

/** What each node and mark draws of itself, checked: the writer's, which puts all that is the page's own on it, where `toDOM` puts what the editor shows. */
export type Drawings = Pick<DOMSerializer, 'nodes' | 'marks'>;

/** A schema made of ours and the plugins', with all that reads and draws by it. */
export type Made = {
  schema: Schema;
  check: MarkupCheck;
  harmless: ReadonlySet<string>;
  drawings: Drawings;
  tags: Tags;
  /** What a plugin's rule says is nothing, as one selector; empty where there is none. */
  ignored: string;
  /** The parser of the page's own text, for one way of reading it. */
  parserOf: (reading: Reading) => ProseParser;
};

/** Where each top-level node of the page's own HTML begins and ends in its text. */
export type Places = ReadonlyMap<Node, readonly [from: number, to: number]>;

/** A block of the page's: the editor's HTML for it, the page's characters, and the editor's HTML for the block before it, where the page had nothing between the two. */
export type Piece = { ours: string; page: string; beside: string | null };

/**
 * A block as the editor writes it. `words` is the same with no tag, where it is a paragraph with nothing of its own on it, and `isLoose` says that the page wrote it so.
 * `piece` is the page's, on the very block that was read.
 */
export type Written = { before: string | undefined; ours: string; words: string | null; isLoose: boolean; piece?: Piece };

/** What is known of the text last read: another window's editor over the same text goes on with it. */
export type Known = { nodes: WeakMap<ProseNode, Written>; pieces: Map<string, Piece> };

/** Writes the document back as HTML. */
export type Writer = {
  /** One block, as HTML; its tags too where it is words the page had none around. */
  html: (node: ProseNode) => string;
  /** All of it, in an element of the document no window shows. */
  tree: (content: Fragment) => HTMLElement;
};

/** Sends an image file the reader pasted or dropped, and answers its address. */
export type Upload = (file: File) => Promise<string>;

/** How a host is served: by the tag, or by a mark on the page's own box. */
export type Way = {
  /** How development names the host. */
  subject: string;
  /** The attribute of a button that says its command. */
  command: 'data-format' | 'data-vera-command';
  /** What finds it, and one in it. */
  around: string;
  /** What the names of its options start with. */
  prefix: '' | 'data-vera-';
  /** Where the note of a text that is kept, or of an editor that did not load, is written, before `kept-note`. */
  noted: 'data-' | 'data-vera-';
  plugins: () => RichTextPlugin[] | undefined;
  /** The page's own words; undefined for ours. */
  prompt: () => string | undefined;
  keptNote: () => string | undefined;
  failedNote: () => string | undefined;
  upload: () => Upload | undefined;
  toolbar: () => string | null;
  /** For the page's own box, which nothing tells that it left the page. */
  left?: () => void;
};
