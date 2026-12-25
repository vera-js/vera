/**
 * **What an element serves, found inside it and found again**: a renderer may append the author's parts after the host, the parser after an
 * early definition, and a framework may swap one. `serve` runs for what is found first and again when any part of it is another node, the
 * release before it first. One observer of the host's children, at every depth; attributes never wake it.
 */
export const serveFound = <T extends object>(
  host: Element,
  /** The parts, each under a name of its own; null where it is not there. */
  find: () => T,
  /** Answers the release, or null where there is nothing to serve. */
  serve: (found: T) => (() => void) | null,
  /** Development: what is said of what is missing, once a connect and a task later, so a framework that appends the parts after the host has run; nothing of one that has left the page by then. */
  check: (found: T) => void,
): (() => void) => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  let found: T | null = null;
  let release: (() => void) | null = null;
  const track = (): void => {
    const now = find();
    if (found !== null && (Object.keys(now) as (keyof T)[]).every((name) => now[name] === found![name])) return;
    release?.();
    found = now;
    release = serve(now);
  };
  track();
  const observer = new win.MutationObserver(track);
  observer.observe(host, { childList: true, subtree: true });
  const timer = __DEV__ ? win.setTimeout(() => host.isConnected && check(found as T), 0) : 0;
  return () => {
    if (__DEV__) win.clearTimeout(timer);
    observer.disconnect();
    release?.();
  };
};
