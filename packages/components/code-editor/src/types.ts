import type { Extension } from '@codemirror/state';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import type { FieldEditor } from '@verajs/field-editor';

/** What a plugin is. The language is one: `{ name: 'css', extensions: async () => (await import('@codemirror/lang-css')).css() }`. */
export type CodePlugin = {
  name: string;
  /** CodeMirror's own, asked as the live editor loads, and again at `setPlugins`. */
  extensions?: () => Extension | Promise<Extension>;
};

/** The element as a page has it. */
export interface CodeEditor extends HTMLElement {
  plugins?: CodePlugin[];
  readonly selection: { from: number; to: number } | null;
  select: (from: number, to?: number) => boolean;
  reveal: (at: number) => boolean;
  ready: () => Promise<boolean>;
  receive: (text: string, options?: ReceiveOptions) => Promise<Received>;
  setProblems: (list: readonly CodeProblem[]) => void;
  setPlugins: (list: CodePlugin[]) => void;
}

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

/** The live editor, once it is loaded. */
export interface Live extends FieldEditor {
  /** Indents the lines of the selection by one step, or takes one off. False where nothing may be written. */
  indent: (less: boolean) => boolean;
  show: (shown: Shown) => void;
  problems: (list: readonly CodeProblem[]) => void;
  /** The plugins' extensions, in place of those before. */
  plug: (extensions: Extension) => void;
}
