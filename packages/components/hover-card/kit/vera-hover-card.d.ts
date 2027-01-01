/** `<vera-hover-card>` as the class in `./vera-hover-card.js`. */
import '@vera-components/hover-card';

export declare class VeraHoverCard extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  placement: string | null;
  delay: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-hover-card': VeraHoverCard;
  }
}
