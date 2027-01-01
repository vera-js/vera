/** `<vera-local-time>` as the class in `./vera-local-time.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/local-time';

type Host = HTMLElementTagNameMap['vera-local-time'];

export declare const VeraLocalTime: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraLocalTime = Host;
