/** `<vera-stat>` as the class in `./vera-stat.js`. */
import '@vera-components/stat';

export declare class VeraStat extends HTMLElement {
  /** The packages that a page loads for the tag; empty where it needs no script. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  sense: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-stat': VeraStat;
  }
}
