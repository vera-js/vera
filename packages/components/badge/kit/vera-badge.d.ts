/** `<vera-badge>` as the class in `./vera-badge.js`. */
import '@vera-components/badge';

export declare class VeraBadge extends HTMLElement {
  /** The packages that a page loads for the tag; empty where it needs no script. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  variant: string | null;
  appearance: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-badge': VeraBadge;
  }
}
