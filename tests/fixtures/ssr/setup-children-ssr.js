import { init, html } from '@verajs/core';
import { css } from '@verajs/styles';
/** How many <b> the element holds as its setup runs: what each of these draws, so the served markup says what setup saw. */
const seen = (host) => [...host.childNodes].filter((node) => node.localName === 'b').length;

/** A shadow host that reads its children in setup, as a select reads its options. */
customElements.define('sc-shadow', class extends HTMLElement {
  connectedCallback() { init({ host: this, shadow: 'open' }, () => { const n = seen(this); return () => html`<p>${n}</p><slot></slot>`; }); }
});
/** A light host with a slot that reads its children in setup. */
customElements.define('sc-light', class extends HTMLElement {
  connectedCallback() { init(this, () => { const n = seen(this); return () => html`<p>${n}</p><main><slot></slot></main>`; }); }
});
/** A light host that draws text first: what it is given may end in text. */
customElements.define('sc-text', class extends HTMLElement {
  connectedCallback() { init(this, () => () => html`drawn<main><slot></slot></main>`); }
});
/** Keeps what it did not draw (`foreignNodes: 'preserve'`), with a slot. */
customElements.define('sc-keeps', class extends HTMLElement {
  connectedCallback() { init({ host: this, foreignNodes: 'preserve' }, () => () => html`<main><slot></slot></main>`); }
});
/** Its setup takes its first child away. */
customElements.define('sc-takes', class extends HTMLElement {
  connectedCallback() { init(this, () => { this.firstChild?.remove(); return () => html`<main><slot></slot></main>`; }); }
});
/** Its setup puts its first <b> inside a wrapper of its own making. */
customElements.define('sc-wraps', class extends HTMLElement {
  connectedCallback() {
    init(this, () => {
      const b = this.querySelector('b');
      if (b) { const wrap = document.createElement('section'); this.insertBefore(wrap, b); wrap.appendChild(b); }
      return () => html`<main><slot></slot></main>`;
    });
  }
});
/** Its setup changes its middle child for an element of its own: as many children as before, the same first and last. */
customElements.define('sc-swaps', class extends HTMLElement {
  connectedCallback() {
    init(this, () => {
      const middle = this.childNodes[1];
      if (middle) { const own = document.createElement('i'); own.textContent = 'its own'; this.replaceChild(own, middle); }
      return () => html`<main><slot></slot></main>`;
    });
  }
});
/** Draws nothing, and says nothing of its children. */
customElements.define('sc-quiet', class extends HTMLElement {
  connectedCallback() { init(this, () => undefined); }
});
/** Waits a turn before it draws: the asynchronous chain, with a sibling prepared meanwhile. */
customElements.define('sc-waits', class extends HTMLElement {
  async connectedCallback() { await null; init(this, () => { const n = seen(this); return () => html`<p>${n}</p><main><slot></slot></main>`; }); }
});
/**
 * A person's own elements, around their own words. The first three never ask Vera for anything.
 */
customElements.define('st-bare', class extends HTMLElement {});
customElements.define('st-class', class extends HTMLElement {
  connectedCallback() { this.classList.add('on'); }
});
customElements.define('st-click', class extends HTMLElement {
  connectedCallback() { this.addEventListener('click', () => {}); }
});
/** `init` with a setup that gives no render. */
customElements.define('st-nothing', class extends HTMLElement {
  connectedCallback() { init(this, () => undefined); }
});
/** The same with a sheet of its own. */
customElements.define('st-styled', class extends HTMLElement {
  static styles = css`:host { color: rebeccapurple; }`;
  connectedCallback() { init(this, () => undefined); }
});
/** A setup that gives null: no render at all. */
customElements.define('st-setup-null', class extends HTMLElement {
  connectedCallback() { init(this, () => null); }
});
/** A render that gives null: a render all the same, which ran and ended with nothing drawn. */
customElements.define('st-null', class extends HTMLElement {
  connectedCallback() { init(this, () => () => null); }
});
/** A render that gives undefined: a render too. */
customElements.define('st-undefined', class extends HTMLElement {
  connectedCallback() { init(this, () => () => undefined); }
});
/** Reads its words in connectedCallback, before `init`, and draws them. */
customElements.define('st-reads', class extends HTMLElement {
  connectedCallback() { const words = this.textContent; init(this, () => () => html`<em>${words}</em>`); }
});
/** A template with no slot: its children have nowhere to go, in the browser as well. */
customElements.define('st-slotless', class extends HTMLElement {
  connectedCallback() { init(this, () => () => html`<main></main>`); }
});
/** An empty template. */
customElements.define('st-empty', class extends HTMLElement {
  connectedCallback() { init(this, () => () => html``); }
});
/** Says its children are its own, and draws nothing. */
customElements.define('st-owns', class extends HTMLElement {
  static ownsChildren = true;
  connectedCallback() { init(this, () => undefined); }
});
/** Makes a button of its own as it connects, then draws a slot: on a served page the script makes a second. */
customElements.define('st-appends', class extends HTMLElement {
  connectedCallback() { this.append(document.createElement('button')); init(this, () => () => html`<slot></slot>`); }
});
/** The same, but it looks for the button first, as a component written for a served page does. */
customElements.define('st-finds', class extends HTMLElement {
  connectedCallback() { if (!this.querySelector('button')) this.append(document.createElement('button')); init(this, () => () => html`<slot></slot>`); }
});
/** Its setup throws. */
customElements.define('st-throws', class extends HTMLElement {
  connectedCallback() { init(this, () => { throw new Error('the setup said no'); }); }
});
/** The page: every case side by side, each with children of its own. */
export default class ScPage extends HTMLElement {
  connectedCallback() { init(this, () => () => html`<div></div>`); }
}
customElements.define('sc-page', ScPage);
