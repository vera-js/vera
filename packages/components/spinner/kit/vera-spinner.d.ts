/** `<vera-spinner>` as the class in `./vera-spinner.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/spinner';

type Host = HTMLElementTagNameMap['vera-spinner'];

export declare const VeraSpinner: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag; empty where it needs no script. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraSpinner = Host;
