/** `<vera-card>` as the class in `./vera-card.js`. */
import '@vera-components/card';

export declare class VeraCard extends HTMLElement {
  /** The packages that a page loads for the tag; empty where it needs no script. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  variant: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-card': VeraCard;
  }
}
