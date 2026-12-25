/**
 * **The textarea out, a live editor in, and back**, for a component whose editor is loaded when it is near (markdown-editor, code-editor): when the
 * two change places, and what the unseen textarea still has to do for its form. How it is loaded and what it is are the caller's. Where it cannot
 * load, the textarea stays the field.
 *
 * **The textarea keeps its box, unseen, under the editor**, and is not `hidden`: the engine points at what is laid out, so a `required` one shows
 * the engine's own message at a submit, and nothing at a page's `checkValidity()`, which fires the same `invalid`. It is out of the Tab order and
 * of the accessibility tree, and focus that comes to it (a label, the page's `focus()`) goes on to the editor.
 */
import { borrow, borrowStyle } from './borrow.js';
import { labelName } from './control-name.js';
import { onReset } from './on-reset.js';

/** What is asked of the live editor. No editor's own types: this module imports none. */
export type LiveField = {
  readonly view: { readonly dom: HTMLElement; readonly scrollDOM: HTMLElement; focus: () => void };
  set: (text: string) => void;
  /** Reads the textarea's own attributes again. */
  follow: () => void;
  /** Takes a value the page wrote on the textarea since the last one. */
  adopt: () => void;
  release: () => void;
};

/** An editor that takes a textarea's place once it is wanted. */
export type Swap<L extends LiveField> = {
  /** The editor, once it is in the textarea's place. */
  readonly live: L | null;
  /** Loads it; the same promise for every ask, so a load that failed is tried again only by a new page. Answers false where the textarea stays. */
  load: () => Promise<boolean>;
  release: () => void;
};

/** How a `Swap` makes its editor, and what it tells. */
export type SwapOptions<L extends LiveField> = {
  /** Loads what is needed, and answers how the editor is made, by its accessible name. */
  create: () => Promise<(label: string) => L>;
  /** Once it is in place; answers what ends with it. */
  made?: (live: L) => () => void;
  /** At once, and not when it is near. */
  eager: boolean;
  /** For a host that is told nothing as it leaves the page: called once it has, with a live editor in it. */
  left?: () => void;
  /** Development says why it did not load. */
  failed: (error: unknown) => void;
};

/** What the live text reads from the textarea: a change of one is read again. */
const FOLLOWED = ['disabled', 'readonly', 'required', 'maxlength', 'placeholder', 'dir', 'lang', 'spellcheck', 'autocapitalize', 'autocorrect', 'enterkeyhint', 'aria-describedby', 'aria-invalid'];

/**
 * Over the editor's corner, where the textarea was: with no inset it stays at its place in the flow. Its text is written at each letter and never
 * seen, so it is not laid out: with 340,000 characters a letter's layout is 0.1 ms and not 63 (Chromium 159, Windows). Firefox 159 lays it out all
 * the same, 48 ms.
 */
const UNSEEN = { position: 'absolute', opacity: '0', 'pointer-events': 'none', resize: 'none', 'content-visibility': 'hidden' };

export const swapField = <L extends LiveField>(host: HTMLElement, field: HTMLTextAreaElement, { create, made: placed, eager, left, failed }: SwapOptions<L>): Swap<L> => {
  const win = field.ownerDocument.defaultView as Window & typeof globalThis;
  const marks = borrow();
  let look: ReturnType<typeof borrowStyle> | null = null;
  const off = new win.AbortController();
  const { signal } = off;
  let live: L | null = null;
  let asked: Promise<boolean> | null = null;
  let gone = false;
  /** A composition in the textarea would be lost with it. */
  let typing = false;
  let typed: (() => void) | null = null;
  let dropReset: (() => void) | null = null;
  let watched: MutationObserver | null = null;
  let dropMade: (() => void) | undefined;
  let sized: ResizeObserver | null = null;
  let seen: IntersectionObserver | null = null;
  /** The engine is about to focus the textarea to show its message, or a page only asked whether it is valid. */
  let pointed = false;

  const start = (make: (label: string) => L): void => {
    const focused = (field.getRootNode() as Document | ShadowRoot).activeElement === field;
    const { scrollTop } = field;
    /** Read while it has a box: the page does not jump where the two change places. */
    const { height } = field.getBoundingClientRect();
    const made = make(labelName(field));
    made.view.dom.setAttribute('data-vera-part', 'editor');
    if (height > 0) made.view.dom.style.minBlockSize = `${height}px`;
    live = made;
    field.after(made.view.dom);
    /**
     * The engine's own `input`, from the editable: the textarea tells each change, and a form around both would hear it twice. One from an input that a page put
     * inside the editor goes on. That one is editable too, by what it stands in, and says so by `isContentEditable`; only the engine's comes from an element that
     * is made editable itself.
     */
    made.view.dom.addEventListener('input', (event) => {
      const { isContentEditable, contentEditable } = event.target as HTMLElement;
      if (isContentEditable && contentEditable !== 'inherit') event.stopPropagation();
    });
    look = borrowStyle(field);
    for (const [name, value] of Object.entries(UNSEEN)) look.write(name, value);
    marks.write(field, 'tabindex', '-1');
    marks.write(field, 'aria-hidden', 'true');
    made.view.scrollDOM.scrollTop = scrollTop;
    if (focused) made.view.focus();

    dropReset = onReset(field, () => field.form, () => made.set(field.value));
    /** The page may have written the textarea just before it sends. In the capture phase, so the page's own listener reads the same text. */
    field.getRootNode().addEventListener('submit', (event) => event.target === field.form && made.adopt(), { signal, capture: true });
    field.addEventListener(
      'invalid',
      () => {
        pointed = true;
        win.setTimeout(() => (pointed = false), 0);
      },
      { signal },
    );
    /** The message stands as long as the textarea has focus, so it keeps it until a key, which the editor then gets. */
    field.addEventListener(
      'focus',
      () => {
        if (!pointed) return made.view.focus();
        /** A reader says the message of what has focus, so it is in the accessibility tree for as long. */
        marks.undo(field, 'aria-hidden');
      },
      { signal },
    );
    field.addEventListener('blur', () => live !== null && marks.write(field, 'aria-hidden', 'true'), { signal });
    field.addEventListener(
      'keydown',
      ({ key }) => {
        if (key !== 'Tab' && key !== 'Shift') made.view.focus();
      },
      { signal },
    );
    watched = new win.MutationObserver(() => made.follow());
    watched.observe(field, { attributeFilter: FOLLOWED });
    /** One around it turns the textarea off and on with no word to it, and the editor not at all. */
    for (let set = field.closest('fieldset'); set !== null; set = set.parentElement?.closest('fieldset') ?? null) watched.observe(set, { attributeFilter: ['disabled'] });
    dropMade = placed?.(made);
    /** What is out of the page has no size, and that is told. An editor listens on the document and the window, which would keep it and its host. */
    if (left !== undefined && win.ResizeObserver !== undefined) {
      sized = new win.ResizeObserver(() => host.isConnected || left());
      sized.observe(made.view.dom);
    }
  };
  /** Once: after a failed start the textarea is the page's, and the host goes later. */
  const release = (): void => {
    if (gone) return;
    gone = true;
    off.abort();
    seen?.disconnect();
    watched?.disconnect();
    sized?.disconnect();
    dropMade?.();
    dropReset?.();
    typed?.();
    const was = live;
    live = null;
    marks.giveBack();
    look?.giveBack();
    was?.release();
  };
  const load = (): Promise<boolean> =>
    (asked ??= (async () => {
      try {
        const make = await create();
        if (typing) await new Promise<void>((resolve) => (typed = resolve));
        if (gone) return false;
        start(make);
        return true;
      } catch (error) {
        /** What it was told for is given back already. */
        if (gone) return false;
        /** It may have failed half way in: the textarea is the field again, whole. */
        release();
        failed(error);
        return false;
      }
    })());

  /**
   * A frame that is taken out, or a window that is closed, tells no element in it. The editor's observers are this window's and would go on: Chromium
   * reports "ResizeObserver loop completed with undelivered notifications" at every frame from then on. A page that may come back keeps its editor.
   */
  if (win !== window) win.addEventListener('pagehide', ({ persisted }) => persisted || release(), { signal });
  field.addEventListener('compositionstart', () => (typing = true), { signal });
  field.addEventListener(
    'compositionend',
    () => {
      typing = false;
      typed?.();
    },
    { signal },
  );
  /** Before focus in the usual case: what the textarea's own undo knows is lost where the two change places. */
  const ask = (): void => void load();
  if (eager) ask();
  else {
    host.addEventListener('pointerover', ask, { signal, once: true });
    field.addEventListener('focus', ask, { signal, once: true });
    /** Not in jsdom: there it is pointed at or focused. */
    if (win.IntersectionObserver !== undefined) {
      seen = new win.IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen?.disconnect();
        ask();
      });
      seen.observe(field);
    }
  }

  return {
    get live() {
      return live;
    },
    load,
    release,
  };
};
