/** `<vera-color-swatch>` as the class in `./vera-color-swatch.js`. */
import '@vera-components/color-swatch';

export declare class VeraColorSwatch extends HTMLElement {
  /** The packages that a page loads for the tag; empty where it needs no script. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-color-swatch': VeraColorSwatch;
  }
}
