import { init, html, wire } from '@verajs/core';
import { spread } from '@verajs/renderer/spread';
import { directives, wireDirectives } from '@verajs/directives';
import { interactions } from '@verajs/directives/interactions';

/** The `untrusted` pack is the test's to wire, so the same components render without it first. */
wire([directives]);
wireDirectives([interactions]);

/** Its own template's directive is the reading: `ON` when the server evaluated it, `off` when it left it. */
const reading = (id) => html`<b id=${`r-${id}`} data-vd-state="{ n: 'ON' }" data-vd-text="n">off</b>`;
const component = (tag, shadow, template) =>
  customElements.define(tag, class extends HTMLElement {
    connectedCallback() {
      init({ host: this, shadow }, () => () => template(this));
    }
  });

component('cover-leaf', 'open', (el) => reading(el.id));
component('cover-light', false, (el) => reading(el.id));
/** A component that holds another in its own template, in a shadow root and in light DOM. */
component('cover-nest', 'open', (el) => html`<p><cover-leaf id=${`${el.id}-in`}></cover-leaf></p>`);
component('cover-nest-light', false, (el) => html`<p><cover-leaf id=${`${el.id}-in`}></cover-leaf></p>`);
/** The marker as a template can write it: a hole, a boolean binding, a spread; and a property that names the answer. */
component('cover-holes', 'open', () => html`
  <div data-vd-untrusted=${''}><cover-leaf id="hole"></cover-leaf></div>
  <div ?data-vd-untrusted=${true}><cover-leaf id="bool"></cover-leaf></div>
  <div ?data-vd-untrusted=${false}><cover-leaf id="bool-off"></cover-leaf></div>
  <div ${spread({ 'data-vd-untrusted': '' })}><cover-leaf id="spread"></cover-leaf></div>
  <cover-leaf id="own-hole" data-vd-untrusted=${''}></cover-leaf>
  <div data-vd-untrusted><cover-leaf id="clears" ._$covered$=${false}></cover-leaf></div>
  <cover-leaf id="sets" ._$covered$=${true}></cover-leaf>
  <cover-leaf id="names" _$covered$="true"></cover-leaf>`);

/** Holds the markup a test gives it as its children, and leaves it as it is. */
export default class CoverPage extends HTMLElement {
  connectedCallback() {}
}
customElements.define('cover-page', CoverPage);
