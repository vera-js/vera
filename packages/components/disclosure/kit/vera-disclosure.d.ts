/** `<vera-disclosure>` as the class in `./vera-disclosure.js`. */
import '@vera-components/disclosure';

export declare class VeraDisclosure extends HTMLElement {
  /** The packages that a page loads for the tag; empty where it needs no script. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  variant: string | null;
  accordion: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-disclosure': VeraDisclosure;
  }
}
