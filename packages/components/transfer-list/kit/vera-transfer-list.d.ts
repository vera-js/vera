/** `<vera-transfer-list>` as the class in `./vera-transfer-list.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/transfer-list';

type Host = HTMLElementTagNameMap['vera-transfer-list'];

export declare const VeraTransferList: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraTransferList = Host;
