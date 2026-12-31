/** `<vera-textarea>` as the class in `./vera-textarea.js`. */
import '@vera-components/textarea';

export declare class VeraTextarea extends HTMLElement {
  /** The packages that a page loads for the tag; empty where it needs no script. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  scale: string | null;
  autosize: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-textarea': VeraTextarea;
  }
}
