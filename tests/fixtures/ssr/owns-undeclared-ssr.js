import { init, html } from '@verajs/core';
/** The control: no <slot> and no declaration, so its children wait in the hidden element, and its setup finds none. */
export default class OwnsUndeclaredSsr extends HTMLElement {
  connectedCallback() {
    init(this, () => {
      const seen = [...this.childNodes].filter((node) => node.localName === 'b').length;
      return () => html`<main>${seen}</main>`;
    });
  }
}
customElements.define('owns-undeclared-ssr', OwnsUndeclaredSsr);
