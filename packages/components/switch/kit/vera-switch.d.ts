/** `<vera-switch>` as the class in `./vera-switch.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/switch';

type Host = HTMLElementTagNameMap['vera-switch'];

export declare const VeraSwitch: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraSwitch = Host;
