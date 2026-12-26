/** **One textarea served**, the tag's or in the page's own box (`./plain`): when the live editor comes, what a button, a key, a paste and a file do, and what a page asks of it. */
import { afterPaint, borrow, composing, letterOf, platformOf, receiveInField, serveFound } from '@verajs/components-utils';
import type { Received, ReceiveOptions } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { Live } from '../live/live.js';
import type { MarkdownChange, MarkdownCommandState, MarkdownFilesDetail, MarkdownFormatDetail, MarkdownMethods, MarkdownPlugin } from '../types.js';
/** Read in development alone: the commands come with the live editor, without which none runs. */
import { NAMES } from './names.js';
import { swapping } from './swap.js';

/** Not mangled: what the box has is found by its functions and by the other entries of this package. */
const CONTROLS = '_$veraMarkdown$';
/** For an entry of this package that finds it on the element and must not import it. */
export type ControlsKey = typeof CONTROLS;
const WAKE = '_$veraMarkdownWake$';
const PLUGINS = '_$veraMarkdownPlugins$';
/** How a host is served: by the tag, or by a mark on the page's own box. */
type Way = {
  /** How development names the host. */
  subject: string;
  /** What the names of its options and words start with. */
  prefix: '' | 'data-vera-';
  /** The attribute of a button that says its command. */
  command: 'data-format' | 'data-vera-command';
  /** What finds it, and one in it. */
  around: string;
  plugins: () => MarkdownPlugin[];
};
type Controls = Way & Pick<MarkdownMethods, 'format' | 'insert' | 'receive' | 'ready' | 'commands'> & { live: () => Live | null };
/** What is served: the element, or the page's own textarea. */
export interface MarkdownHost extends HTMLElement {
  /** The tag's own property. */
  plugins?: MarkdownPlugin[];
  [CONTROLS]?: Controls | undefined;
  /** Wires it now, where it waits for the first paint to pass. */
  [WAKE]?: (() => void) | undefined;
  [PLUGINS]?: MarkdownPlugin[];
}

/** The live editor with what the page wrote on the textarea taken in, since places are counted in its value; null where there is none. */
const current = (host: MarkdownHost): Live | null => {
  const live = host[CONTROLS]?.live() ?? null;
  live?.adopt();
  return live;
};

/** Loads the live editor. True once it is in the textarea's place, false where the textarea stays. */
export const ready = (host: MarkdownHost): Promise<boolean> => {
  if (host[CONTROLS] === undefined) host[WAKE]?.();
  return host[CONTROLS]?.ready() ?? Promise.resolve(false);
};
/** Runs a command as a press on its button does. False where it has nothing to do, the page refused it, or the live editor is not there yet. */
export const format = (host: MarkdownHost, name: string, value?: string): boolean => host[CONTROLS]?.format(name, value) ?? false;
/** Puts `text` in at `at`, or over the selection. False where the editor takes none, or is not there yet. */
export const insert = (host: MarkdownHost, text: string, at?: number): boolean => host[CONTROLS]?.insert(text, at) ?? false;
/** Selects from one place to another, or puts the cursor at one, and scrolls there. Focus stays where it is. False before the live editor is there. */
export const select = (host: MarkdownHost, from: number, to = from): boolean => {
  const live = current(host);
  live?.select(from, to);
  return live !== null;
};
/** Scrolls a place to the middle. The selection and the focus stay. False before the live editor is there. */
export const reveal = (host: MarkdownHost, at: number): boolean => {
  const live = current(host);
  live?.reveal(at);
  return live !== null;
};
/** Every command there is, a plugin's too, with its keys and whether it is on at the caret, for a menu of the page's own. Empty before the live editor is there. */
export const commands = (host: MarkdownHost): MarkdownCommandState[] => host[CONTROLS]?.commands() ?? [];
/** Puts in a whole text from outside, beside what was typed since the one it was made from. Where both changed one line it writes nothing, and says where. */
export const receive = async (host: MarkdownHost, text: string, options?: ReceiveOptions): Promise<Received> => {
  await ready(host);
  return host[CONTROLS]?.receive(text, options) ?? { taken: false, now: '', clashes: [] };
};
/** Its plugins: commands, keys and pastes are read as they are used, and extensions once, as the live editor loads. */
export const setPlugins = (host: MarkdownHost, list: MarkdownPlugin[]): void => {
  host[PLUGINS] = list;
};
/** What is selected, or null before the live editor is there. */
export const selectionOf = (host: MarkdownHost): { from: number; to: number } | null => {
  const main = current(host)?.view.state.selection.main;
  return main === undefined ? null : { from: main.from, to: main.to };
};

/** A command by its keys, and after a space its value. */
const KEYS: Record<string, string> = { 'Mod-b': 'bold', 'Mod-i': 'italic', 'Mod-k': 'link', 'Mod-Shift-x': 'strike' };
for (let level = 0; level <= 6; level++) KEYS[`Mod-Alt-${level}`] = `heading ${level}`;

/** The first textarea in the host that is not a nested editor's. */
const fieldOf = (host: Element, around: string): HTMLTextAreaElement | null => {
  for (const found of host.querySelectorAll('textarea')) if (found.closest(around) === host) return found;
  return null;
};

/** The command button a press landed in, along its path: it may begin in an icon's shadow root. */
const buttonOf = (host: Element, { command, around }: Way, event: Event): HTMLElement | null => {
  for (const node of event.composedPath()) {
    if (node === host) return null;
    if ((node as Element).hasAttribute?.(command)) return (node as Element).closest(around) === host ? (node as HTMLElement) : null;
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
  /** A named key has its name as it is, `Enter`; a letter is a small one. */
  if (!event.altKey) return `Mod-${shift}${event.key.length > 1 ? event.key : letterOf(event)}`;
  const key = apple ? /^(?:Key|Digit)(.)$/.exec(event.code)?.[1] : event.getModifierState('AltGraph') ? undefined : /^[a-z\d]$/i.exec(event.key)?.[0];
  return key === undefined ? '' : `Mod-Alt-${shift}${key.toLowerCase()}`;
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const check = (host: MarkdownHost, field: HTMLTextAreaElement | null, { subject, command, plugins }: Way): void => {
  if (host.localName.includes('-')) warnOnce('markdown-editor', subject, 'markdown-editor-tag-goes', __DEV__ && PROSE['markdown-editor-tag-goes']());
  if (field === null) console.warn(diagnostic('markdown-editor', subject, 'markdown-editor-no-textarea', __DEV__ && PROSE['markdown-editor-no-textarea']()));
  if (__DEV__)
    for (const button of host.querySelectorAll(`[${command}]`)) {
      const name = button.getAttribute(command) ?? '';
      if (NAMES.includes(name) || plugins().some((plugin) => plugin.commands?.[name] !== undefined)) continue;
      console.warn(diagnostic('markdown-editor', subject, 'markdown-editor-unknown-command', __DEV__ && PROSE['markdown-editor-unknown-command'](name, command)));
      break;
    }
};

const serveField = (host: MarkdownHost, field: HTMLTextAreaElement, way: Way, eager: boolean, gone: (() => void) | undefined): (() => void) => {
  const { subject, prefix, command, around, plugins } = way;
  /** `"false"` on the page's own box is off, as a framework writes it. */
  const has = (name: string): boolean => host.hasAttribute(prefix + name) && (prefix === '' || host.getAttribute(prefix + name) !== 'false');
  const doc = field.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const apple = platformOf(win.navigator) === 'apple';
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

  /** The first plugin with a command of that name has it, and ours is not asked. */
  const ownerOf = (name: string): MarkdownPlugin['commands'] => plugins().find(({ commands }) => commands !== undefined && Object.hasOwn(commands, name))?.commands;
  const changeOf = (live: Live, name: string, value?: string): MarkdownChange | null => {
    /** The page may have written its textarea since. */
    live.adopt();
    const { state } = live;
    const commands = ownerOf(name);
    return commands === undefined ? live.format(name, value) : commands[name](state, value);
  };
  const run = (name: string, value?: string): boolean => {
    const { live } = swap;
    if (live === null) void swap.load();
    if (live === null || isOff()) return false;
    const change = changeOf(live, name, value);
    const waits = change === null && ownerOf(name) === undefined ? live.waits(name) : null;
    if (change === null && waits === null) return false;
    const { from } = live.state;
    /** A look for what is typed next changes nothing yet, and can be refused all the same. */
    const detail: MarkdownFormatDetail = { name, value, change: change ?? { from, to: from, insert: '', select: [from, from] } };
    if (!host.dispatchEvent(new win.CustomEvent('beforeformat', { detail, bubbles: true, cancelable: true }))) return false;
    if (change !== null) return live.apply(change);
    waits?.();
    later();
    return true;
  };

  const list = (): MarkdownCommandState[] => {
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
    const buttons = host.querySelectorAll<HTMLElement>(`[${command}][aria-pressed]`);
    if (swap.live === null || buttons.length === 0) return;
    const { names } = swap.live;
    const { heading, on } = swap.live.marks();
    for (const button of buttons) {
      const name = button.getAttribute(command) ?? '';
      if (button.closest(around) !== host || !names.includes(name) || name.startsWith('move-')) continue;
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
    if (live.kept(data)) return event.preventDefault();
    let change: MarkdownChange | null = null;
    for (const { paste } of plugins()) change ??= paste?.(data, state) ?? null;
    change ??= live.linked(data.getData('text/plain'));
    if (change !== null && live.apply(change)) event.preventDefault();
  };
  /** With `accepts-files` a file never opens in place of the page, whoever takes it: at the `dragover` nobody can be asked yet. */
  const onDrag = (event: DragEvent): void => {
    if (!has('accepts-files') || event.dataTransfer?.types.includes('Files') !== true) return;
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
      const keyed = plugins().find((plugin) => plugin.keys !== undefined && Object.hasOwn(plugin.keys, keys))?.keys?.[keys] ?? (Object.hasOwn(KEYS, keys) ? KEYS[keys] : undefined);
      if (keyed === undefined) return;
      /** Taken even where there is nothing to do: Mod-B is a panel of some browsers. */
      event.preventDefault();
      const [name, value] = keyed.split(' ');
      run(name, value);
    } else if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const change = live.entered();
      if (change !== null && live.apply(change)) event.preventDefault();
    } else if (event.key === 'Tab' && !released && has('tab-indents') && !event.ctrlKey && !event.altKey && !event.metaKey) {
      /** Where there is nothing to indent the key moves on, as it does with no attribute. */
      if (!isOff() && (live.stepCell(event.shiftKey) || run(event.shiftKey ? 'outdent' : 'indent'))) event.preventDefault();
    }
  };

  /** A press leaves focus, and the selection the command is for, in the editor. */
  const onMouseDown = (event: MouseEvent): void => {
    if (buttonOf(host, way, event) !== null && (swap.live?.view.hasFocus ?? (field.getRootNode() as Document | ShadowRoot).activeElement === field)) event.preventDefault();
  };
  const onClick = (event: MouseEvent): void => {
    const button = event.defaultPrevented ? null : buttonOf(host, way, event);
    if (button === null) return;
    /** In a form a button with no type submits. */
    event.preventDefault();
    if (button.getAttribute('aria-disabled') === 'true' || waiting.has(button)) return;
    /** A press before the editor is there waits for it, in its order, and one on the same button meanwhile is the same press. */
    waiting.add(button);
    void swap.load().then(() => {
      waiting.delete(button);
      if (host[CONTROLS] === controls) run(button.getAttribute(command) ?? '', button.getAttribute('value') ?? undefined);
    });
  };

  /** True where the key was taken: the editor then leaves it. */
  const taken = (event: KeyboardEvent): boolean => {
    onKeyDown(event);
    return event.defaultPrevented;
  };
  const swap = swapping(host, field, prefix, {
    eager,
    ...(gone && { left: gone }),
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
    syntax: () => plugins().flatMap(({ syntax }) => (syntax === undefined ? [] : [syntax])),
    extensions: () => Promise.all(plugins().map((plugin) => plugin.extensions?.() ?? [])),
    failed: (error) => {
      /** They would do nothing from now on. */
      for (const button of host.querySelectorAll(`[${command}]`)) if (button.closest(around) === host) hidden.write(button, 'hidden', '');
      if (__DEV__) console.warn(diagnostic('markdown-editor', subject, 'markdown-editor-no-live', __DEV__ && PROSE['markdown-editor-no-live'](String(error))));
    },
  });
  const controls: Controls = (host[CONTROLS] = {
    ...way,
    format: run,
    commands: list,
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


/**
 * Serves `host`: until the live editor loads it is the page's textarea, so the wiring waits for the first paint to pass (`afterPaint`); `ready` wires it sooner. `gone` is called once it has
 * left the page: nothing tells the page's own box.
 */
export const serve = (host: MarkdownHost, subject: string, prefix: '' | 'data-vera-', gone?: () => void): (() => void) => {
  const way: Way =
    prefix === ''
      ? { subject, prefix, command: 'data-format', around: host.localName, plugins: () => host.plugins ?? [] }
      : { subject, prefix, command: 'data-vera-command', around: `${subject},vera-markdown-editor`, plugins: () => host[PLUGINS] ?? [] };
  const eager = host.getAttribute(`${prefix}load`) === 'eager';
  const later = /*@__NOINLINE__*/ afterPaint(host, eager, () =>
    serveFound(
      host,
      () => ({ field: fieldOf(host, way.around) }),
      ({ field }) => (field === null ? null : serveField(host, field, way, eager, gone)),
      ({ field }) => {
        if (__DEV__) check(host, field, way);
      },
    ),
  );
  host[WAKE] = later.wake;
  return () => {
    host[WAKE] = undefined;
    later.release();
  };
};
