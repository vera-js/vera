/**
 * **<vera-markdown-editor>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's `<textarea>` stays the form's. The live editor (`./live`, loaded when it is near) takes its place to the eye; until then, and where
 * it cannot load, the textarea is the editor. The element adds what a press on a `data-format` button, a key, Enter in a list and an address
 * pasted over words do to the text, each taken back by one undo.
 */
import { effect, isServer } from '@verajs/core';
import { borrow, composing, serveFound, tellField } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { COMMANDS, entered, formatted, marksAt, pastedLink } from './markdown-editor/commands.js';
import type { MarkdownChange, MarkdownCommand, MarkdownState } from './markdown-editor/commands.js';
import { fencesOf } from './markdown-editor/lines.js';
import { swapping } from './markdown-editor/swap.js';

export type { MarkdownChange, MarkdownCommand, MarkdownState } from './markdown-editor/commands.js';

/** What a plugin is: an object with any of these. Each function is pure, and answers null to leave it to the next one or the browser. */
export interface MarkdownPlugin {
  name: string;
  /** By the name a button's `data-format` has. */
  commands?: Record<string, (state: MarkdownState, value?: string) => MarkdownChange | null>;
  /** A command's name by its keys: `Mod-Shift-e`. `Mod` is Meta on Apple platforms and Control elsewhere. */
  keys?: Record<string, string>;
  paste?: (data: DataTransfer, state: MarkdownState) => MarkdownChange | null;
}

/** `beforeformat`'s detail. */
export type MarkdownFormatDetail = { name: string; value: string | undefined; change: MarkdownChange };
/** `beforefiles`' detail: the files, and where in the text they would go. */
export type MarkdownFilesDetail = { files: File[]; at: number };

/** Not mangled: the methods are built in one place and the setup in another. */
const CONTROLS = '_$veraMarkdown$';
export interface Controls {
  format: (name: string, value?: string) => boolean;
  insert: (text: string, at?: number) => boolean;
}
export interface MarkdownHost extends HTMLElement {
  plugins?: MarkdownPlugin[];
  [CONTROLS]?: Controls;
}

/** The tag and the methods, handed to core's `define` by `register.ts`. No declared attribute: each is read when it is used. */
export const options = {
  tag: 'vera-markdown-editor',
  ownsChildren: true,
  methods: {
    /** Runs a command as a press on its button does. False where it has nothing to do, or the page refused it. */
    format(this: MarkdownHost, name: string, value?: string): boolean {
      return this[CONTROLS]?.format(name, value) ?? false;
    },
    /** Puts `text` in at `at`, or over the selection. False where the textarea takes none. */
    insert(this: MarkdownHost, text: string, at?: number): boolean {
      return this[CONTROLS]?.insert(text, at) ?? false;
    },
  },
} as const;

const KEYS: Record<string, MarkdownCommand> = { 'Mod-b': 'bold', 'Mod-i': 'italic', 'Mod-k': 'link', 'Mod-Shift-x': 'strike' };

const isCommand = (name: string): name is MarkdownCommand => Object.hasOwn(COMMANDS, name);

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

/** The key's letter; where the layout has another alphabet's, the one a Latin layout has there. */
const letterOf = ({ key, code }: KeyboardEvent): string => (key.length === 1 && key > '~' && /^Key[A-Z]$/.test(code) ? code.slice(3) : key).toLowerCase();

/** `Mod-Shift-x` as the event has it, or '' with no Mod. AltGr, which is Control and Alt, is never Mod. */
const keysOf = (event: KeyboardEvent, apple: boolean): string => {
  if (event.altKey || (apple ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey)) return '';
  return `Mod-${event.shiftKey ? 'Shift-' : ''}${letterOf(event)}`;
};

const isEmphasis = (name: string): name is 'bold' | 'italic' | 'strike' => name === 'bold' || name === 'italic' || name === 'strike';

const stateOf = (field: HTMLTextAreaElement): MarkdownState => ({ text: field.value, from: field.selectionStart, to: field.selectionEnd });

/**
 * Writes the change through the browser's own editing, which undo knows. The setter is for an engine that has none: where the page heard of the
 * edit and the text is as it was, the page refused it or put the text back. False where nothing was written.
 */
const write = (field: HTMLTextAreaElement, { from, to, insert, select }: MarkdownChange): boolean => {
  if (field.readOnly || field.matches(':disabled')) return false;
  const { value, maxLength } = field;
  const next = value.slice(0, from) + insert + value.slice(to);
  /** The engine would cut the text in the middle of a mark. */
  if (maxLength >= 0 && next.length > maxLength && next.length > value.length) return false;
  if ((field.getRootNode() as Document | ShadowRoot).activeElement !== field) field.focus();
  field.setSelectionRange(from, to);
  const doc = field.ownerDocument;
  const win = doc.defaultView as Window;
  let heard = false;
  const hear = (): void => {
    heard = true;
  };
  /** First of all, so a page that stops the event is known too. */
  for (const type of ['beforeinput', 'input']) win.addEventListener(type, hear, true);
  try {
    if (insert === '') doc.execCommand?.('delete');
    else doc.execCommand?.('insertText', false, insert);
  } finally {
    for (const type of ['beforeinput', 'input']) win.removeEventListener(type, hear, true);
  }
  if (!heard && next !== value && field.value === value) {
    field.setRangeText(insert, from, to);
    tellField(field, 'input');
  }
  /** The page's own `input` listener may have written the text meanwhile: its caret is its own then. */
  if (field.value === next) field.setSelectionRange(...select);
  return field.value !== value;
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const check = (host: MarkdownHost, field: HTMLTextAreaElement | null): void => {
  const subject = `<${host.localName}>`;
  if (field === null) console.warn(diagnostic('markdown-editor', subject, 'markdown-editor-no-textarea', __DEV__ && PROSE['markdown-editor-no-textarea']()));
  for (const button of host.querySelectorAll('[data-format]')) {
    const name = button.getAttribute('data-format') ?? '';
    if (isCommand(name) || host.plugins?.some((plugin) => plugin.commands?.[name] !== undefined) === true) continue;
    console.warn(diagnostic('markdown-editor', subject, 'markdown-editor-unknown-command', __DEV__ && PROSE['markdown-editor-unknown-command'](name)));
    break;
  }
};

const serve = (host: MarkdownHost, field: HTMLTextAreaElement): (() => void) => {
  const doc = field.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const apple = /Mac|iPhone|iPad/.test(win.navigator.platform);
  const plugins = (): MarkdownPlugin[] => host.plugins ?? [];
  const pressed = borrow();
  /** The next Tab is the page's: Escape said so. */
  let leaving = false;
  /** The browser's plain paste was asked for. */
  let plain = false;
  let frame = 0;
  /** The button whose press waits for the editor. */
  let waiting: HTMLElement | null = null;
  let known: { text: string; fences: [number, number][] } = { text: '', fences: [] };

  const isOff = (): boolean => field.readOnly || field.matches(':disabled');
  /** The text and the selection, of whichever of the two is the editor now. */
  const stateNow = (): MarkdownState => swap.live?.state ?? stateOf(field);
  const put = (change: MarkdownChange): boolean => (swap.live === null ? write(field, change) : swap.live.apply(change));

  const changeOf = (name: string, value?: string): MarkdownChange | null => {
    /** The page may have written its textarea since. */
    swap.live?.adopt();
    const state = stateNow();
    for (const { commands } of plugins()) if (commands !== undefined && Object.hasOwn(commands, name)) return commands[name](state, value);
    /** By the editor's own tree, which is right across lines and nested marks. */
    if (swap.live !== null && isEmphasis(name)) return swap.live.emphasis(name);
    return isCommand(name) ? formatted(state, name, value) : null;
  };
  const format = (name: string, value?: string): boolean => {
    if (isOff()) return false;
    const change = changeOf(name, value);
    if (change === null) return false;
    const detail: MarkdownFormatDetail = { name, value, change };
    return host.dispatchEvent(new win.CustomEvent('beforeformat', { detail, bubbles: true, cancelable: true })) && put(change);
  };

  /** Whether each button's command is on at the caret, for those with `aria-pressed`. */
  const mark = (): void => {
    frame = 0;
    const buttons = host.querySelectorAll<HTMLElement>('[data-format][aria-pressed]');
    if (buttons.length === 0) return;
    const state = stateNow();
    if (known.text !== state.text) known = { text: state.text, fences: fencesOf(state.text) };
    const { heading, on } = marksAt(state, known.fences);
    for (const button of buttons) {
      const name = button.getAttribute('data-format') ?? '';
      if (button.closest(host.localName) !== host || !isCommand(name)) continue;
      pressed.write(button, 'aria-pressed', String(name === 'heading' ? heading === Number(button.getAttribute('value') || 2) : on.has(name)));
    }
  };
  const later = (): void => {
    if (frame === 0 && (swap.live?.view.hasFocus ?? (field.getRootNode() as Document | ShadowRoot).activeElement === field)) frame = win.requestAnimationFrame(mark);
  };

  const files = (data: DataTransfer | null): boolean => {
    if (data === null || data.files.length === 0) return false;
    const detail: MarkdownFilesDetail = { files: [...data.files], at: stateNow().from };
    return !host.dispatchEvent(new win.CustomEvent('beforefiles', { detail, bubbles: true, cancelable: true }));
  };
  const onPaste = (event: ClipboardEvent): void => {
    const data = event.clipboardData;
    const asked = plain;
    plain = false;
    if (event.defaultPrevented || data === null || isOff()) return;
    if (files(data)) return event.preventDefault();
    if (asked) return;
    const state = stateNow();
    let change: MarkdownChange | null = null;
    for (const { paste } of plugins()) change ??= paste?.(data, state) ?? null;
    change ??= pastedLink(state, data.getData('text/plain'));
    if (change !== null && put(change)) event.preventDefault();
  };
  /** With `accepts-files` a file never opens in place of the page, whoever takes it: at the `dragover` nobody can be asked yet. */
  const onDrag = (event: DragEvent): void => {
    if (!host.hasAttribute('accepts-files') || event.dataTransfer?.types.includes('Files') !== true) return;
    event.preventDefault();
    if (event.type === 'drop' && !isOff()) files(event.dataTransfer);
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || composing(event)) return;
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
      format(name);
    } else if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const change = entered(stateNow());
      if (change !== null && put(change)) event.preventDefault();
    } else if (event.key === 'Tab' && !released && host.hasAttribute('tab-indents') && !event.ctrlKey && !event.altKey && !event.metaKey) {
      /** Where there is nothing to indent the key moves on, as it does with no attribute. */
      if (format(event.shiftKey ? 'outdent' : 'indent')) event.preventDefault();
    }
  };

  /** A press leaves focus, and the selection the command is for, in the textarea. */
  const onMouseDown = (event: MouseEvent): void => {
    if (buttonOf(host, event) !== null && (swap.live?.view.hasFocus ?? (field.getRootNode() as Document | ShadowRoot).activeElement === field)) event.preventDefault();
  };
  const onClick = (event: MouseEvent): void => {
    const button = event.defaultPrevented ? null : buttonOf(host, event);
    if (button === null) return;
    /** In a form a button with no type submits. */
    event.preventDefault();
    if (button.getAttribute('aria-disabled') === 'true' || waiting === button) return;
    /** A press before the editor is there waits for it, and one on the same button meanwhile is the same press. */
    waiting = button;
    void swap.load().then(() => {
      if (waiting !== button) return;
      waiting = null;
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
    failed: (error) => {
      if (__DEV__) console.warn(diagnostic('markdown-editor', `<${host.localName}>`, 'markdown-editor-no-live', __DEV__ && PROSE['markdown-editor-no-live'](String(error))));
    },
  });
  const controls: Controls = (host[CONTROLS] = {
    format,
    insert: (text, at) => {
      const state = stateNow();
      const [from, to] = at === undefined ? [state.from, state.to] : [Math.min(at, state.text.length), Math.min(at, state.text.length)];
      return text !== '' && put({ from, to, insert: text, select: [from + text.length, from + text.length] });
    },
  });
  host.addEventListener('mousedown', onMouseDown);
  host.addEventListener('click', onClick);
  field.addEventListener('keydown', onKeyDown);
  field.addEventListener('paste', onPaste);
  field.addEventListener('dragover', onDrag);
  field.addEventListener('drop', onDrag);
  field.addEventListener('input', later);
  field.addEventListener('focus', later);
  /** Some engines tell the textarea, some the document: one that bubbles is heard once here. */
  doc.addEventListener('selectionchange', later);
  return () => {
    host[CONTROLS] = undefined;
    swap.release();
    win.cancelAnimationFrame(frame);
    host.removeEventListener('mousedown', onMouseDown);
    host.removeEventListener('click', onClick);
    field.removeEventListener('keydown', onKeyDown);
    field.removeEventListener('paste', onPaste);
    field.removeEventListener('dragover', onDrag);
    field.removeEventListener('drop', onDrag);
    field.removeEventListener('input', later);
    field.removeEventListener('focus', later);
    doc.removeEventListener('selectionchange', later);
    pressed.giveBack();
  };
};

/** The setup: no render (the children are the author's), and no look. */
export const setup = (host: MarkdownHost) => {
  if (isServer()) return undefined;
  effect(() =>
    serveFound(
      host,
      () => ({ field: fieldOf(host) }),
      ({ field }) => (field === null ? null : serve(host, field)),
      ({ field }) => {
        if (__DEV__) check(host, field);
      },
    ),
  );
  return undefined;
};
