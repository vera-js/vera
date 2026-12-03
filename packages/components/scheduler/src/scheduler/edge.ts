/**
 * **The list scrolls while something is held near its edge.** Chromium does so by itself in a drag, and a driven Firefox and WebKit did not (Windows, 2026-12-03). So
 * where the list is found elsewhere than it was left, the engine scrolls it, and this does not. Only the list: the page's own scroll is the engine's.
 */
const NEAR = 32;
/** Pixels a millisecond at the very edge: by time, so a fast screen scrolls no faster. */
const MOST = 0.7;

export type Edge = { at: (x: number, y: number) => void; stop: () => void };

/** How fast to go, from how near a point is to one of two edges. Outside is the edge itself. */
const push = (at: number, start: number, end: number): number => {
  /** One too small to have two edges and a middle scrolls by none. */
  if (end - start < NEAR * 3) return 0;
  const deep = at < start + NEAR ? at - start - NEAR : Math.max(0, at - end + NEAR);
  return (Math.max(-NEAR, Math.min(NEAR, deep)) / NEAR) * MOST;
};

/** `moved` is called after each step: the pointer is still, and what is under it is not. */
export const serveEdge = (list: HTMLElement, moved: () => void): Edge => {
  const win = list.ownerDocument.defaultView as Window;
  let frame = 0;
  let before = 0;
  /** Where the last step left the list; and whether another scrolls it, until the hold ends. */
  let left: readonly [number, number] | null = null;
  let theirs = false;
  let point: readonly [number, number] = [0, 0];
  const step = (now: number): void => {
    frame = 0;
    /** A frame that came late is not made up for. */
    const time = Math.min(32, before === 0 ? 16 : now - before);
    before = now;
    /** Whole pixels, since an engine may drop the rest, and at least one. */
    const far = (speed: number): number => Math.sign(speed) * Math.ceil(Math.abs(speed) * time);
    if (left !== null && (list.scrollTop !== left[0] || list.scrollLeft !== left[1])) {
      theirs = true;
      return;
    }
    const box = list.getBoundingClientRect();
    /** What stays at the edges covers the first hours and the first day. */
    const { scrollPaddingTop, scrollPaddingLeft, scrollPaddingRight } = win.getComputedStyle(list);
    const inner = (text: string): number => Number.parseFloat(text) || 0;
    const { scrollTop, scrollLeft } = list;
    /** At once, whatever `scroll-behavior` the page gave everything: a smooth one is elsewhere than it was left. */
    list.scrollTo({
      top: scrollTop + far(push(point[1], box.top + inner(scrollPaddingTop), box.bottom)),
      left: scrollLeft + far(push(point[0], box.left + inner(scrollPaddingLeft), box.right - inner(scrollPaddingRight))),
      behavior: 'instant',
    });
    left = [list.scrollTop, list.scrollLeft];
    if (left[0] === scrollTop && left[1] === scrollLeft) {
      before = 0;
      left = null;
      return;
    }
    moved();
    frame = win.requestAnimationFrame(step);
  };
  return {
    at: (x, y) => {
      point = [x, y];
      if (frame === 0 && !theirs) frame = win.requestAnimationFrame(step);
    },
    stop: () => {
      win.cancelAnimationFrame(frame);
      frame = before = 0;
      left = null;
      theirs = false;
    },
  };
};
