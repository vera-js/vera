/** `<vera-resizer>` as the class in `./vera-resizer.js`. */
import '@vera-components/resizer';

export declare class VeraResizer extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  collapsible: string | null;
  stepSizes: string | null;
  valueText: string | null;
  collapsedText: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-resizer': VeraResizer;
  }
}
