/** Two light components that wait for data before their setup, as most pages with data do, and a page that holds both. For ssr-styles-after-await.test.mjs. */
import { define, html, init } from '@verajs/core';
import { css } from '@verajs/styles';

for (const [name, wait] of [['a', 1], ['b', 5]])
  customElements.define(`styles-await-${name}`, class extends HTMLElement {
    static styles = css`p { --from: ${name}; }`;
    async connectedCallback() {
      await new Promise((resolve) => setTimeout(resolve, wait));
      init({ host: this }, () => () => html`<p>${name}</p>`);
    }
  });

define('styles-await-page', () => () => html`<styles-await-a></styles-await-a><styles-await-b></styles-await-b>`);
