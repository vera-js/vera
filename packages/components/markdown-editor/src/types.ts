import type { Extension } from '@codemirror/state';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import type { MarkdownChange, MarkdownState } from './markdown-editor/commands.js';

export type { MarkdownChange, MarkdownCommand, MarkdownState } from './markdown-editor/commands.js';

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
export type MarkdownEditor = HTMLElement & MarkdownMethods & {
  plugins?: MarkdownPlugin[];
  readonly selection: { from: number; to: number } | null;
  /** Type-only, for a TSX handler. On the element and not global: both editors send `beforeformat`, each with its own detail, and an app may use `beforefiles` itself. */
  readonly '~events'?: { beforeformat: CustomEvent<MarkdownFormatDetail>; beforefiles: CustomEvent<MarkdownFilesDetail> };
};
