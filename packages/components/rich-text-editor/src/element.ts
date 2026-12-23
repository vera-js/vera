/**
 * **<vera-rich-text-editor>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element` entry registers
 * nothing.
 *
 * The author's `<textarea>` holds HTML and stays the form's. The live editor (`./live`, ProseMirror, loaded when it is near) takes its place to the
 * eye; until then, where it cannot load, and where it would lose part of the text, it is a plain textarea. A press on a `data-format` button runs
 * the command of that name, with markdown-editor's names.
 */
import type { MarkSpec, NodeSpec } from 'prosemirror-model';
import type { Command, EditorState, Plugin } from 'prosemirror-state';
import { effect, isServer } from '@verajs/core';
import { afterPaint, borrow, serveFound } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import type { Live } from './live/live.js';
import type { MarkupElement } from './live/markup-check.js';
import { swapping } from './rich-text-editor/swap.js';

/** One row of the `/` list: a command by its name, and its `value`, as a button has them. */
export type RichTextInsert = {
  label: string;
  /** Other words it is found by. */
  words?: string[];
  description?: string;
  command: string;
  value?: string;
  /** The heading it is listed under: the plugin's name without one. */
  group?: string;
};

/**
 * **A plugin, ours among them.** `nodes` and `marks` are ProseMirror's own specs, `parseDOM` and `toDOM` included; what they draw is walked by the
 * markup check. A command is ProseMirror's own, made for the button's `value`.
 */
export type RichTextPlugin = {
  name: string;
  /**
   * Its names take the place of the same names before it, ours included, where they would be refused as taken: a page's own `bold`, a `link`
   * mark with more attributes, an `active` of its own for one of our commands. A replaced node or mark keeps its place in the schema.
   */
  replaces?: boolean;
  nodes?: Record<string, NodeSpec>;
  marks?: Record<string, MarkSpec>;
  /** Elements beyond ours that its drawings and a paste may hold: a name, or one with attributes of its own. */
  elements?: MarkupElement[];
  /** By the name a button's `data-format` has, made for its `value`. */
  commands?: Record<string, (value?: string) => Command>;
  /** Whether a command is on at the selection, for a button's `aria-pressed`. */
  active?: Record<string, (state: EditorState, value?: string) => boolean>;
  /** A command's name by its keys: `Mod-Shift-h`. A later plugin is asked first, and passes on by answering false. */
  keys?: Record<string, string>;
  /** A command's words, by its name, for the keyboard shortcuts panel: a command with keys and words is shown there. */
  labels?: Record<string, string>;
  /** What it offers in the `/` list, in its order. */
  insert?: RichTextInsert[];
  /** Elements of its own `parseDOM`, or wrappers around them, that may go with no word said: neither held nor a reason to keep the textarea. */
  harmless?: string[];
  /** ProseMirror's own plugins, as they are: the line where our promises end. */
  proseMirror?: Plugin[];
};

/** `beforeformat`'s detail. */
export type RichTextFormatDetail = { name: string; value: string | undefined };

/** Not mangled: the methods are built in one place and the setup in another. */
const CONTROLS = '_$veraRichText$';
/** Not mangled either: wires the element now, where a method is called before its wiring frame. */
const WAKE = '_$veraRichTextWake$';
export type Controls = {
  format: (name: string, value?: string) => boolean;
  ready: () => Promise<boolean>;
  /** The toolbar attribute changed: the toolbar is placed again, at the next frame. */
  moved: () => void;
};

/** The element's controls, wired now where a script asks before its first paint. */
const controlsOf = (host: RichTextHost): Controls | undefined => {
  if (host[CONTROLS] === undefined) host[WAKE]?.();
  return host[CONTROLS];
};

/** The element as a page has it. */
export type RichTextEditor = HTMLElement & Controls & {
  /** Type-only, for a TSX `onBeforeformat`: both editors send this name, each with its own detail, so it is on the element and not global. */
  readonly '~events'?: { beforeformat: CustomEvent<RichTextFormatDetail> };
  plugins?: RichTextPlugin[];
  /** On an empty block where the caret is. */
  prompt?: string;
  /** Said where the textarea is kept. */
  keptNote?: string;
  /** Said where the live editor could not load. */
  failedNote?: string;
  /** An image file pasted or dropped, sent where the page keeps pictures: the address it answers is put in as a figure. */
  upload?: (file: File) => Promise<string>;
  toolbar: string | null;
};

export interface RichTextHost extends HTMLElement {
  plugins?: RichTextPlugin[];
  prompt?: string;
  keptNote?: string;
  failedNote?: string;
  upload?: (file: File) => Promise<string>;
  toolbar: string | null;
  [CONTROLS]?: Controls;
  [WAKE]?: () => void;
}

/** The tag, its declared attribute and its methods, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-rich-text-editor',
  attributes: ['toolbar'],
  ownsChildren: true,
  methods: {
    /** Loads the live editor. True once it is in the textarea's place, false where the textarea stays. */
    ready(this: RichTextHost): Promise<boolean> {
      return controlsOf(this)?.ready() ?? Promise.resolve(false);
    },
    /** Runs a command as a press on its button does. False where it has nothing to do, the page refused it, or the live editor is not there yet. */
    format(this: RichTextHost, name: string, value?: string): boolean {
      return controlsOf(this)?.format(name, value) ?? false;
    },
  },
} as const;

const PROMPT = 'Type / for blocks';
const KEPT_NOTE = 'Shown as HTML: the editor would lose part of this text.';
const FAILED_NOTE = 'The editor could not load; this is the plain text field.';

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
/** The author's toolbar: the first `role="toolbar"` that is not a nested editor's. */
const toolbarOf = (host: Element): HTMLElement | null => {
  for (const found of host.querySelectorAll<HTMLElement>('[role="toolbar"]')) if (found.closest(host.localName) === host) return found;
  return null;
};
const ownButtons = (host: Element, selector: string): HTMLElement[] => [...host.querySelectorAll<HTMLElement>(selector)].filter((button) => button.closest(host.localName) === host);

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

const serve = (host: RichTextHost, field: HTMLTextAreaElement): (() => void) => {
  const win = field.ownerDocument.defaultView as Window & typeof globalThis;
  const lent = borrow();
  const pressed = borrow();
  let frame = 0;
  /** The buttons whose press waits for the editor. */
  const waiting = new Set<HTMLElement>();
  lent.write(host, 'data-vera-rich-text-editor', '');
  lent.write(host, 'data-vera-state', 'loading');
  /** Named for the look, fixed or floating: it is the author's, so the name is given back. */
  const toolbar = /*@__NOINLINE__*/ toolbarOf(host);
  if (toolbar !== null) lent.write(toolbar, 'data-vera-part', 'toolbar');
  /** A `turn-label`'s own words, given back at the end. */
  const labels = new Map<HTMLElement, string>();
  /** Whether each button's command is on at the selection, for those with `aria-pressed` (and `aria-checked`). */
  const mark = (): void => {
    frame = 0;
    const { live } = swap;
    if (live === null) return;
    for (const button of ownButtons(host, '[data-format][aria-pressed]'))
      pressed.write(button, 'aria-pressed', String(live.isOn(button.getAttribute('data-format') ?? '', button.getAttribute('value') ?? undefined)));
    /** A Turn into menu's items (menuitemradio): the one whose kind the block is, checked; its words in the trigger's `turn-label`. */
    for (const item of ownButtons(host, '[data-format][aria-checked]'))
      pressed.write(item, 'aria-checked', String(live.isOn(item.getAttribute('data-format') ?? '', item.getAttribute('value') ?? undefined)));
    const checked = ownButtons(host, '[data-format="turn"][aria-checked="true"]')[0];
    for (const label of ownButtons(host, '[data-vera-part="turn-label"]')) {
      if (!labels.has(label)) labels.set(label, label.textContent ?? '');
      const text = checked?.textContent?.trim() ?? labels.get(label) ?? '';
      if (label.textContent !== text) label.textContent = text;
    }
    /** Floating, on the selection, or back where the page put it: the live editor does it, since it floats only on a live selection. */
    live.float(toolbar !== null && host.toolbar === 'floating' ? toolbar : null);
  };
  const onMove = (): void => {
    if (frame === 0) frame = win.requestAnimationFrame(mark);
  };

  const swap = swapping(field, host, {
    plugins: host.plugins ?? [],
    lossy: () => host.hasAttribute('lossy'),
    prompt: () => host.prompt ?? PROMPT,
    upload: (file) => host.upload?.(file) ?? null,
    remember: () => host.getAttribute('remember'),
    before: (name, value) => {
      const detail: RichTextFormatDetail = { name, value };
      return host.dispatchEvent(new win.CustomEvent('beforeformat', { detail, bubbles: true, cancelable: true }));
    },
    onMove,
    made: (live) => {
      lent.write(host, 'data-vera-state', 'live');
      /** A floating toolbar is hidden from the start, not from the first selection. */
      onMove();
      if (__DEV__) check(host, live);
    },
    /** Kept or failed, the textarea is the field: the host says which, in words a reader hears on the textarea too. */
    failed: (error, kept) => {
      const note = kept ? (host.keptNote ?? KEPT_NOTE) : (host.failedNote ?? FAILED_NOTE);
      lent.write(host, 'data-vera-state', kept ? 'kept' : 'failed');
      lent.write(host, kept ? 'data-kept-note' : 'data-failed-note', note);
      lent.write(field, 'aria-description', note);
      /** They would do nothing from now on. */
      for (const button of ownButtons(host, '[data-format]')) lent.write(button, 'hidden', '');
      if (!__DEV__) return;
      if (kept) console.warn(diagnostic('rich-text-editor', `<${host.localName}>`, 'rich-text-editor-kept', __DEV__ && PROSE['rich-text-editor-kept']((error as { kept: string[] }).kept.join(', '))));
      else console.warn(diagnostic('rich-text-editor', `<${host.localName}>`, 'rich-text-editor-no-live', __DEV__ && PROSE['rich-text-editor-no-live'](String(error))));
    },
  });

  const format = (name: string, value?: string): boolean => {
    const { live } = swap;
    if (live === null) void swap.load();
    return live?.format(name, value) ?? false;
  };
  /** A press leaves focus, and the selection the command is for, in the editor. */
  const onMouseDown = (event: MouseEvent): void => {
    if (buttonOf(host, event) !== null && swap.live !== null) event.preventDefault();
  };
  /**
   * Alt+F10 from the editor goes to the toolbar's first control that is shown and can be pressed, wherever the page put the toolbar (TinyMCE
   * and Gutenberg have the same key), and Escape in the toolbar goes back to the editor, unless a control in it (a menu) took the key.
   * A toolbar with a roving tabindex (the ARIA practice, and `<vera-toolbar>`) is entered where Tab enters it, at its `tabindex="0"`
   * control, so the key after Escape comes back to the control it left.
   */
  const onKey = (event: KeyboardEvent): void => {
    const { live } = swap;
    if (toolbar === null || live === null || event.defaultPrevented) return;
    const inside = toolbar.contains(event.target as Node);
    if (event.key === 'Escape' && inside) {
      event.preventDefault();
      live.view.focus();
      return;
    }
    if (event.key !== 'F10' || !event.altKey || inside) return;
    const controls = [...toolbar.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]')].filter(
      (control) => !control.matches(':disabled, [aria-disabled="true"]') && control.getClientRects().length > 0,
    );
    const first = controls.find((control) => control.getAttribute('tabindex') === '0') ?? controls[0];
    if (first === undefined) return;
    event.preventDefault();
    first.focus();
  };
  const onClick = (event: MouseEvent): void => {
    const button = event.defaultPrevented ? null : buttonOf(host, event);
    if (button === null) return;
    /** In a form a button with no type submits. */
    event.preventDefault();
    if (button.getAttribute('aria-disabled') === 'true' || waiting.has(button)) return;
    /** A press before the editor is there waits for it, in its order, and one on the same button meanwhile is the same press. */
    waiting.add(button);
    void swap.load().then((loaded) => {
      waiting.delete(button);
      if (loaded && host[CONTROLS] === controls) format(button.getAttribute('data-format') ?? '', button.getAttribute('value') ?? undefined);
    });
  };

  const controls: Controls = (host[CONTROLS] = { format, ready: swap.load, moved: onMove });
  host.addEventListener('mousedown', onMouseDown);
  host.addEventListener('click', onClick);
  host.addEventListener('keydown', onKey);
  return () => {
    host[CONTROLS] = undefined;
    swap.release();
    win.cancelAnimationFrame(frame);
    host.removeEventListener('mousedown', onMouseDown);
    host.removeEventListener('click', onClick);
    host.removeEventListener('keydown', onKey);
    pressed.giveBack();
    for (const [label, text] of labels) label.textContent = text;
    lent.giveBack();
  };
};

/** Development, once live: a button whose command no plugin has. */
const check = (host: RichTextHost, live: Live): void => {
  for (const button of ownButtons(host, '[data-format]')) {
    const name = button.getAttribute('data-format') ?? '';
    if (live.has(name)) continue;
    console.warn(diagnostic('rich-text-editor', `<${host.localName}>`, 'rich-text-editor-unknown-command', __DEV__ && PROSE['rich-text-editor-unknown-command'](name)));
    break;
  }
};

/** The setup: no render (the children are the author's), and no look. */
export const setup = (host: RichTextHost) => {
  if (isServer()) return undefined;
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  /**
   * The editor is the page's textarea until it goes live, so of ours only what a page styles is in its first paint: the wiring (the textarea found and
   * watched, the in-view observer, the buttons, the toolbar attribute) is made two frames on, clear of that paint. At insertion it was
   * 1.3 ms of a 1.4 ms cost over an empty element on WebKit (macOS, headed, 40 pages an arm), against an allowance of 0.35; a frame then a
   * task was not clear of it (the task ran before the frame's next message), and a signal with two effects waiting on it still cost
   * 0.32. One effect is the host's from the start, so a removal cancels or undoes the wiring and a return schedules it again, as any
   * effect is. `load="eager"` waits for nothing, and `ready()` or `format()` before then wire it at once.
   */
  effect(() => {
    const wire = (): (() => void) => {
      const unserve = serveFound(
        host,
        () => ({ field: fieldOf(host) }),
        ({ field }) => (field === null ? null : serve(host, field)),
        ({ field }) => {
          if (__DEV__ && field === null) console.warn(diagnostic('rich-text-editor', `<${host.localName}>`, 'rich-text-editor-no-textarea', __DEV__ && PROSE['rich-text-editor-no-textarea']()));
        },
      );
      /** The toolbar attribute: a change, its removal too, moves the toolbar and never reloads the editor. */
      const moves = new win.MutationObserver(() => host[CONTROLS]?.moved());
      moves.observe(host, { attributeFilter: ['toolbar'] });
      return () => {
        moves.disconnect();
        unserve();
      };
    };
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
    const later = /*@__NOINLINE__*/ afterPaint(host, host.getAttribute('load') === 'eager', wire);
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
