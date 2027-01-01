/** `<vera-tree>` as the class in `./vera-tree.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/tree';

type Host = HTMLElementTagNameMap['vera-tree'];

export declare const VeraTree: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraTree = Host;
