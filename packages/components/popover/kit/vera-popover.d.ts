/** `<vera-popover>` as the class in `./vera-popover.js`. */
import '@vera-components/popover';

export declare class VeraPopover extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  placement: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-popover': VeraPopover;
  }
}
