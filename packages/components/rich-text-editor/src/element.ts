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
import { borrow, borrowStyle, isPopoverOpen, nextId, serveFound } from '@verajs/components-utils';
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
  /** What it offers in the `/` list, in its order. */
  insert?: RichTextInsert[];
  /** Elements of its own `parseDOM`, or wrappers around them, that may go from a text without its being kept. */
  harmless?: string[];
  /** ProseMirror's own plugins, as they are: the line where our promises end. */
  proseMirror?: Plugin[];
};

/** `beforeformat`'s detail. */
export type RichTextFormatDetail = { name: string; value: string | undefined };

/** Not mangled: the methods are built in one place and the setup in another. */
const CONTROLS = '_$veraRichText$';
export type Controls = {
  format: (name: string, value?: string) => boolean;
  ready: () => Promise<boolean>;
  /** The toolbar attribute changed: the toolbar is placed again, at the next frame. */
  moved: () => void;
};

/** The element as a page has it. */
export type RichTextEditor = HTMLElement & Controls & {
  plugins?: RichTextPlugin[];
  /** On an empty block where the caret is. */
  prompt?: string;
  /** Said where the textarea is kept. */
  keptNote?: string;
  /** Said where the live editor could not load. */
  failedNote?: string;
  toolbar: string | null;
};

export interface RichTextHost extends HTMLElement {
  plugins?: RichTextPlugin[];
  prompt?: string;
  keptNote?: string;
  failedNote?: string;
  toolbar: string | null;
  [CONTROLS]?: Controls;
}

/** The tag, its declared attribute and its methods, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-rich-text-editor',
  attributes: ['toolbar'],
  ownsChildren: true,
  methods: {
    /** Loads the live editor. True once it is in the textarea's place, false where the textarea stays. */
    ready(this: RichTextHost): Promise<boolean> {
      return this[CONTROLS]?.ready() ?? Promise.resolve(false);
    },
    /** Runs a command as a press on its button does. False where it has nothing to do, the page refused it, or the live editor is not there yet. */
    format(this: RichTextHost, name: string, value?: string): boolean {
      return this[CONTROLS]?.format(name, value) ?? false;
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

/** A floating toolbar: the author's, as a manual popover, anchored to a node of ours on the selection's box. */
type Floating = { place: (box: { left: number; right: number; top: number; bottom: number } | null) => void; release: () => void };

/**
 * `toolbar="floating"`: the toolbar goes in the top layer, where no scrolled pane clips it and no transformed ancestor moves it, anchored to the selection's box so that the look's `flip-block` puts it below the selection, never on it. Shown only while
 * the selection is seen (`selectionBox` is null otherwise), so to the eye it is clipped as the text is. The look places it, by
 * `position-anchor: var(--_vera-rich-text-editor-anchor)`. Null where the author made the toolbar a popover of their own: it is theirs.
 */
const floatingOf = (host: HTMLElement, toolbar: HTMLElement): Floating | null => {
  /** An engine without popovers keeps it where the page put it: that is a toolbar too. */
  if (typeof toolbar.showPopover !== 'function') return null;
  if (toolbar.hasAttribute('popover')) {
    if (__DEV__) console.warn(diagnostic('rich-text-editor', `<${host.localName}>`, 'rich-text-editor-own-popover', __DEV__ && PROSE['rich-text-editor-own-popover']()));
    return null;
  }
  const lent = borrow();
  const look = borrowStyle(toolbar);
  lent.write(toolbar, 'popover', 'manual');
  /**
   * The anchor: a node of ours in the top layer on the selection's box. Not the shared stand-in: in the top layer no transformed ancestor
   * moves it, so it needs none of the stand-in's measuring, and the components that share that one carry nothing of this. Shown before the
   * toolbar, since one shown after its popup anchors nothing, on all three engines.
   */
  const name = `--${nextId('vera-rich-text-editor-')}`;
  const anchor = host.ownerDocument.createElement('span');
  anchor.setAttribute('aria-hidden', 'true');
  anchor.setAttribute('data-vera-part', 'selection-anchor');
  anchor.setAttribute('popover', 'manual');
  anchor.style.cssText = `position:fixed;inset:auto;margin:0;padding:0;border:0;min-width:0;min-height:0;overflow:hidden;background:none;pointer-events:none;anchor-name:${name}`;
  host.append(anchor);
  look.write('--_vera-rich-text-editor-anchor', name);
  /**
   * Closed, it is out of sight by our own word, not only the engine's: Playwright's WebKit 27 on Windows lays a closed popover out in the
   * flow, `display: block`, until the page's first `showPopover()`, so the selection was measured with the text a toolbar's height lower.
   */
  const hide = (): void => {
    if (isPopoverOpen(toolbar)) toolbar.hidePopover();
    if (isPopoverOpen(anchor)) anchor.hidePopover();
    look.write('display', 'none');
  };
  look.write('display', 'none');
  return {
    place: (box) => {
      if (box === null) {
        /** Gone to by Tab, it stays where it was: a focused toolbar that vanished would leave focus nowhere. */
        if (!toolbar.contains(toolbar.ownerDocument.activeElement)) hide();
        return;
      }
      const { style } = anchor;
      style.left = `${box.left}px`;
      style.top = `${box.top}px`;
      style.width = `${box.right - box.left}px`;
      style.height = `${box.bottom - box.top}px`;
      /** Open already, only the anchor moved. */
      if (isPopoverOpen(toolbar)) return;
      if (!isPopoverOpen(anchor)) anchor.showPopover();
      look.write('display', '');
      toolbar.showPopover();
    },
    release: () => {
      hide();
      anchor.remove();
      look.giveBack();
      lent.giveBack();
    },
  };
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
  /** Made when the toolbar first floats; undefined while it never has, null where the author's popover keeps it theirs. */
  let floating: Floating | null | undefined;
  let placing = 0;

  /** The floating toolbar on the selection, or hidden; back at rest once `toolbar` is no longer "floating". */
  const place = (): void => {
    placing = 0;
    const { live } = swap;
    if (toolbar === null || live === null) return;
    if (host.toolbar !== 'floating') {
      floating?.release();
      floating = undefined;
      return;
    }
    /** Asked once: null is the answer "the author's popover", not "not yet". */
    if (floating === undefined) floating = /*@__NOINLINE__*/ floatingOf(host, toolbar);
    floating?.place(live.selectionBox());
  };
  /** Whether each button's command is on at the selection, for those with `aria-pressed`. */
  const mark = (): void => {
    frame = 0;
    const { live } = swap;
    if (live === null) return;
    for (const button of ownButtons(host, '[data-format][aria-pressed]'))
      pressed.write(button, 'aria-pressed', String(live.isOn(button.getAttribute('data-format') ?? '', button.getAttribute('value') ?? undefined)));
    place();
  };
  const onMove = (): void => {
    if (frame === 0) frame = win.requestAnimationFrame(mark);
  };
  /** A scroll or a zoom moves the selection on screen and not in the text: only the toolbar follows. */
  const onScroll = (): void => {
    if (floating && placing === 0) placing = win.requestAnimationFrame(place);
  };

  const swap = swapping(field, host, {
    plugins: host.plugins ?? [],
    lossy: () => host.hasAttribute('lossy'),
    prompt: () => host.prompt ?? PROMPT,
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
  /** Focus coming and going dispatches no transaction, and decides whether the floating toolbar is shown. */
  host.addEventListener('focusin', onMove);
  host.addEventListener('focusout', onMove);
  /** A pane's scroll does not bubble: heard on the way down. */
  field.ownerDocument.addEventListener('scroll', onScroll, { passive: true, capture: true });
  win.visualViewport?.addEventListener('resize', onScroll);
  return () => {
    host[CONTROLS] = undefined;
    swap.release();
    win.cancelAnimationFrame(frame);
    win.cancelAnimationFrame(placing);
    floating?.release();
    host.removeEventListener('mousedown', onMouseDown);
    host.removeEventListener('click', onClick);
    host.removeEventListener('focusin', onMove);
    host.removeEventListener('focusout', onMove);
    field.ownerDocument.removeEventListener('scroll', onScroll, { capture: true });
    win.visualViewport?.removeEventListener('resize', onScroll);
    pressed.giveBack();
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
  /** The toolbar attribute, apart from the field's effect: a change moves the toolbar and never reloads the editor. */
  effect(() => {
    /**
     * A comparison, so the read is kept: a bare `void host.toolbar` is deleted by the production minifier (select's `tick` was). Taken off,
     * the attribute reads null, so this runs then too.
     */
    if (host.toolbar !== undefined) host[CONTROLS]?.moved();
  });
  effect(() =>
    serveFound(
      host,
      () => ({ field: fieldOf(host) }),
      ({ field }) => (field === null ? null : serve(host, field)),
      ({ field }) => {
        if (__DEV__ && field === null) console.warn(diagnostic('rich-text-editor', `<${host.localName}>`, 'rich-text-editor-no-textarea', __DEV__ && PROSE['rich-text-editor-no-textarea']()));
      },
    ),
  );
  return undefined;
};
