/** `<vera-otp-input>` as the class in `./vera-otp-input.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/otp-input';

type Host = HTMLElementTagNameMap['vera-otp-input'];

export declare const VeraOtpInput: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraOtpInput = Host;
