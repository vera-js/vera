/**
 * **The row folded behind the author's More button** (`data-vera-part="more"`), where one is written.
 *
 * - **Hidden in place, by a mark of our own** (`data-vera-toolbar-out`) and one sheet rule, `display: none !important`: out of
 *   the row, the Tab order and the accessibility tree at once, whatever `display` the page gives its controls and with the look
 *   off. Never the `hidden` attribute, which is the author's: a control they hid stays hidden, open or closed.
 * - **A child of the toolbar goes whole**: a radio group cut in two would show a choice without its other answers.
 * - **It cannot loop.** Each time, everything is shown on one line (`data-vera-toolbar-row="measure"`), read in one pass and then
 *   marked, before the browser paints, so the answer comes from the controls and the width alone and never from what was hidden
 *   before. Its own marks change sizes and may ask once more; that answer is the same, no size changes, and the observer is silent.
 *   The observer's callback only asks for a frame: hiding what it watches from inside it is reported by the engines as a loop.
 */
import { composing, type Borrowed } from '@verajs/components-utils';
import { foldRow } from './fold.js';
import { OUT, ROW } from './styles.js';
import type { Place } from '../types.js';

/** What the toolbar knows of its controls. */
type Controls = {
  /** Its own controls, in document order. */
  items: () => Element[];
  /** Whether one cannot take the focus. */
  skip: (item: Element) => boolean;
  /** Told after the marks are written, so the tab stop leaves what was hidden. */
  folded: () => void;
};

/** What is laid out for a child: itself, or what is in it where it has no box of its own (`<vera-button>` is `display: contents`). */
const boxesOf = (win: Window, node: Element): Element[] =>
  win.getComputedStyle(node).display === 'contents' ? [...node.children].flatMap((child) => boxesOf(win, child)) : [node];

/** Serves the button `more` in `host` until the release it answers. A column has no row to fold: there the button is hidden. */
export const overflow = (host: HTMLElement, more: HTMLElement, vertical: boolean, lent: Borrowed, { items, skip, folded }: Controls): (() => void) => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  /** Whether the row is open. When everything fits again it is closed. */
  let open = false;
  let frame = 0;
  /** Everything marked now, the button's own child too. */
  const out = new Set<Element>();
  /** The controls' children last found not to fit: where the focus goes when the button goes. */
  let behind: Element[] = [];
  /** The width each watched box last had; -1 until it is told. */
  const widths = new Map<Element, number>();

  /** The root's own: in a shadow root the document's is the shadow host. */
  const focused = (): Element | null => (host.getRootNode() as Document | ShadowRoot).activeElement;
  const childOf = (node: Element): Element | undefined => [...host.children].find((child) => child.contains(node));
  const hide = (child: Element): void => {
    out.add(child);
    child.setAttribute(OUT, '');
  };
  const showAll = (): void => {
    for (const child of out) child.removeAttribute(OUT);
    out.clear();
  };
  /** Nothing is behind the button. Its focus goes first, to the first control that was, or to the last in the row. */
  const putAway = (child: Element): void => {
    if (focused() === more) {
      const others = items().filter((item) => item !== more && !skip(item));
      const to = others.find((item) => behind.some((each) => each.contains(item))) ?? others[others.length - 1];
      (to as HTMLElement | undefined)?.focus();
    }
    hide(child);
  };
  /** Whether it is open, on the button. */
  const say = (): void => lent.write(more, 'aria-expanded', String(open));

  const soon = (): void => {
    if (frame === 0)
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        fit();
      });
  };
  /**
   * Widths only: a height is the page's (its parent may grow with every line of an article). What the marks hide reads 0 and is
   * passed over, so a control shown again at the width it had asks nothing.
   */
  const sizes =
    win.ResizeObserver === undefined
      ? null
      : new win.ResizeObserver((entries) => {
          for (const { target, contentRect } of entries) {
            if (widths.get(target) === contentRect.width || target.closest(`[${OUT}]`) !== null) continue;
            widths.set(target, contentRect.width);
            soon();
          }
        });
  /**
   * The toolbar, each box in it, and the box around it: a toolbar as wide as its controls (a flex item) does not grow with
   * its container once some are hidden. Only what is new is observed: a second `observe()` tells its size again, each time.
   */
  const watch = (boxes: Element[]): void => {
    const around = host.parentElement ?? (host.getRootNode() as Partial<ShadowRoot>).host;
    const now = new Set<Element>([host, ...boxes]);
    if (around !== undefined) now.add(around);
    for (const node of [...widths.keys()])
      if (!now.has(node)) {
        sizes?.unobserve(node);
        widths.delete(node);
      }
    for (const node of now)
      if (!widths.has(node)) {
        widths.set(node, -1);
        sizes?.observe(node);
      }
  };

  const fit = (): void => {
    const button = childOf(more);
    /** Not rendered, there is no row to read: its width is told when it is shown. */
    if (button === undefined || host.offsetWidth === 0) return;
    showAll();
    lent.write(host, ROW, 'measure');

    const style = win.getComputedStyle(host);
    const { width } = host.getBoundingClientRect();
    const edges = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
    /** Rects are in the page's scale (a dialog zooming in) and the edges in the toolbar's own. Half a pixel is let go, for fractions. */
    const room = width - edges * (width / host.offsetWidth) + 0.5;
    const children: Element[] = [];
    const row: Place[] = [];
    const watched: Element[] = [];
    for (const child of host.children) {
      let left = Infinity;
      let right = -Infinity;
      for (const box of boxesOf(win, child)) {
        const { position } = win.getComputedStyle(box);
        /** A popup, or text for a screen reader alone: over the row, not in it. */
        if (position === 'absolute' || position === 'fixed') continue;
        watched.push(box);
        const rect = box.getBoundingClientRect();
        /** One the author hid takes no room, and is watched for its return. */
        if (rect.width === 0) continue;
        left = Math.min(left, rect.left);
        right = Math.max(right, rect.right);
      }
      if (left > right) continue;
      children.push(child);
      row.push({ left, right, separator: child.matches('hr,[role="separator"]') });
    }
    const at = children.indexOf(button);
    const active = focused();
    const kept = active === null ? -1 : children.findIndex((child) => child !== button && child.contains(active));
    const hidden = /*@__NOINLINE__*/ foldRow(row, room, at, kept);

    /** All is read: from here it writes. Only a focus or a tab stop that must leave what was hidden asks for style again. */
    if (hidden.size === 0) open = false;
    else behind = children.filter((_, i) => hidden.has(i));
    say();
    lent.write(host, ROW, open ? 'open' : 'closed');
    if (hidden.size === 0) putAway(button);
    else if (!open) for (const child of behind) hide(child);
    folded();
    watch(watched);
  };

  const turn = (): void => {
    open = !open;
    /** Said here too, for a toolbar that is not rendered. */
    say();
    fit();
  };
  const onPress = (event: MouseEvent): void => {
    if (!event.defaultPrevented) turn();
  };
  /** Escape on one of the toolbar's own controls. One whose own popup is open (it says `aria-expanded`) keeps the key, and so does a popup. */
  const onEscape = (event: KeyboardEvent): void => {
    const target = event.target as Element;
    if (event.key !== 'Escape' || !open || event.defaultPrevented || composing(event) || !items().includes(target)) return;
    if (target !== more && target.getAttribute('aria-expanded') === 'true') return;
    /** So a dialog around the toolbar does not close with it. */
    event.preventDefault();
    more.focus();
    turn();
  };

  /** Written `hidden`, the button is not there before the script. Taken off once: `hidden` written later is the page's, and nothing folds. */
  lent.write(more, 'hidden', null);
  say();
  const changes = new win.MutationObserver(soon);
  const first = childOf(more) as Element;
  if (vertical) putAway(first);
  else {
    /** Out until the first reading, a frame on, and before that frame is painted. One with the focus waits for it: the focus is moved there. */
    if (focused() !== more) hide(first);
    more.addEventListener('click', onPress);
    host.addEventListener('keydown', onEscape);
    changes.observe(host, { childList: true, subtree: true, attributeFilter: ['hidden'] });
    watch([]);
    soon();
  }

  return () => {
    win.cancelAnimationFrame(frame);
    sizes?.disconnect();
    changes.disconnect();
    more.removeEventListener('click', onPress);
    host.removeEventListener('keydown', onEscape);
    showAll();
    lent.undo(host, ROW);
    lent.undo(more, 'aria-expanded');
    lent.undo(more, 'hidden');
  };
};
