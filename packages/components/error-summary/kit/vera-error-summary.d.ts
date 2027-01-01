/** `<vera-error-summary>` as the class in `./vera-error-summary.js`. */
import '@vera-components/error-summary';

export declare class VeraErrorSummary extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  for: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-error-summary': VeraErrorSummary;
  }
}
