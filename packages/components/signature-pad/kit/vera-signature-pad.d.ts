/** `<vera-signature-pad>` as the class in `./vera-signature-pad.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/signature-pad';

type Host = HTMLElementTagNameMap['vera-signature-pad'];

export declare const VeraSignaturePad: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraSignaturePad = Host;
