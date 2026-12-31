/** `<vera-meter>` as the class in `./vera-meter.js`. */
import '@vera-components/meter';

export declare class VeraMeter extends HTMLElement {
  /** The packages that a page loads for the tag; empty where it needs no script. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-meter': VeraMeter;
  }
}
