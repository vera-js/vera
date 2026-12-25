/**
 * **<vera-code-editor>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's `<textarea>` stays the form's. The live editor (`./live`, loaded when it is near) takes its place to the eye; until then, and where
 * it cannot load, it is a plain textarea.
 */
import { effect, isServer } from '@verajs/core';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import { ready, receive, reveal, select, selectionOf, serve, setPlugins, setProblems } from './code-editor/serve.js';
import type { CodeHost } from './code-editor/serve.js';
import type { CodePlugin, CodeProblem } from './types.js';

export type { CodeEditor, CodePlugin, CodeProblem } from './types.js';

/** The tag and the methods, handed to core's `define` by `register.ts`. No declared attribute: the setup watches its own. Each is the function of its name. */
export const options = {
  tag: 'vera-code-editor',
  ownsChildren: true,
  methods: {
    ready(this: CodeHost): Promise<boolean> {
      return ready(this);
    },
    setProblems(this: CodeHost, list: readonly CodeProblem[]): void {
      setProblems(this, list);
    },
    select(this: CodeHost, from: number, to?: number): boolean {
      return select(this, from, to);
    },
    reveal(this: CodeHost, at: number): boolean {
      return reveal(this, at);
    },
    receive(this: CodeHost, text: string, options?: ReceiveOptions): Promise<Received> {
      return receive(this, text, options);
    },
    setPlugins(this: CodeHost, list: CodePlugin[]): void {
      this.plugins = list;
      setPlugins(this, list);
    },
  },
} as const;

/** The setup: no render (the children are the author's). The look comes with the live editor. */
export const setup = (host: CodeHost) => {
  if (isServer()) return undefined;
  /** Not in `methods`: those are copied, and a getter's value with them. */
  if (!Object.hasOwn(host, 'selection')) Object.defineProperty(host, 'selection', { get: () => selectionOf(host), configurable: true });
  effect(() => serve(host, `<${host.localName}>`, ''));
  return undefined;
};
