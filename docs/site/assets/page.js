/** What every page of the docs runs: the components it is made of, and those its examples show. */
import { createStore, html, init, wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/copy-button';

wire([renderer, styles]);

customElements.define(
  'click-counter',
  class extends HTMLElement {
    connectedCallback() {
      init({ host: this, shadow: 'open' }, () => {
        const state = createStore({ count: 0 });
        return () => html`<button @click=${() => state.count++}>Pressed: ${state.count}</button>`;
      });
    }
  },
);

/** The search is asked for before it is used, and loaded with the first page that can search. */
const palette = document.querySelector('vera-command-palette');
palette?.querySelector('input').addEventListener('focus', () => import('/assets/search.js').then(({ searchIn }) => searchIn(palette)), { once: true });

/** Only the components this page holds are loaded. */
const names = new Set([...document.querySelectorAll('*')].map(({ localName }) => localName).filter((name) => name.startsWith('vera-')));
await Promise.all([...names].map((name) => import(`@vera-components/${name.slice(5)}`)));
