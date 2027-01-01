/** `<vera-radio-group>` as the class in `./vera-radio-group.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/radio-group';

type Host = HTMLElementTagNameMap['vera-radio-group'];

export declare const VeraRadioGroup: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraRadioGroup = Host;
