/** `<vera-lightbox>` as the class in `./vera-lightbox.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/lightbox';

type Host = HTMLElementTagNameMap['vera-lightbox'];

export declare const VeraLightbox: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraLightbox = Host;
