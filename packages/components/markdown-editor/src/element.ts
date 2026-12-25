/**
 * **<vera-markdown-editor>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's `<textarea>` stays the form's. The live editor (`./live`, loaded when it is near) takes its place to the eye; until then, and where
 * it cannot load, it is a plain textarea. In the editor the element adds what a press on a `data-format` button, a key, Enter in a list and an
 * address pasted over words do to the text, each taken back by one undo. All of it is `markdown-editor/serve.ts`, which the page's own box has too (`./plain`).
 */
import { effect, isServer } from '@verajs/core';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import { commands, format, insert, ready, receive, reveal, select, selectionOf, serve } from './markdown-editor/serve.js';
import type { MarkdownHost } from './markdown-editor/serve.js';
import type { MarkdownCommandState } from './types.js';

export type { MarkdownCommand } from './markdown-editor/commands.js';
export type { MarkdownChange, MarkdownCommandState, MarkdownEditor, MarkdownFilesDetail, MarkdownFormatDetail, MarkdownMethods, MarkdownPlugin, MarkdownState } from './types.js';

/** The tag and the methods, handed to core's `define` by `register.ts`. No declared attribute: each is read when it is used. Each method is the function of its name. */
export const options = {
  tag: 'vera-markdown-editor',
  ownsChildren: true,
  methods: {
    ready(this: MarkdownHost): Promise<boolean> {
      return ready(this);
    },
    format(this: MarkdownHost, name: string, value?: string): boolean {
      return format(this, name, value);
    },
    insert(this: MarkdownHost, text: string, at?: number): boolean {
      return insert(this, text, at);
    },
    select(this: MarkdownHost, from: number, to?: number): boolean {
      return select(this, from, to);
    },
    reveal(this: MarkdownHost, at: number): boolean {
      return reveal(this, at);
    },
    commands(this: MarkdownHost): MarkdownCommandState[] {
      return commands(this);
    },
    receive(this: MarkdownHost, text: string, options?: ReceiveOptions): Promise<Received> {
      return receive(this, text, options);
    },
  },
} as const;

/** The setup: no render (the children are the author's), and no look. */
export const setup = (host: MarkdownHost) => {
  if (isServer()) return undefined;
  /** Not in `methods`: those are copied, and a getter's value with them. */
  if (!Object.hasOwn(host, 'selection')) Object.defineProperty(host, 'selection', { get: () => selectionOf(host), configurable: true });
  effect(() => serve(host, `<${host.localName}>`, ''));
  return undefined;
};
