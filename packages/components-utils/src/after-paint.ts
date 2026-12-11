/**
 * **Wiring made after the first paint.** A live editor is the page's textarea until it loads, so its wiring (the parts found and watched, the
 * in-view observer, the listeners) is nothing a reader sees: it is made two frames on, clear of that paint. On WebKit (macOS, headed) a
 * frame then a task was not clear of it: the task ran before the frame's next message. `eager` wires at once; `wake()` wires now, for a call
 * that needs the wiring sooner (`ready()`); `release()` cancels it or undoes it, and a wake after that does nothing.
 */
export const afterPaint = (host: Element, eager: boolean, wire: () => () => void): { wake: () => void; release: () => void } => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  let frame = 0;
  let undo: (() => void) | null = null;
  let done = false;
  const wake = (): void => {
    if (done || undo !== null) return;
    win.cancelAnimationFrame(frame);
    undo = wire();
  };
  if (eager) wake();
  else frame = win.requestAnimationFrame(() => (frame = win.requestAnimationFrame(wake)));
  return {
    wake,
    release: () => {
      done = true;
      win.cancelAnimationFrame(frame);
      undo?.();
    },
  };
};
