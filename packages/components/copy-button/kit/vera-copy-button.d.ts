/** `<vera-copy-button>` as the class in `./vera-copy-button.js`. */
import '@vera-components/copy-button';

export declare class VeraCopyButton extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  text: string | null;
  from: string | null;
  copiedLabel: string | null;
  failedLabel: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-copy-button': VeraCopyButton;
  }
}
