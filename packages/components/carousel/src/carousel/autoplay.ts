import type { Borrowed } from '@verajs/components-utils';

/** How long a page stays with no number in the attribute, and the least it stays with any: under it a page is gone before it is read. */
const USUAL_MS = 5000;
const LEAST_MS = 3000;
/** The longest a timer counts; a longer one runs out at once. */
const MOST_MS = 2 ** 31 - 1;

/** On the host once the user has stopped it: kept there, so slides or buttons the page swaps do not start it again. A `_$…$` name the minifier leaves alone. */
const STOPPED = '_$veraCarouselStopped$';
type Stoppable = HTMLElement & { [STOPPED]?: boolean };

/** The clock that turns a carousel's pages. */
export type Autoplay = {
  /** The list is at rest, or something it depends on changed: the page shown has its whole time again. */
  rest: () => void;
  /** The user moved it by hand: it stops for good. */
  stop: () => void;
  release: () => void;
};

/**
 * **The carousel turned by a timer, while `autoplay` is set and the author's pause button is there** (the ARIA Authoring Practices'
 * carousel, WCAG 2.2.2). One timeout a page, counted from the rest before it. It waits while the pointer or the focus is in the
 * carousel, while the page is hidden and while the list is out of sight, and the page shown then has its whole time again. The
 * user's own turn of it, or the button, stops it for good; the button starts it again.
 *
 * Under reduced motion it does not run and the button is hidden, as it is with one page: there is nothing to pause. The button's
 * words stay the author's, so its state is `aria-pressed`.
 */
export const autoplaying = (host: Stoppable, list: Element, button: HTMLElement, marks: Borrowed, turns: () => boolean, turn: () => void): Autoplay => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const still = win.matchMedia?.('(prefers-reduced-motion:reduce)');
  const off = new win.AbortController();
  const { signal } = off;
  let clock = 0;
  let shown: boolean | null = null;
  /** With no observer to say, it is in sight. */
  let seen = win.IntersectionObserver === undefined;
  let hovered = host.matches(':hover');
  let focused = host.matches(':focus-within');

  const rest = (): void => {
    const on = turns() && !still?.matches;
    /** Only when it changes: a button the page hides meanwhile stays hidden. */
    if (on !== shown) marks.write(button, 'hidden', on ? null : '');
    shown = on;
    marks.write(button, 'aria-pressed', String(host[STOPPED] === true));
    win.clearTimeout(clock);
    if (on && !host[STOPPED] && !hovered && !focused && seen && doc.visibilityState !== 'hidden')
      clock = win.setTimeout(turn, Math.min(MOST_MS, Math.max(LEAST_MS, Number(host.getAttribute('autoplay')) || USUAL_MS)));
  };
  const stop = (): void => {
    host[STOPPED] = true;
    rest();
  };
  const listen = (on: EventTarget, type: string, then: (event: Event) => void): void => on.addEventListener(type, then, { signal });
  listen(button, 'click', (event) => {
    if (event.defaultPrevented) return;
    host[STOPPED] = !host[STOPPED];
    /** Asked to play, it plays: the pointer and the focus that pressed the button are still on it, and hold it only once they come anew. */
    if (!host[STOPPED]) hovered = focused = false;
    rest();
  });
  for (const type of ['pointerenter', 'pointerleave'])
    listen(host, type, () => {
      hovered = type === 'pointerenter';
      rest();
    });
  listen(host, 'focusin', () => {
    focused = true;
    rest();
  });
  listen(host, 'focusout', (event) => {
    focused = host.contains((event as FocusEvent).relatedTarget as Node | null);
    rest();
  });
  listen(doc, 'visibilitychange', rest);
  if (still !== undefined) listen(still, 'change', rest);
  const sight = seen
    ? null
    : new win.IntersectionObserver((entries) => {
        seen = entries[entries.length - 1].isIntersecting;
        rest();
      });
  sight?.observe(list);
  rest();
  return {
    rest,
    stop,
    release: () => {
      win.clearTimeout(clock);
      off.abort();
      sight?.disconnect();
      marks.undo(button, 'hidden');
      marks.undo(button, 'aria-pressed');
    },
  };
};
