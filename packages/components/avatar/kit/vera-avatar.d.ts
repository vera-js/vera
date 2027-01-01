/** `<vera-avatar>` as the class in `./vera-avatar.js`. Its properties and its events are typed by the package's own entry. */
import '@vera-components/avatar';

type Host = HTMLElementTagNameMap['vera-avatar'];

export declare const VeraAvatar: {
  new (): Host;
  prototype: Host;
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  styles: unknown;
};
export type VeraAvatar = Host;
