/** `<vera-breadcrumb>` as the class in `./vera-breadcrumb.js`. */
import '@vera-components/breadcrumb';

export declare class VeraBreadcrumb extends HTMLElement {
  /** The packages that a page loads for the tag; empty where it needs no script. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  divider: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-breadcrumb': VeraBreadcrumb;
  }
}
