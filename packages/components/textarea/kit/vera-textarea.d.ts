/** `<vera-textarea>` as the class in `./vera-textarea.js`. */
import '@vera-components/textarea';

export declare class VeraTextarea extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** Drawn by a server, the tag needs no script at all: measured in three engines. Read it as the class's own field. */
  static hydrationOptional: true;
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
