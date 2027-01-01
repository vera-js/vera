/** `<vera-gradient-editor>` as the class in `./vera-gradient-editor.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/gradient-editor';

type Host = HTMLElementTagNameMap['vera-gradient-editor'];

export declare const VeraGradientEditor: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraGradientEditor = Host;
