/** `<vera-toast>` as the class in `./vera-toast.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/toast';

type Host = HTMLElementTagNameMap['vera-toast'];

export declare const VeraToast: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraToast = Host;
