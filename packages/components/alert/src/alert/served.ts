/**
 * **Whether an alert came with the page.** `customElements.define` upgrades what is already in the document before it
 * returns, so an alert connected during that call was there before its script; one connected while the document is still
 * being parsed was served too. Everything else was added later.
 *
 * Limit: an alert added by script to a page that only then loads this package is upgraded inside `define` as well, and
 * says nothing; `announce="polite"` says it.
 */
import type { AlertHost } from '../element.js';

/** `setup` for one registration, told whether each host was served, and `done` for when that registration's `define` has returned. */
export const upgrading = (setup: (host: AlertHost, served: boolean) => undefined) => {
  let during = true;
  return {
    setup: (host: AlertHost) => setup(host, during || host.ownerDocument.readyState === 'loading'),
    done: () => {
      during = false;
    },
  };
};
