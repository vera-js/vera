/** `<vera-code-editor>` as the class in `./vera-code-editor.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/code-editor';

type Host = HTMLElementTagNameMap['vera-code-editor'];

export declare const VeraCodeEditor: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraCodeEditor = Host;
