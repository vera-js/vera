/** `<vera-button-group>` as the class in `./vera-button-group.js`. */
import '@vera-components/button-group';

export declare class VeraButtonGroup extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  orientation: string | null;
  toggles: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-button-group': VeraButtonGroup;
  }
}
