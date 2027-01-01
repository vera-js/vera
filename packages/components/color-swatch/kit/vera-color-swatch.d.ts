/** `<vera-color-swatch>` as the class in `./vera-color-swatch.js`. */
import '@vera-components/color-swatch';

export declare class VeraColorSwatch extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** Drawn by a server, the tag needs no script at all: measured in three engines. Read it as the class's own field. */
  static hydrationOptional: true;
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-color-swatch': VeraColorSwatch;
  }
}
