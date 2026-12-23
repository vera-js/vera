/**
 * **<vera-markdown-editor>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's `<textarea>` stays the form's. The live editor (`./live`, loaded when it is near) takes its place to the eye; until then, and where
 * it cannot load, it is a plain textarea. In the editor the element adds what a press on a `data-format` button, a key, Enter in a list and an
 * address pasted over words do to the text, each taken back by one undo.
 */
import type { Extension } from '@codemirror/state';
import { effect, isServer } from '@verajs/core';
import { afterPaint, borrow, composing, letterOf, platformOf, receiveInField, serveFound } from '@verajs/components-utils';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
/** Read in development alone: the commands come with the live editor, without which none runs. */
import { NAMES } from './markdown-editor/names.js';
import type { MarkdownChange, MarkdownState } from './markdown-editor/commands.js';
import type { Live } from './live/live.js';
import { swapping } from './markdown-editor/swap.js';

export type { MarkdownChange, MarkdownCommand, MarkdownState } from './markdown-editor/commands.js';

/** What a plugin is: an object with any of these. `commands` and `paste` are pure, and answer null to leave it to the next one or the browser. */
export type MarkdownPlugin = {
  name: string;
  /** By the name a button's `data-format` has. */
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

/** The element as a page has it. */
export type MarkdownEditor = HTMLElement & MarkdownMethods & {
  plugins?: MarkdownPlugin[];
  readonly selection: { from: number; to: number } | null;
  /** Type-only, for a TSX handler. On the element and not global: both editors send `beforeformat`, each with its own detail, and an app may use `beforefiles` itself. */
  readonly '~events'?: { beforeformat: CustomEvent<MarkdownFormatDetail>; beforefiles: CustomEvent<MarkdownFilesDetail> };
};

/** Not mangled: the methods are built in one place and the setup in another. */
const CONTROLS = '_$veraMarkdown$';
/** The live editor with what the page wrote on the textarea taken in, since places are counted in its value; null where there is none. */
const current = (host: MarkdownHost): Live | null => {
  const live = host[CONTROLS]?.live() ?? null;
  live?.adopt();
  return live;
};
/** For an entry of this package that finds it on the element and must not import it. */
export type ControlsKey = typeof CONTROLS;
const WAKE = '_$veraMarkdownWake$';
type Controls = Pick<MarkdownMethods, 'format' | 'insert' | 'receive' | 'ready' | 'commands'> & { live: () => Live | null };
export type MarkdownMethods = {
  format: (name: string, value?: string) => boolean;
  insert: (text: string, at?: number) => boolean;
  select: (from: number, to?: number) => boolean;
  reveal: (at: number) => boolean;
  commands: () => MarkdownCommandState[];
  receive: (text: string, options?: ReceiveOptions) => Promise<Received>;
  ready: () => Promise<boolean>;
};
export interface MarkdownHost extends HTMLElement {
  ready(): Promise<boolean>;
  plugins?: MarkdownPlugin[];
  [CONTROLS]?: Controls;
  /** Wires it now, where it waits for the first paint to pass. */
  [WAKE]?: () => void;
}

/** The tag and the methods, handed to core's `define` by `register.ts`. No declared attribute: each is read when it is used. */
export const options = {
  tag: 'vera-markdown-editor',
  ownsChildren: true,
  methods: {
    /** Loads the live editor. True once it is in the textarea's place, false where the textarea stays. */
    ready(this: MarkdownHost): Promise<boolean> {
      if (this[CONTROLS] === undefined) this[WAKE]?.();
      return this[CONTROLS]?.ready() ?? Promise.resolve(false);
    },
    /** Runs a command as a press on its button does. False where it has nothing to do, the page refused it, or the live editor is not there yet. */
    format(this: MarkdownHost, name: string, value?: string): boolean {
      return this[CONTROLS]?.format(name, value) ?? false;
    },
    /** Puts `text` in at `at`, or over the selection. False where the editor takes none, or is not there yet. */
    insert(this: MarkdownHost, text: string, at?: number): boolean {
      return this[CONTROLS]?.insert(text, at) ?? false;
    },
    /** Selects from one place to another, or puts the cursor at one, and scrolls there. Focus stays where it is. False before the live editor is there. */
    select(this: MarkdownHost, from: number, to = from): boolean {
      const live = current(this);
      live?.select(from, to);
      return live !== null;
    },
    /** Scrolls a place to the middle. The selection and the focus stay. False before the live editor is there. */
    reveal(this: MarkdownHost, at: number): boolean {
      const live = current(this);
      live?.reveal(at);
      return live !== null;
    },
    /** Every command there is, a plugin's too, with its keys and whether it is on at the caret, for a menu of the page's own. Empty before the live editor is there. */
    commands(this: MarkdownHost): MarkdownCommandState[] {
      return this[CONTROLS]?.commands() ?? [];
    },
    /** Puts in a whole text from outside, beside what was typed since the one it was made from. Where both changed one line it writes nothing, and says where. */
    async receive(this: MarkdownHost, text: string, options?: ReceiveOptions): Promise<Received> {
      await this.ready();
      return this[CONTROLS]?.receive(text, options) ?? { taken: false, now: '', clashes: [] };
    },
  },
} as const;

/** A command by its keys, and after a space its value. */
const KEYS: Record<string, string> = { 'Mod-b': 'bold', 'Mod-i': 'italic', 'Mod-k': 'link', 'Mod-Shift-x': 'strike' };
for (let level = 0; level <= 6; level++) KEYS[`Mod-Alt-${level}`] = `heading ${level}`;

/** The first textarea in the host that is not a nested editor's. */
const fieldOf = (host: Element): HTMLTextAreaElement | null => {
  for (const found of host.querySelectorAll('textarea')) if (found.closest(host.localName) === host) return found;
  return null;
};

/** The command button a press landed in, along its path: it may begin in an icon's shadow root. */
const buttonOf = (host: Element, event: Event): HTMLElement | null => {
  for (const node of event.composedPath()) {
    if (node === host) return null;
    if ((node as Element).hasAttribute?.('data-format')) return (node as Element).closest(host.localName) === host ? (node as HTMLElement) : null;
  }
  return null;
};

/**
 * `Mod-Shift-x` or `Mod-Alt-2` as the event has it, or '' with no Mod. AltGr is Control and Alt on Windows: where the two type a sign of the layout's
 * (`²`, `{`), it is typed. On Apple platforms Option turns every key into a sign, so there the key's place says which it is.
 */
const keysOf = (event: KeyboardEvent, apple: boolean): string => {
  if (apple ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return '';
  const shift = event.shiftKey ? 'Shift-' : '';
  if (!event.altKey) return `Mod-${shift}${letterOf(event)}`;
  const key = apple ? /^(?:Key|Digit)(.)$/.exec(event.code)?.[1] : event.getModifierState('AltGraph') ? undefined : /^[a-z\d]$/i.exec(event.key)?.[0];
  return key === undefined ? '' : `Mod-Alt-${shift}${key.toLowerCase()}`;
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const check = (host: MarkdownHost, field: HTMLTextAreaElement | null): void => {
  const subject = `<${host.localName}>`;
  if (field === null) console.warn(diagnostic('markdown-editor', subject, 'markdown-editor-no-textarea', __DEV__ && PROSE['markdown-editor-no-textarea']()));
  if (__DEV__)
    for (const button of host.querySelectorAll('[data-format]')) {
      const name = button.getAttribute('data-format') ?? '';
      if (NAMES.includes(name) || host.plugins?.some((plugin) => plugin.commands?.[name] !== undefined) === true) continue;
      console.warn(diagnostic('markdown-editor', subject, 'markdown-editor-unknown-command', __DEV__ && PROSE['markdown-editor-unknown-command'](name)));
      break;
    }
};

const serve = (host: MarkdownHost, field: HTMLTextAreaElement): (() => void) => {
  const doc = field.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const apple = platformOf(win.navigator) === 'apple';
  const plugins = (): MarkdownPlugin[] => host.plugins ?? [];
  const pressed = borrow();
  const hidden = borrow();
  /** The next Tab is the page's: Escape said so. */
  let leaving = false;
  /** The browser's plain paste was asked for. */
  let plain = false;
  let frame = 0;
  /** The buttons whose press waits for the editor. */
  const waiting = new Set<HTMLElement>();

  const isOff = (): boolean => field.readOnly || field.matches(':disabled');

  const changeOf = (live: Live, name: string, value?: string): MarkdownChange | null => {
    /** The page may have written its textarea since. */
    live.adopt();
    const { state } = live;
    for (const { commands } of plugins()) if (commands !== undefined && Object.hasOwn(commands, name)) return commands[name](state, value);
    return live.format(name, value);
  };
  const format = (name: string, value?: string): boolean => {
    const { live } = swap;
    if (live === null) void swap.load();
    if (live === null || isOff()) return false;
    const change = changeOf(live, name, value);
    if (change === null) return false;
    const detail: MarkdownFormatDetail = { name, value, change };
    return host.dispatchEvent(new win.CustomEvent('beforeformat', { detail, bubbles: true, cancelable: true })) && live.apply(change);
  };

  const commands = (): MarkdownCommandState[] => {
    const live = current(host);
    if (live === null) return [];
    const marks = live.marks();
    const own = plugins().flatMap((plugin) => Object.keys(plugin.commands ?? {}));
    /** The first plugin with a key has it, and any plugin before ours, as at a press. */
    const keys: Record<string, string> = Object.assign({}, KEYS, ...plugins().map((plugin) => plugin.keys ?? {}).reverse());
    return [...new Set([...live.names, ...own])].map((name) => {
      const on = !own.includes(name) && marks.on.has(name);
      return { name, keys: Object.keys(keys).find((key) => keys[key] === name) ?? null, on, ...(name === 'heading' && on ? { value: String(marks.heading) } : {}) };
    });
  };
  /** Whether each button's command is on at the caret, for those with `aria-pressed`. */
  const mark = (): void => {
    frame = 0;
    const buttons = host.querySelectorAll<HTMLElement>('[data-format][aria-pressed]');
    if (swap.live === null || buttons.length === 0) return;
    const { names } = swap.live;
    const { heading, on } = swap.live.marks();
    for (const button of buttons) {
      const name = button.getAttribute('data-format') ?? '';
      if (button.closest(host.localName) !== host || !names.includes(name) || name.startsWith('move-')) continue;
      pressed.write(button, 'aria-pressed', String(name === 'heading' ? heading === Number(button.getAttribute('value') || 2) : on.has(name)));
    }
  };
  const later = (): void => {
    if (frame === 0 && swap.live?.view.hasFocus === true) frame = win.requestAnimationFrame(mark);
  };

  const files = (data: DataTransfer | null, at: number, text = ''): boolean => {
    if (data === null || data.files.length === 0) return false;
    const detail: MarkdownFilesDetail = { files: [...data.files], at, text };
    return !host.dispatchEvent(new win.CustomEvent('beforefiles', { detail, bubbles: true, cancelable: true }));
  };
  const onPaste = (event: ClipboardEvent): void => {
    const data = event.clipboardData;
    const asked = plain;
    plain = false;
    const { live } = swap;
    if (event.defaultPrevented || live === null || data === null || isOff()) return;
    if (files(data, live.state.from, data.getData('text/plain'))) return event.preventDefault();
    if (asked) return;
    const { state } = live;
    let change: MarkdownChange | null = null;
    for (const { paste } of plugins()) change ??= paste?.(data, state) ?? null;
    change ??= live.linked(data.getData('text/plain'));
    if (change !== null && live.apply(change)) event.preventDefault();
  };
  /** With `accepts-files` a file never opens in place of the page, whoever takes it: at the `dragover` nobody can be asked yet. */
  const onDrag = (event: DragEvent): void => {
    if (!host.hasAttribute('accepts-files') || event.dataTransfer?.types.includes('Files') !== true) return;
    event.preventDefault();
    if (event.type !== 'drop' || isOff()) return;
    /** Where it was let go. */
    const { live } = swap;
    files(event.dataTransfer, live?.view.posAtCoords({ x: event.clientX, y: event.clientY }) ?? live?.state.from ?? field.selectionStart);
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    const { live } = swap;
    if (live === null || event.defaultPrevented || composing(event)) return;
    const released = leaving;
    /** Shift comes before the Tab it changes. */
    if (event.key !== 'Shift') leaving = event.key === 'Escape';
    /** Paste as text: with Option too on Apple platforms. */
    plain = event.shiftKey && (event.ctrlKey || event.metaKey) && (letterOf(event) === 'v' || event.code === 'KeyV');
    const keys = keysOf(event, apple);
    if (keys !== '') {
      const name = plugins().find((plugin) => plugin.keys !== undefined && Object.hasOwn(plugin.keys, keys))?.keys?.[keys] ?? (Object.hasOwn(KEYS, keys) ? KEYS[keys] : undefined);
      if (name === undefined) return;
      /** Taken even where there is nothing to do: Mod-B is a panel of some browsers. */
      event.preventDefault();
      const [command, value] = name.split(' ');
      format(command!, value);
    } else if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const change = live.entered();
      if (change !== null && live.apply(change)) event.preventDefault();
    } else if (event.key === 'Tab' && !released && host.hasAttribute('tab-indents') && !event.ctrlKey && !event.altKey && !event.metaKey) {
      /** Where there is nothing to indent the key moves on, as it does with no attribute. */
      if (!isOff() && (live.stepCell(event.shiftKey) || format(event.shiftKey ? 'outdent' : 'indent'))) event.preventDefault();
    }
  };

  /** A press leaves focus, and the selection the command is for, in the editor. */
  const onMouseDown = (event: MouseEvent): void => {
    if (buttonOf(host, event) !== null && (swap.live?.view.hasFocus ?? (field.getRootNode() as Document | ShadowRoot).activeElement === field)) event.preventDefault();
  };
  const onClick = (event: MouseEvent): void => {
    const button = event.defaultPrevented ? null : buttonOf(host, event);
    if (button === null) return;
    /** In a form a button with no type submits. */
    event.preventDefault();
    if (button.getAttribute('aria-disabled') === 'true' || waiting.has(button)) return;
    /** A press before the editor is there waits for it, in its order, and one on the same button meanwhile is the same press. */
    waiting.add(button);
    void swap.load().then(() => {
      waiting.delete(button);
      if (host[CONTROLS] === controls) format(button.getAttribute('data-format') ?? '', button.getAttribute('value') ?? undefined);
    });
  };

  /** True where the key was taken: the editor then leaves it. */
  const taken = (event: KeyboardEvent): boolean => {
    onKeyDown(event);
    return event.defaultPrevented;
  };
  const swap = swapping(host, field, {
    onKeyDown: taken,
    onPaste: (event) => {
      onPaste(event);
      return event.defaultPrevented;
    },
    onDrop: (event) => {
      onDrag(event);
      return event.defaultPrevented;
    },
    onMove: later,
    extensions: () => Promise.all(plugins().map((plugin) => plugin.extensions?.() ?? [])),
    failed: (error) => {
      /** They would do nothing from now on. */
      for (const button of host.querySelectorAll('[data-format]')) if (button.closest(host.localName) === host) hidden.write(button, 'hidden', '');
      if (__DEV__) console.warn(diagnostic('markdown-editor', `<${host.localName}>`, 'markdown-editor-no-live', __DEV__ && PROSE['markdown-editor-no-live'](String(error))));
    },
  });
  const controls: Controls = (host[CONTROLS] = {
    format,
    commands,
    live: () => swap.live,
    ready: swap.load,
    insert: (given, at) => {
      /** As the textarea holds it: a line break is one character. */
      const text = given.replace(/\r\n?/g, '\n');
      const { live } = swap;
      if (live === null || isOff()) return false;
      live.adopt();
      const { state } = live;
      const [from, to] = at === undefined ? [state.from, state.to] : [Math.min(at, state.text.length), Math.min(at, state.text.length)];
      return text !== '' && live.apply({ from, to, insert: text, select: [from + text.length, from + text.length] });
    },
    receive: async (text, options) => swap.live?.receive(text, options) ?? receiveInField(field, text, options),
  });
  host.addEventListener('mousedown', onMouseDown);
  host.addEventListener('click', onClick);
  /** The editor's own `drop` is told by `onDrop`: it would put a file's text in. */
  host.addEventListener('dragover', onDrag);
  field.addEventListener('drop', onDrag);
  return () => {
    host[CONTROLS] = undefined;
    swap.release();
    win.cancelAnimationFrame(frame);
    host.removeEventListener('mousedown', onMouseDown);
    host.removeEventListener('click', onClick);
    host.removeEventListener('dragover', onDrag);
    field.removeEventListener('drop', onDrag);
    hidden.giveBack();
    pressed.giveBack();
  };
};

/** The setup: no render (the children are the author's), and no look. */
export const setup = (host: MarkdownHost) => {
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
          if (__DEV__) check(host, field);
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
