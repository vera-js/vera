/**
 * **<vera-rich-text-editor>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element` entry registers
 * nothing.
 *
 * The author's `<textarea>` holds HTML and stays the form's. The live editor (`./live`, ProseMirror, loaded when it is near) takes its place to the
 * eye; until then, where it cannot load, and where it would lose part of the text, it is a plain textarea. A press on a `data-format` button runs
 * the command of that name, with markdown-editor's names. All of it is `rich-text-editor/serve.ts`, which the page's own box has too (`./plain`).
 */
import { effect, isServer } from '@verajs/core';
import { afterPaint } from '@verajs/components-utils';
import { format, ready, WAKE, wire } from './rich-text-editor/serve.js';
import type { RichTextHost } from './rich-text-editor/serve.js';
import type { RichTextEditor, Way } from './types.js';

export type { RichTextEditor, RichTextFormatDetail, RichTextInsert, RichTextMethods, RichTextPlugin } from './types.js';

/** The tag as its setup has it: with its properties. */
type RichTextTag = RichTextHost & Pick<RichTextEditor, 'plugins' | 'prompt' | 'keptNote' | 'failedNote' | 'upload' | 'toolbar'>;
const tagWay = (host: RichTextTag): Way => ({
  subject: `<${host.localName}>`, command: 'data-format', around: host.localName, prefix: '', noted: 'data-',
  plugins: () => host.plugins, prompt: () => host.prompt, keptNote: () => host.keptNote, failedNote: () => host.failedNote, upload: () => host.upload, toolbar: () => host.toolbar,
});

/** The tag, its declared attribute and its methods, handed to core's `define` by `register.ts`. Each method is the function of its name. */
export const options = {
  tag: 'vera-rich-text-editor',
  attributes: ['toolbar'],
  ownsChildren: true,
  methods: {
    ready(this: RichTextHost): Promise<boolean> {
      return ready(this);
    },
    format(this: RichTextHost, name: string, value?: string): boolean {
      return format(this, name, value);
    },
  },
} as const;

/**
 * The nearest element of the host's tag around a part, by its parents: what `closest(host.localName)` answers, with no selector matched. At
 * connect the two checks were 0.04 ms of the first paint on WebKit (macOS, over an empty element).
 */
const ownerOf = (node: Element, tag: string): Element | null => {
  let at = node.parentElement;
  while (at !== null && at.localName !== tag) at = at.parentElement;
  return at;
};

/** An attribute written at connect goes back to what the page had, unless the page wrote it since. */
const giveBack =(node: Element, name: string, ours: string, was: string | null): void => {
  if (node.getAttribute(name) !== ours) return;
  if (was === null) node.removeAttribute(name);
  else node.setAttribute(name, was);
};

/** The setup: no render (the children are the author's), and no look. */
export const setup = (host: RichTextTag) => {
  if (isServer()) return undefined;
  /**
   * The editor is the page's textarea until it goes live, so of ours only what a page styles is in its first paint: the wiring (the textarea found and
   * watched, the in-view observer, the buttons, the toolbar attribute) is made two frames on, clear of that paint. At insertion it was
   * 1.3 ms of a 1.4 ms cost over an empty element on WebKit (macOS, headed, 40 pages an arm), against an allowance of 0.35; a frame then a
   * task was not clear of it (the task ran before the frame's next message), and a signal with two effects waiting on it still cost
   * 0.32. One effect is the host's from the start, so a removal cancels or undoes the wiring and a return schedules it again, as any
   * effect is. `load="eager"` waits for nothing, and `ready()` or `format()` before then wire it at once.
   */
  effect(() => {
    /**
     * What a page styles is there for its first paint, as the README promises: the host's mark and `loading`, and the toolbar's part,
     * where the first textarea is the host's own. The wiring writes the same, and gives back to these, so `live`, `kept` and `failed` are
     * as before. Direct writes and one lookup each, not the wiring's borrow and its walk over every textarea: those cost 0.14 ms of this
     * paint on WebKit (macOS, over an empty element), the writes 0.04. Where a nested editor's textarea or toolbar comes first, the marks
     * wait for the wiring, as before.
     */
    const first = host.querySelector('textarea');
    const own = first !== null && ownerOf(first, host.localName) === host;
    const bar = own ? host.querySelector<HTMLElement>('[role="toolbar"]') : null;
    const toolbar = bar !== null && ownerOf(bar, host.localName) === host ? bar : null;
    const was: [string | null, string | null, string | null] | null = own ? [host.getAttribute('data-vera-rich-text-editor'), host.getAttribute('data-vera-state'), toolbar?.getAttribute('data-vera-part') ?? null] : null;
    if (own) {
      host.setAttribute('data-vera-rich-text-editor', '');
      host.setAttribute('data-vera-state', 'loading');
      toolbar?.setAttribute('data-vera-part', 'toolbar');
    }
    /** After the marks: `load="eager"` wires at once, and the wiring writes over them. */
    const later = /*@__NOINLINE__*/ afterPaint(host, host.getAttribute('load') === 'eager', () => wire(host, tagWay(host)));
    host[WAKE] = later.wake;
    return () => {
      host[WAKE] = undefined;
      later.release();
      if (was !== null) {
        giveBack(host, 'data-vera-rich-text-editor', '', was[0]);
        giveBack(host, 'data-vera-state', 'loading', was[1]);
        if (toolbar !== null) giveBack(toolbar, 'data-vera-part', 'toolbar', was[2]);
      }
    };
  });
  return undefined;
};
