/** `<vera-color-picker>` as the class in `./vera-color-picker.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/color-picker';

type Host = HTMLElementTagNameMap['vera-color-picker'];

export declare const VeraColorPicker: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraColorPicker = Host;
