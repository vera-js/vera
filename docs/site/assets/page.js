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

/** The shortcut is `mod+k`: Command on Apple's keyboards. */
if (/Mac|iP(?:hone|ad|od)/.test(navigator.platform)) for (const key of document.querySelectorAll('.find kbd')) key.textContent = '⌘ K';

/** The search is asked for before it is used, and loaded with the first page that can search. */
const palette = document.querySelector('vera-command-palette');
palette?.querySelector('input').addEventListener('focus', () => import('/assets/search.js').then(({ searchIn }) => searchIn(palette)), { once: true });

/** What an example wires of its own comes before its component. */
for (const { dataset } of document.querySelectorAll('[data-wires]'))
  for (const each of dataset.wires.split(' ')) {
    const [from, name] = each.split('#');
    wire([(await import(from))[name]]);
  }
/** Only the components this page holds are loaded; the build wrote which. */
await Promise.all(JSON.parse(document.querySelector('#uses').textContent).map((name) => import(`@vera-components/${name}`)));
