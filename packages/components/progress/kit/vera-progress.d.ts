/** `<vera-progress>` as the class in `./vera-progress.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/progress';

type Host = HTMLElementTagNameMap['vera-progress'];

export declare const VeraProgress: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraProgress = Host;
