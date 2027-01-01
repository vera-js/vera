/** `<vera-relative-time>` as the class in `./vera-relative-time.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/relative-time';

type Host = HTMLElementTagNameMap['vera-relative-time'];

export declare const VeraRelativeTime: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraRelativeTime = Host;
