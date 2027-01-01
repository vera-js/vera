/** `<vera-split-view>` as the class in `./vera-split-view.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/split-view';

type Host = HTMLElementTagNameMap['vera-split-view'];

export declare const VeraSplitView: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraSplitView = Host;
