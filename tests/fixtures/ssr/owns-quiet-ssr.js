import { init } from '@verajs/core';
/** Owns its children and draws nothing of its own, as a badge, a card and tabs do: the shape a page hydrates. */
export default class OwnsQuietSsr extends HTMLElement {
  static ownsChildren = true;
  connectedCallback() {
    init(this, () => undefined);
  }
}
customElements.define('owns-quiet-ssr', OwnsQuietSsr);
