import type { Extension } from '@codemirror/state';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import type { CodeProblem } from './live/live.js';

export type { CodeProblem } from './live/live.js';

/** What a plugin is. The language is one: `{ name: 'css', extensions: async () => (await import('@codemirror/lang-css')).css() }`. */
export type CodePlugin = {
  name: string;
  /** CodeMirror's own, asked as the live editor loads, and again at `setPlugins`. */
  extensions?: () => Extension | Promise<Extension>;
};

/** The element as a page has it. */
export type CodeEditor = HTMLElement & {
  plugins?: CodePlugin[];
  readonly selection: { from: number; to: number } | null;
  select: (from: number, to?: number) => boolean;
  reveal: (at: number) => boolean;
  ready: () => Promise<boolean>;
  receive: (text: string, options?: ReceiveOptions) => Promise<Received>;
  setProblems: (list: readonly CodeProblem[]) => void;
  setPlugins: (list: CodePlugin[]) => void;
};
