/** **One textarea served**, the tag's or in the page's own box (`./plain`): when the live editor comes, its toolbar, its buttons, and what the host says of a text that stays in the textarea. */
import { borrow, serveFound } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { Live } from '../live/live.js';
import type { RichTextFormatDetail, RichTextMethods, RichTextPlugin } from '../types.js';
import { swapping } from './swap.js';

/** Not mangled: what the box has is found by its functions, in whichever entry they are. */
const CONTROLS = '_$veraRichText$';
/** Not mangled either: wires the host now, where a method is called before its wiring frame. */
export const WAKE = '_$veraRichTextWake$';
const PLUGINS = '_$veraRichTextPlugins$';
const UPLOAD = '_$veraRichTextUpload$';
type Upload = (file: File) => Promise<string>;
type Controls = RichTextMethods & {
  /** The toolbar attribute changed: the toolbar is placed again, at the next frame. */
  moved: () => void;
};
/** What is served: the element, or the page's own textarea. */
export interface RichTextHost extends HTMLElement {
  [CONTROLS]?: Controls | undefined;
  [WAKE]?: (() => void) | undefined;
  [PLUGINS]?: RichTextPlugin[];
  [UPLOAD]?: Upload;
}
/** How a host is served: by the tag, or by a mark on the page's own box. */
export type Way = {
  /** How development names the host. */
  subject: string;
  /** The attribute of a button that says its command. */
  command: 'data-format' | 'data-vera-command';
  /** What finds it, and one in it. */
  around: string;
  /** What the names of its options start with. */
  prefix: '' | 'data-vera-';
  /** Where the note of a text that is kept, or of an editor that did not load, is written, before `kept-note`. */
  noted: 'data-' | 'data-vera-';
  plugins: () => RichTextPlugin[] | undefined;
  /** The page's own words; undefined for ours. */
  prompt: () => string | undefined;
  keptNote: () => string | undefined;
  failedNote: () => string | undefined;
  upload: () => Upload | undefined;
  toolbar: () => string | null;
  /** For the page's own box, which nothing tells that it left the page. */
  left?: () => void;
};
/** The page's own box, by its mark: every option is an attribute, and what is no text is given by a function. */
export const plainWay = (host: RichTextHost, left: () => void): Way => {
  const said = (name: string) => () => host.getAttribute(`data-vera-${name}`) ?? undefined;
  return {
    subject: '[data-vera-rich-text-editor]', command: 'data-vera-command', around: '[data-vera-rich-text-editor]', prefix: 'data-vera-', noted: 'data-vera-', left,
    plugins: () => host[PLUGINS], prompt: said('prompt'), keptNote: said('kept-note'), failedNote: said('failed-note'), upload: () => host[UPLOAD], toolbar: () => host.getAttribute('data-vera-toolbar'),
  };
};

/** The host's controls, wired now where a script asks before its first paint. */
const controlsOf = (host: RichTextHost): Controls | undefined => {
  if (host[CONTROLS] === undefined) host[WAKE]?.();
  return host[CONTROLS];
};
/** Loads the live editor. True once it is in the textarea's place, false where the textarea stays. */
export const ready = (host: RichTextHost): Promise<boolean> => controlsOf(host)?.ready() ?? Promise.resolve(false);
/** Runs a command as a press on its button does. False where it has nothing to do, the page refused it, or the live editor is not there yet. */
export const format = (host: RichTextHost, name: string, value?: string): boolean => controlsOf(host)?.format(name, value) ?? false;
/** Its plugins, read once, as the live editor loads. */
export const setPlugins = (host: RichTextHost, list: RichTextPlugin[]): void => {
  host[PLUGINS] = list;
};
/** Where an image file that is pasted or dropped is sent: the address it answers is put in as a figure. */
export const setUpload = (host: RichTextHost, upload: Upload): void => {
  host[UPLOAD] = upload;
};

const PROMPT = 'Type / for blocks';
const KEPT_NOTE = 'Shown as HTML: the editor would lose part of this text.';
const FAILED_NOTE = 'The editor could not load; this is the plain text field.';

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
/** The author's toolbar: the first `role="toolbar"` that is not a nested editor's. */
const toolbarOf = (host: Element, around: string): HTMLElement | null => {
  for (const found of host.querySelectorAll<HTMLElement>('[role="toolbar"]')) if (found.closest(around) === host) return found;
  return null;
};
const ownButtons = (host: Element, around: string, selector: string): HTMLElement[] => [...host.querySelectorAll<HTMLElement>(selector)].filter((button) => button.closest(around) === host);

const serveField = (host: RichTextHost, field: HTMLTextAreaElement, way: Way): (() => void) => {
  const { subject, command, around, prefix, noted, left } = way;
  const win = field.ownerDocument.defaultView as Window & typeof globalThis;
  const lent = borrow();
  const pressed = borrow();
  let frame = 0;
  /** The buttons whose press waits for the editor. */
  const waiting = new Set<HTMLElement>();
  lent.write(host, 'data-vera-rich-text-editor', '');
  lent.write(host, 'data-vera-state', 'loading');
  /** Named for the look, fixed or floating: it is the author's, so the name is given back. */
  const toolbar = /*@__NOINLINE__*/ toolbarOf(host, around);
  if (toolbar !== null) lent.write(toolbar, 'data-vera-part', 'toolbar');
  /** A `turn-label`'s own words, given back at the end. */
  const labels = new Map<HTMLElement, string>();
  /** Whether each button's command is on at the selection, for those with `aria-pressed` (and `aria-checked`). */
  const mark = (): void => {
    frame = 0;
    const { live } = swap;
    if (live === null) return;
    for (const button of ownButtons(host, around, `[${command}][aria-pressed]`))
      pressed.write(button, 'aria-pressed', String(live.isOn(button.getAttribute(command) ?? '', button.getAttribute('value') ?? undefined)));
    /** A Turn into menu's items (menuitemradio): the one whose kind the block is, checked; its words in the trigger's `turn-label`. */
    for (const item of ownButtons(host, around, `[${command}][aria-checked]`))
      pressed.write(item, 'aria-checked', String(live.isOn(item.getAttribute(command) ?? '', item.getAttribute('value') ?? undefined)));
    const checked = ownButtons(host, around, `[${command}="turn"][aria-checked="true"]`)[0];
    for (const label of ownButtons(host, around, '[data-vera-part="turn-label"]')) {
      if (!labels.has(label)) labels.set(label, label.textContent ?? '');
      const text = checked?.textContent?.trim() ?? labels.get(label) ?? '';
      if (label.textContent !== text) label.textContent = text;
    }
    /** Floating, on the selection, or back where the page put it: the live editor does it, since it floats only on a live selection. */
    live.float(toolbar !== null && way.toolbar() === 'floating' ? toolbar : null);
  };
  const onMove = (): void => {
    if (frame === 0) frame = win.requestAnimationFrame(mark);
  };

  const swap = swapping(field, host, {
    eager: host.getAttribute(`${prefix}load`) === 'eager',
    ...(left && { left }),
    plugins: () => way.plugins() ?? [],
    /** `"false"` on the page's own box is off, as a framework writes it. */
    lossy: () => host.hasAttribute(`${prefix}lossy`) && (prefix === '' || host.getAttribute(`${prefix}lossy`) !== 'false'),
    prompt: () => way.prompt() ?? PROMPT,
    upload: (file) => way.upload()?.(file) ?? null,
    remember: () => host.getAttribute(`${prefix}remember`),
    before: (name, value) => {
      const detail: RichTextFormatDetail = { name, value };
      return host.dispatchEvent(new win.CustomEvent('beforeformat', { detail, bubbles: true, cancelable: true }));
    },
    onMove,
    made: (live) => {
      lent.write(host, 'data-vera-state', 'live');
      /** A floating toolbar is hidden from the start, not from the first selection. */
      onMove();
      if (__DEV__) check(host, live, way);
    },
    /** Kept or failed, the textarea is the field: the host says which, in words a reader hears on the textarea too. */
    failed: (error, kept) => {
      const note = kept ? (way.keptNote() ?? KEPT_NOTE) : (way.failedNote() ?? FAILED_NOTE);
      lent.write(host, 'data-vera-state', kept ? 'kept' : 'failed');
      lent.write(host, `${noted}${kept ? 'kept' : 'failed'}-note`, note);
      lent.write(field, 'aria-description', note);
      /** They would do nothing from now on. */
      for (const button of ownButtons(host, around, `[${command}]`)) lent.write(button, 'hidden', '');
      if (!__DEV__) return;
      if (kept) console.warn(diagnostic('rich-text-editor', subject, 'rich-text-editor-kept', __DEV__ && PROSE['rich-text-editor-kept']((error as { kept: string[] }).kept.join(', '))));
      else console.warn(diagnostic('rich-text-editor', subject, 'rich-text-editor-no-live', __DEV__ && PROSE['rich-text-editor-no-live'](String(error))));
    },
  });

  const run = (name: string, value?: string): boolean => {
    const { live } = swap;
    if (live === null) void swap.load();
    return live?.format(name, value) ?? false;
  };
  /** A press leaves focus, and the selection the command is for, in the editor. */
  const onMouseDown = (event: MouseEvent): void => {
    if (buttonOf(host, way, event) !== null && swap.live !== null) event.preventDefault();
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
    const button = event.defaultPrevented ? null : buttonOf(host, way, event);
    if (button === null) return;
    /** In a form a button with no type submits. */
    event.preventDefault();
    if (button.getAttribute('aria-disabled') === 'true' || waiting.has(button)) return;
    /** A press before the editor is there waits for it, in its order, and one on the same button meanwhile is the same press. */
    waiting.add(button);
    void swap.load().then((loaded) => {
      waiting.delete(button);
      if (loaded && host[CONTROLS] === controls) run(button.getAttribute(command) ?? '', button.getAttribute('value') ?? undefined);
    });
  };

  const controls: Controls = (host[CONTROLS] = { format: run, ready: swap.load, moved: onMove });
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
const check = (host: RichTextHost, live: Live, { subject, command, around }: Way): void => {
  for (const button of ownButtons(host, around, `[${command}]`)) {
    const name = button.getAttribute(command) ?? '';
    if (live.has(name)) continue;
    console.warn(diagnostic('rich-text-editor', subject, 'rich-text-editor-unknown-command', __DEV__ && PROSE['rich-text-editor-unknown-command'](name, command)));
    break;
  }
};


/** Finds the textarea and serves it, now and when another takes its place, and follows the toolbar attribute. */
export const wire = (host: RichTextHost, way: Way): (() => void) => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  const { subject, around, prefix } = way;
  const unserve = serveFound(
    host,
    () => ({ field: fieldOf(host, around) }),
    ({ field }) => (field === null ? null : serveField(host, field, way)),
    ({ field }) => {
      if (!__DEV__) return;
      if (host.localName.includes('-')) warnOnce('rich-text-editor', subject, 'rich-text-editor-tag-goes', __DEV__ && PROSE['rich-text-editor-tag-goes']());
      if (field === null) console.warn(diagnostic('rich-text-editor', subject, 'rich-text-editor-no-textarea', __DEV__ && PROSE['rich-text-editor-no-textarea']()));
    },
  );
  /** The toolbar attribute: a change, its removal too, moves the toolbar and never reloads the editor. */
  const moves = new win.MutationObserver(() => host[CONTROLS]?.moved());
  moves.observe(host, { attributeFilter: [`${prefix}toolbar`] });
  return () => {
    moves.disconnect();
    unserve();
  };
};
