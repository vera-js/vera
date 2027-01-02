import { init, html } from '@verajs/core';
/** Draws no <slot> and reads the children it was written with: the class says so, and the server leaves them to it. */
export default class OwnsChildrenSsr extends HTMLElement {
  static ownsChildren = true;
  connectedCallback() {
    init(this, () => {
      const seen = [...this.childNodes].filter((node) => node.localName === 'b').length;
      return () => html`<main>${seen}</main>`;
    });
  }
}
customElements.define('owns-children-ssr', OwnsChildrenSsr);
