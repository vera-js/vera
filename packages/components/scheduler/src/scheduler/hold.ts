/**
 * **A finger that holds still takes what it is on; one that moves scrolls.** A month on a phone is events from edge to edge, so moving can't be what takes one. Read on a
 * phone (Android, Chrome 159): what is held 400 ms is taken in five of five, the menu of the browser comes at about 600 ms and its own drag of a link at about 594 ms,
 * and what moved earlier scrolled the page. No iPhone was read.
 *
 * By touch events alone: they go on at the node they began on, one the page rendered anew under the finger too, and only they can stop a scroll.
 */
const HOLD = 400;
/** How far a finger that holds still still moves. */
const SLOP = 10;

export type HoldCalls = { lift: () => void; over: (x: number, y: number) => void; drop: (x: number, y: number) => void; off: () => void };
/** `stop` ends one and calls nothing. */
export type Hold = { begin: (event: TouchEvent, calls: HoldCalls) => void; stop: () => void };

export const serveHold = (doc: Document): Hold => {
  let stop = (): void => {};
  return {
    stop: () => stop(),
    begin: (first, { lift, over, drop, off }) => {
      stop();
      const win = doc.defaultView as Window & typeof globalThis;
      const source = first.composedPath()[0];
      const { clientX, clientY } = first.touches[0];
      let lifted = false;
      let moved = false;
      const far = (touch: Touch): boolean => Math.hypot(touch.clientX - clientX, touch.clientY - clientY) > SLOP;
      const giveUp = (): void => {
        stop();
        if (lifted) off();
      };
      const onMove = (event: TouchEvent): void => {
        const touch = event.touches[0];
        if (!lifted) {
          if (far(touch)) stop();
          return;
        }
        /** Else the page scrolls under it. */
        event.preventDefault();
        moved ||= far(touch);
        if (moved) over(touch.clientX, touch.clientY);
      };
      const onEnd = (event: TouchEvent): void => {
        if (!lifted) return stop();
        /** Its click is none: it would open the event. */
        event.preventDefault();
        const touch = event.changedTouches[0];
        if (moved) {
          stop();
          return drop(touch.clientX, touch.clientY);
        }
        giveUp();
        /** The page's own long press, held back while it could still become a move. */
        source.dispatchEvent(new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true, clientX, clientY }));
      };
      /** A second finger is a pinch. */
      const onSecond = (event: TouchEvent): void => {
        if (event.touches.length > 1) giveUp();
      };
      /** The browser's own menu, drag of a link and selection of text. A menu that comes before the lift is the page's, and ends this. */
      const onOwn = (event: Event): void => {
        if (!lifted && event.type === 'contextmenu') return stop();
        event.preventDefault();
        event.stopPropagation();
      };
      const heard = [
        [source, 'touchmove', onMove],
        [source, 'touchend', onEnd],
        [source, 'touchcancel', giveUp],
        [doc, 'touchstart', onSecond],
        [doc, 'contextmenu', onOwn],
        [doc, 'dragstart', onOwn],
        [doc, 'selectstart', onOwn],
      ] as const;
      for (const [node, type, listener] of heard) node.addEventListener(type, listener as EventListener, { capture: true, passive: false });
      const timer = win.setTimeout(() => {
        lifted = true;
        lift();
      }, HOLD);
      stop = () => {
        stop = () => {};
        win.clearTimeout(timer);
        for (const [node, type, listener] of heard) node.removeEventListener(type, listener as EventListener, true);
      };
    },
  };
};
