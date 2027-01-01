/** `<vera-image>` as the class in `./vera-image.js`. */
import '@vera-components/image';

export declare class VeraImage extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-image': VeraImage;
  }
}
