/** `<vera-file-browser>` as the class in `./vera-file-browser.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/file-browser';

type Host = HTMLElementTagNameMap['vera-file-browser'];

export declare const VeraFileBrowser: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraFileBrowser = Host;
