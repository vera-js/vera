/** `<vera-avatar-group>` as the class in `./vera-avatar-group.js`. */
import '@vera-components/avatar-group';

export declare class VeraAvatarGroup extends HTMLElement {
  /** The packages that a page loads for the tag; empty where it needs no script. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  shape: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-avatar-group': VeraAvatarGroup;
  }
}
