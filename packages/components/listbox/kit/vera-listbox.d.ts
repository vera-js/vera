/** `<vera-listbox>` as the class in `./vera-listbox.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/listbox';

type Host = HTMLElementTagNameMap['vera-listbox'];

export declare const VeraListbox: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraListbox = Host;
