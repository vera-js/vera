/**
 * Hosts that place a component they built and set up, by each call that places a node, and one that moves a component
 * parsed from markup. A form control holds its internals from its constructor. For `tests/ssr-built-components.test.mjs`.
 */
customElements.define('built-kid-ssr', class extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `<i>${this.given ?? this.getAttribute('label') ?? 'nothing given'}</i>`;
  }
});

const PLACE = {
  appendChild: (host, kid) => host.appendChild(kid),
  append: (host, kid) => host.append(kid),
  prepend: (host, kid) => host.prepend(kid),
  insertBefore: (host, kid, mark) => host.insertBefore(kid, mark),
  before: (host, kid, mark) => mark.before(kid),
  after: (host, kid, mark) => mark.after(kid),
  replaceWith: (host, kid, mark) => mark.replaceWith(kid),
  replaceChild: (host, kid, mark) => host.replaceChild(kid, mark),
  'a fragment': (host, kid, mark) => { const f = document.createDocumentFragment(); f.append(kid); host.insertBefore(f, mark); },
  'insertAdjacentElement afterbegin': (host, kid) => host.insertAdjacentElement('afterbegin', kid),
  'insertAdjacentElement beforeend': (host, kid) => host.insertAdjacentElement('beforeend', kid),
  'insertAdjacentElement beforebegin': (host, kid, mark) => mark.insertAdjacentElement('beforebegin', kid),
  'insertAdjacentElement afterend': (host, kid, mark) => mark.insertAdjacentElement('afterend', kid),
};
export const ways = Object.keys(PLACE);

customElements.define('built-host-ssr', class extends HTMLElement {
  connectedCallback() {
    this.innerHTML = '<b></b><u></u>';
    const kid = document.createElement('built-kid-ssr');
    kid.given = 'what it was given';
    PLACE[this.way](this, kid, this.querySelector('u'));
  }
});

/** Two shapes whose elements' `constructor` is not the class that was registered. */
class Wrapped extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `<i>${this.given ?? 'nothing given'}</i>`;
  }
}
customElements.define('built-proxied-ssr', new Proxy(Wrapped, {}));
function Old() {
  return Reflect.construct(HTMLElement, [], Old);
}
Old.prototype = Object.create(HTMLElement.prototype);
Old.prototype.connectedCallback = Wrapped.prototype.connectedCallback;
customElements.define('built-old-ssr', Old);
customElements.define('built-shapes-ssr', class extends HTMLElement {
  connectedCallback() {
    this.innerHTML = '<u></u>';
    const mark = this.firstElementChild;
    for (const tag of ['built-proxied-ssr', 'built-old-ssr'])
      for (const way of ['appendChild', 'insertBefore']) {
        const kid = document.createElement(tag);
        kid.given = `${tag} ${way}`;
        PLACE[way](this, kid, mark);
      }
  }
});

/** A shadow host: with light-DOM slots wired, its children are held out for the render and put back after it. */
customElements.define('built-shadow-ssr', class extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: 'open' }).innerHTML = '<slot></slot>';
  }
});

/** The child is PARSED from the host's markup and moved: the tag is all it has, and its own code runs once, where it ends. */
customElements.define('built-mover-ssr', class extends HTMLElement {
  connectedCallback() {
    this.innerHTML = '<built-kid-ssr label="from its tag"></built-kid-ssr><p></p>';
    const kid = this.querySelector('built-kid-ssr');
    if (this.way === 'appendChild') this.appendChild(kid);
    else this.querySelector('p').after(kid);
  }
});

customElements.define('built-control-ssr', class extends HTMLElement {
  static formAssociated = true;
  constructed = this.localName + '|' + this.tagName;
  internals = this.attachInternals();
  connectedCallback() {
    const before = this.internals.shadowRoot;
    const root = this.attachShadow({ mode: 'closed' });
    root.innerHTML = `<i>${this.constructed} ${before === null} ${this.internals.shadowRoot === root}</i>`;
  }
});
