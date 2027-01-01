/** `<vera-tooltip>` as the class in `./vera-tooltip.js`. */
import '@vera-components/tooltip';

export declare class VeraTooltip extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  placement: string | null;
  delay: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-tooltip': VeraTooltip;
  }
}
