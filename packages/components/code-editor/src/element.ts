/**
 * **<vera-code-editor>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's `<textarea>` stays the form's. The live editor (`./live`, loaded when it is near) takes its place to the eye; until then, and where
 * it cannot load, it is a plain textarea.
 */
import type { Extension } from '@codemirror/state';
import { effect, isServer } from '@verajs/core';
import { afterPaint, composing, receiveInField, serveFound, swapField } from '@verajs/components-utils';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import type { CodeProblem, Live, Shown } from './live/live.js';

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

/** Not mangled: the methods are built in one place and the setup in another. */
const CONTROLS = '_$veraCode$';
/** The live editor with what the page wrote on the textarea taken in, since places are counted in its value; null where there is none. */
const current = (host: CodeHost): Live | null => {
  const live = host[CONTROLS]?.live() ?? null;
  live?.adopt();
  return live;
};
const WAKE = '_$veraCodeWake$';
const PROBLEMS = '_$veraCodeProblems$';
export interface CodeHost extends HTMLElement {
  ready(): Promise<boolean>;
  plugins?: CodePlugin[];
  [CONTROLS]?: { ready: () => Promise<boolean>; live: () => Live | null; replug: () => void; receive: (text: string, options?: ReceiveOptions) => Promise<Received> };
  /** Wires it now, where it waits for the first paint to pass. */
  [WAKE]?: () => void;
  [PROBLEMS]?: readonly CodeProblem[];
}

/** The tag and the methods, handed to core's `define` by `register.ts`. No declared attribute: the setup watches its own. */
export const options = {
  tag: 'vera-code-editor',
  ownsChildren: true,
  methods: {
    /** Loads the live editor. True once it is in the textarea's place, false where the textarea stays. */
    ready(this: CodeHost): Promise<boolean> {
      if (this[CONTROLS] === undefined) this[WAKE]?.();
      return this[CONTROLS]?.ready() ?? Promise.resolve(false);
    },
    /** Marks problems in the text, in place of those before. Kept until the live editor is there. */
    setProblems(this: CodeHost, list: readonly CodeProblem[]): void {
      this[PROBLEMS] = list;
      this[CONTROLS]?.live()?.problems(list);
    },
    /** Selects from one place to another, or puts the cursor at one, and scrolls there. Focus stays where it is. False before the live editor is there. */
    select(this: CodeHost, from: number, to = from): boolean {
      const live = current(this);
      live?.select(from, to);
      return live !== null;
    },
    /** Scrolls a place to the middle. The selection and the focus stay. False before the live editor is there. */
    reveal(this: CodeHost, at: number): boolean {
      const live = current(this);
      live?.reveal(at);
      return live !== null;
    },
    /** Puts in a whole text from outside, beside what was typed since the one it was made from. Where both changed one line it writes nothing, and says where. */
    async receive(this: CodeHost, text: string, options?: ReceiveOptions): Promise<Received> {
      await this.ready();
      return this[CONTROLS]?.receive(text, options) ?? { taken: false, now: '', clashes: [] };
    },
    /** Puts these plugins in place of those before, in the open editor too: a language picked on the page needs no new element. */
    setPlugins(this: CodeHost, list: CodePlugin[]): void {
      this.plugins = list;
      this[CONTROLS]?.replug();
    },
  },
} as const;

const WATCHED = ['no-line-numbers', 'folding', 'wrap'];
const shownOf = (host: Element): Shown => ({ numbers: !host.hasAttribute('no-line-numbers'), folding: host.hasAttribute('folding'), wrap: host.hasAttribute('wrap') });

/** The first textarea in the host that is not a nested editor's. */
const fieldOf = (host: Element): HTMLTextAreaElement | null => {
  for (const found of host.querySelectorAll('textarea')) if (found.closest(host.localName) === host) return found;
  return null;
};

const serve = (host: CodeHost, field: HTMLTextAreaElement): (() => void) => {
  const win = field.ownerDocument.defaultView as Window & typeof globalThis;
  /** The next Tab is the page's: Escape said so. */
  let leaving = false;

  /** True where the key was taken: the editor then leaves it. */
  const onKeyDown = (event: KeyboardEvent): boolean => {
    if (event.defaultPrevented) return true;
    if (composing(event)) return false;
    const released = leaving;
    /** Shift comes before the Tab it changes. */
    if (event.key !== 'Shift') leaving = event.key === 'Escape';
    if (event.key !== 'Tab' || released || !host.hasAttribute('tab-indents') || event.ctrlKey || event.altKey || event.metaKey) return false;
    /** Where nothing may be written the key moves on, as it does with no attribute. */
    if (swap.live?.indent(event.shiftKey) !== true) return false;
    event.preventDefault();
    return true;
  };
  const no = (): boolean => false;
  /** The list last asked, and the asking that is the latest: an answer that comes after a later one is dropped. */
  let asked: CodePlugin[] | undefined;
  let asking = 0;
  const ask = (): Promise<Extension[]> => {
    asked = host.plugins;
    return Promise.all((asked ?? []).map((plugin) => plugin.extensions?.() ?? []));
  };
  /** Before the editor is there the load asks; a list that fails leaves the one before, and warns. */
  const replug = (): void => {
    if (swap.live === null) return;
    const turn = ++asking;
    ask().then(
      (extensions) => {
        if (turn === asking) swap.live?.plug(extensions);
      },
      (error: unknown) => {
        if (__DEV__) console.warn(diagnostic('code-editor', `<${host.localName}>`, 'code-editor-no-plugin', __DEV__ && PROSE['code-editor-no-plugin'](String(error))));
      },
    );
  };
  const swap = swapField<Live>(host, field, {
    create: async () => {
      const { createLive } = await import('@vera-components/code-editor/live');
      const extensions = await ask();
      return (label) => createLive({ field, label, shown: shownOf(host), extensions, onKeyDown, onPaste: no, onDrop: no, onMove: () => {} });
    },
    made: (live) => {
      /** Plugins set while it loaded. */
      if (host.plugins !== asked) replug();
      if (host[PROBLEMS] !== undefined) live.problems(host[PROBLEMS]);
      const watched = new win.MutationObserver(() => live.show(shownOf(host)));
      watched.observe(host, { attributeFilter: WATCHED });
      return () => watched.disconnect();
    },
    failed: (error) => {
      if (__DEV__) console.warn(diagnostic('code-editor', `<${host.localName}>`, 'code-editor-no-live', __DEV__ && PROSE['code-editor-no-live'](String(error))));
    },
  });
  host[CONTROLS] = { ready: swap.load, live: () => swap.live, replug, receive: async (text, options) => swap.live?.receive(text, options) ?? receiveInField(field, text, options) };
  return () => {
    host[CONTROLS] = undefined;
    swap.release();
  };
};

/** The setup: no render (the children are the author's). The look comes with the live editor. */
export const setup = (host: CodeHost) => {
  if (isServer()) return undefined;
  /** Not in `methods`: those are copied, and a getter's value with them. */
  if (!Object.hasOwn(host, 'selection'))
    Object.defineProperty(host, 'selection', {
      get: () => {
        const main = current(host)?.view.state.selection.main;
        return main === undefined ? null : { from: main.from, to: main.to };
      },
      configurable: true,
    });
  /** Until it loads it is the page's textarea, so the wiring waits for the first paint to pass (`afterPaint`); `ready()` wires it sooner. */
  effect(() => {
    const later = /*@__NOINLINE__*/ afterPaint(host, host.getAttribute('load') === 'eager', () =>
      serveFound(
        host,
        () => ({ field: fieldOf(host) }),
        ({ field }) => (field === null ? null : serve(host, field)),
        ({ field }) => {
          if (__DEV__ && field === null) console.warn(diagnostic('code-editor', `<${host.localName}>`, 'code-editor-no-textarea', __DEV__ && PROSE['code-editor-no-textarea']()));
        },
      ),
    );
    host[WAKE] = later.wake;
    return () => {
      host[WAKE] = undefined;
      later.release();
    };
  });
  return undefined;
};
