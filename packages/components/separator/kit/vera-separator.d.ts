/** `<vera-separator>` as the class in `./vera-separator.js`. */
import '@vera-components/separator';

export declare class VeraSeparator extends HTMLElement {
  /** The packages that a page loads for the tag; empty where it needs no script. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  orientation: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-separator': VeraSeparator;
  }
}
