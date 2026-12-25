import type { MarkSpec, NodeSpec } from 'prosemirror-model';
import type { Command, EditorState, Plugin } from 'prosemirror-state';
import type { MarkupElement } from './live/markup-check.js';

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
export type RichTextEditor = HTMLElement & RichTextMethods & {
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
};
