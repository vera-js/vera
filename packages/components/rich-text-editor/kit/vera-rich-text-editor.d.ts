/** `<vera-rich-text-editor>` as the class in `./vera-rich-text-editor.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/rich-text-editor';

type Host = HTMLElementTagNameMap['vera-rich-text-editor'];

export declare const VeraRichTextEditor: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraRichTextEditor = Host;
