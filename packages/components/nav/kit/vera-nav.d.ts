/** `<vera-nav>` as the class in `./vera-nav.js`. */
import '@vera-components/nav';

export declare class VeraNav extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** Drawn by a server, the tag needs no script at all: measured in three engines. Read it as the class's own field. */
  static hydrationOptional: true;
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  orientation: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-nav': VeraNav;
  }
}
