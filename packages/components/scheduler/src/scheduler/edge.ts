/**
 * **The list scrolls while something is held near its edge.** Chromium does so by itself in a drag, and a driven Firefox and WebKit did not (Windows, 2026-12-03). So
 * where the list is found elsewhere than it was left, the engine scrolls it, and this does not. In a mouse's drag only the list: the page's own scroll is the engine's.
 * A finger that holds an event has stopped the engine's scrolling, so there the page is ours too: where the list can't go further, what scrolls it does, from the
 * inside out. A month on a phone is often taller than the screen.
 */
const NEAR = 32;
/** Pixels a millisecond at the very edge: by time, so a fast screen scrolls no faster. */
const MOST = 0.7;

/** `finger`: what is around the list scrolls too. */
export type Edge = { at: (x: number, y: number, finger?: boolean) => void; stop: () => void };

type Box = { left: number; right: number; top: number; bottom: number };
export const within = ({ left, right, top, bottom }: Box, x: number, y: number): boolean => x >= left && x <= right && y >= top && y <= bottom;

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
  let byFinger = false;
  /** Answers whether it went anywhere. */
  const scroll = (node: Element, { left: start, right, top, bottom }: Box, time: number): boolean => {
    /** Whole pixels, since an engine may drop the rest, and at least one. */
    const far = (speed: number): number => Math.sign(speed) * Math.ceil(Math.abs(speed) * time);
    const { scrollTop, scrollLeft } = node;
    /** At once, whatever `scroll-behavior` the page gave everything: a smooth one is elsewhere than it was left. */
    node.scrollTo({ top: scrollTop + far(push(point[1], top, bottom)), left: scrollLeft + far(push(point[0], start, right)), behavior: 'instant' });
    return node.scrollTop !== scrollTop || node.scrollLeft !== scrollLeft;
  };
  /** The nearest that has room, by the part of it that is on the screen. What stands fixed, such as a dialog, is not carried by what is around it. */
  const around = (time: number): boolean => {
    const doc = list.ownerDocument;
    const root = doc.scrollingElement ?? doc.documentElement;
    const { offsetLeft = 0, offsetTop = 0, width = win.innerWidth, height = win.innerHeight } = win.visualViewport ?? {};
    const screen = { left: offsetLeft, right: offsetLeft + width, top: offsetTop, bottom: offsetTop + height };
    for (let node: Element | undefined = list; node !== undefined; node = node.assignedSlot ?? node.parentElement ?? (node.getRootNode() as Partial<ShadowRoot>).host) {
      const { position, overflowX, overflowY } = win.getComputedStyle(node);
      if (node !== list && node !== root && /auto|scroll/.test(overflowX + overflowY)) {
        const box = node.getBoundingClientRect();
        const seen = { left: Math.max(box.left, screen.left), right: Math.min(box.right, screen.right), top: Math.max(box.top, screen.top), bottom: Math.min(box.bottom, screen.bottom) };
        if (scroll(node, seen, time)) return true;
      }
      if (position === 'fixed') return false;
    }
    return scroll(root, screen, time);
  };
  const step = (now: number): void => {
    frame = 0;
    /** A frame that came late is not made up for. */
    const time = Math.min(32, before === 0 ? 16 : now - before);
    before = now;
    if (left !== null && (list.scrollTop !== left[0] || list.scrollLeft !== left[1])) {
      theirs = true;
      return;
    }
    const box = list.getBoundingClientRect();
    /** What stays at the edges covers the first hours and the first day. */
    const { scrollPaddingTop, scrollPaddingLeft, scrollPaddingRight } = win.getComputedStyle(list);
    const inner = (text: string): number => Number.parseFloat(text) || 0;
    const kept = { left: box.left + inner(scrollPaddingLeft), right: box.right - inner(scrollPaddingRight), top: box.top + inner(scrollPaddingTop), bottom: box.bottom };
    /** A finger from a list beside it is outside, where a mouse's drag is told that it left. */
    const went = ((!byFinger || within(box, ...point)) && scroll(list, kept, time)) || (byFinger && around(time));
    left = [list.scrollTop, list.scrollLeft];
    if (!went) {
      before = 0;
      left = null;
      return;
    }
    moved();
    frame = win.requestAnimationFrame(step);
  };
  return {
    at: (x, y, finger = false) => {
      point = [x, y];
      byFinger = finger;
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
