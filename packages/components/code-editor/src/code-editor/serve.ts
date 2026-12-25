/** **One textarea served**, the tag's or in the page's own box (`./plain`): when the live editor comes, what it is given, and what a page asks of it. */
import type { Extension } from '@codemirror/state';
import { afterPaint, composing, receiveInField, serveFound, swapField } from '@verajs/components-utils';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { Live, Shown } from '../live/live.js';
import type { CodePlugin, CodeProblem } from '../types.js';

/** Not mangled: what the box has is found by its functions, in whichever entry they are. */
const CONTROLS = '_$veraCode$';
const WAKE = '_$veraCodeWake$';
const PROBLEMS = '_$veraCodeProblems$';
const PLUGINS = '_$veraCodePlugins$';
type Controls = { ready: () => Promise<boolean>; live: () => Live | null; replug: () => void; receive: (text: string, options?: ReceiveOptions) => Promise<Received> };
/** What is served: the element, or the page's own textarea. */
export interface CodeHost extends HTMLElement {
  /** The tag's own property. */
  plugins?: CodePlugin[];
  [CONTROLS]?: Controls | undefined;
  /** Wires it now, where it waits for the first paint to pass. */
  [WAKE]?: (() => void) | undefined;
  [PROBLEMS]?: readonly CodeProblem[];
  [PLUGINS]?: CodePlugin[];
}

/** The live editor with what the page wrote on the textarea taken in, since places are counted in its value; null where there is none. */
const current = (host: CodeHost): Live | null => {
  const live = host[CONTROLS]?.live() ?? null;
  live?.adopt();
  return live;
};
/** Loads the live editor. True once it is in the textarea's place, false where the textarea stays. */
export const ready = (host: CodeHost): Promise<boolean> => {
  if (host[CONTROLS] === undefined) host[WAKE]?.();
  return host[CONTROLS]?.ready() ?? Promise.resolve(false);
};
/** Marks problems in the text, in place of those before. Kept until the live editor is there. */
export const setProblems = (host: CodeHost, list: readonly CodeProblem[]): void => {
  host[PROBLEMS] = list;
  host[CONTROLS]?.live()?.problems(list);
};
/** Selects from one place to another, or puts the cursor at one, and scrolls there. Focus stays where it is. False before the live editor is there. */
export const select = (host: CodeHost, from: number, to = from): boolean => {
  const live = current(host);
  live?.select(from, to);
  return live !== null;
};
/** Scrolls a place to the middle. The selection and the focus stay. False before the live editor is there. */
export const reveal = (host: CodeHost, at: number): boolean => {
  const live = current(host);
  live?.reveal(at);
  return live !== null;
};
/** Puts in a whole text from outside, beside what was typed since the one it was made from. Where both changed one line it writes nothing, and says where. */
export const receive = async (host: CodeHost, text: string, options?: ReceiveOptions): Promise<Received> => {
  await ready(host);
  return host[CONTROLS]?.receive(text, options) ?? { taken: false, now: '', clashes: [] };
};
/** Puts these plugins in place of those before, in the open editor too: a language picked on the page needs no new editor. */
export const setPlugins = (host: CodeHost, list: CodePlugin[]): void => {
  host[PLUGINS] = list;
  host[CONTROLS]?.replug();
};
/** What is selected, or null before the live editor is there. */
export const selectionOf = (host: CodeHost): { from: number; to: number } | null => {
  const main = current(host)?.view.state.selection.main;
  return main === undefined ? null : { from: main.from, to: main.to };
};

type Read = {
  subject: string;
  /** Whether an option is on. */
  has: (name: string) => boolean;
  /** An option's own attribute. */
  named: (name: string) => string;
  plugins: () => CodePlugin[] | undefined;
  eager: boolean;
  left?: () => void;
};
const WATCHED = ['no-line-numbers', 'folding', 'wrap'];
const shownOf = (has: Read['has']): Shown => ({ numbers: !has('no-line-numbers'), folding: has('folding'), wrap: has('wrap') });

const serveField = (host: CodeHost, field: HTMLTextAreaElement, { subject, has, named, plugins, eager, left }: Read): (() => void) => {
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
    if (event.key !== 'Tab' || released || !has('tab-indents') || event.ctrlKey || event.altKey || event.metaKey) return false;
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
    asked = plugins();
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
        if (__DEV__) console.warn(diagnostic('code-editor', subject, 'code-editor-no-plugin', __DEV__ && PROSE['code-editor-no-plugin'](String(error))));
      },
    );
  };
  const swap = swapField<Live>(host, field, {
    eager,
    ...(left && { left }),
    create: async () => {
      const { createLive } = await import('@vera-components/code-editor/live');
      const extensions = await ask();
      return (label) => createLive({ field, label, shown: shownOf(has), extensions, onKeyDown, onPaste: no, onDrop: no, onMove: () => {} });
    },
    made: (live) => {
      /** Plugins set while it loaded. */
      if (plugins() !== asked) replug();
      if (host[PROBLEMS] !== undefined) live.problems(host[PROBLEMS]);
      const watched = new win.MutationObserver(() => live.show(shownOf(has)));
      watched.observe(host, { attributeFilter: WATCHED.map(named) });
      return () => watched.disconnect();
    },
    failed: (error) => {
      if (__DEV__) console.warn(diagnostic('code-editor', subject, 'code-editor-no-live', __DEV__ && PROSE['code-editor-no-live'](String(error))));
    },
  });
  host[CONTROLS] = { ready: swap.load, live: () => swap.live, replug, receive: async (text, options) => swap.live?.receive(text, options) ?? receiveInField(field, text, options) };
  return () => {
    host[CONTROLS] = undefined;
    swap.release();
  };
};


/** On the page's own box. */
const MARK = '[data-vera-code-editor]';

/**
 * Serves `host`: until the live editor loads it is the page's textarea, so the wiring waits for the first paint to pass (`afterPaint`); `ready` wires it sooner. `subject` is how development
 * names it, and `prefix` what the names of its options start with. `gone` is called once it has left the page: nothing tells the page's own box.
 */
export const serve = (host: CodeHost, subject: string, prefix: '' | 'data-vera-', gone?: () => void): (() => void) => {
  const named = (name: string): string => prefix + name;
  const read: Read = {
    subject,
    named,
    /** `"false"` on the page's own box is off, as a framework writes it. */
    has: (name) => host.hasAttribute(named(name)) && (prefix === '' || host.getAttribute(named(name)) !== 'false'),
    plugins: () => (prefix === '' ? host.plugins : host[PLUGINS]),
    eager: host.getAttribute(named('load')) === 'eager',
    ...(gone && { left: gone }),
  };
  /** The first textarea in it that is not a nested editor's. */
  const around = prefix === '' ? host.localName : `${MARK},vera-code-editor`;
  const later = /*@__NOINLINE__*/ afterPaint(host, read.eager, () =>
    serveFound(
      host,
      () => ({ field: [...host.querySelectorAll('textarea')].find((each) => each.closest(around) === host) ?? null }),
      ({ field }) => (field === null ? null : serveField(host, field, read)),
      ({ field }) => {
        if (!__DEV__) return;
        if (host.localName.includes('-')) warnOnce('code-editor', subject, 'code-editor-tag-goes', __DEV__ && PROSE['code-editor-tag-goes']());
        if (field === null) console.warn(diagnostic('code-editor', subject, 'code-editor-no-textarea', __DEV__ && PROSE['code-editor-no-textarea']()));
      },
    ),
  );
  host[WAKE] = later.wake;
  return () => {
    host[WAKE] = undefined;
    later.release();
  };
};
