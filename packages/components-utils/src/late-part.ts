/** `effect`, as a setup hands it on: core's own, or one that starts at once and belongs to the host. */
export type Begin = (fn: () => (() => void) | void | undefined, options?: { timing?: 'layout' }) => unknown;
/** Core's `effect`, given in: this package depends on nothing. */
type Effect = (fn: () => (() => void) | void | undefined, options?: { timing?: 'layout'; owner?: object }) => { run(): void } | undefined;

/**
 * **A part that was missing as its element was set up, served when it comes**: a renderer may append the author's part after the
 * host. Called from that branch alone, so an element with its part there pays nothing for this. One observer of the host's
 * children, gone once the part has come; a part that takes another's place later is not served.
 *
 * `serve` makes its effects through `begin`: the setup is over by then, so each is owned by the host (it ends with the host,
 * and runs again when a kept host returns) and starts at once.
 * On a host defined with `persist`, a part found as the host returns can have its effects run twice, their cleanup between.
 */
export const latePart = <T extends Element>(
  effect: Effect,
  host: Element,
  find: () => T | null,
  serve: (part: T, begin: Begin) => void,
  /** Development: said once, a task later, so a part that comes with the host's own render is no fault. */
  missing: () => void,
): void => {
  const begin: Begin = (fn, options) => effect(fn, { ...options, owner: host })?.run();
  let served = false;
  let said = false;
  effect(() => {
    const view = host.ownerDocument.defaultView;
    if (served || view === null) return undefined;
    const look = (): void => {
      const part = find();
      if (part === null) return;
      served = true;
      observer.disconnect();
      serve(part, begin);
    };
    const observer = new view.MutationObserver(look);
    /** It may have come since the setup, or as the host moved to another window and the last observer went. */
    look();
    if (served) return undefined;
    observer.observe(host, { childList: true });
    const timer = __DEV__
      ? view.setTimeout(() => {
          if (served || said) return;
          said = true;
          missing();
        }, 0)
      : 0;
    return () => {
      if (__DEV__) view.clearTimeout(timer);
      observer.disconnect();
    };
  });
};
