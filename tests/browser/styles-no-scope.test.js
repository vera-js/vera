/**
 * **A light component on an engine with no `@scope`** (Safari before 17.4, Firefox before 128): its block goes into the page with no scope
 * around it, where `:scope` is the page's own root. `:host` is the component's tag there, weighing what `:scope` weighs, so the page is left
 * alone and the sheet's rules keep their places among each other. The engine's answer is taken away for the second reading; the first is
 * the control. An engine that has no `@scope` of its own reads the second form twice, and says so in the row's name.
 */
import { expect } from '@esm-bundle/chai';
import { wire, init } from '../../packages/core/dist/development/vera.js';
import { styles, css } from '../../packages/styles/dist/development/vera-styles.js';

wire([styles]);

const has = typeof CSSScopeRule === 'function';
/** `:host > p` outweighs `.a`, which comes after it: by the tag's name alone it would lose. */
const SHEET = css`
  :host { display: block; padding-top: 7px; }
  :host > p { margin-top: 5px; }
  .a { margin-top: 1px; }
  :host([on]) { padding-left: 3px; }
  :host::before { content: 'b'; }
  :host > ol > li:first-child { padding-left: 11px; }
  li { padding-left: 2px; }
`;
const read = (tag, root) => {
  customElements.define(tag, class extends HTMLElement {
    static styles = SHEET;
    connectedCallback() {
      init(this);
    }
  });
  const el = document.createElement(tag);
  el.setAttribute('on', '');
  el.innerHTML = '<p class="a">x</p><ol><li>one</li><li>two</li></ol>';
  root.append(el);
  const of = (node, property, pseudo) => getComputedStyle(node, pseudo)[property];
  const [one, two] = el.querySelectorAll('li');
  return [of(el, 'display'), of(el, 'paddingTop'), of(el, 'paddingLeft'), of(el, 'content', '::before'), of(el.firstElementChild, 'marginTop'), of(one, 'paddingLeft'), of(two, 'paddingLeft')];
};
/** What the component gets in `root`, and what the page's own root has before and after. */
const without = (tag, root) => {
  const page = () => { const { paddingTop, display } = getComputedStyle(document.documentElement); return [paddingTop, display, getComputedStyle(document.documentElement, '::before').content]; };
  const before = page();
  const own = window.CSSScopeRule;
  const warn = console.warn;
  window.CSSScopeRule = undefined;
  console.warn = () => {};
  try {
    return [read(tag, root), before, page()];
  } finally {
    window.CSSScopeRule = own;
    console.warn = warn;
  }
};
const WANT = ['block', '7px', '3px', '"b"', '5px', '11px', '2px'];

describe(`a light component's :host with no @scope${has ? '' : ' (this engine has none)'}`, () => {
  it('styles the component as with @scope, and never the page', () => {
    const holder = document.body.appendChild(document.createElement('div'));
    expect(read('no-scope-control', holder), 'the control, by this engine as it is').to.deep.equal(WANT);
    const [got, before, after] = without('no-scope-page', holder);
    expect(got).to.deep.equal(WANT);
    expect(after, "the page's own root").to.deep.equal(before);
    holder.remove();
  });

  it('the same for one that stands first in a shadow root, which has no parent element', () => {
    const holder = document.body.appendChild(document.createElement('div'));
    const [got, before, after] = without('no-scope-shadow', holder.attachShadow({ mode: 'open' }));
    expect(got).to.deep.equal(WANT);
    expect(after).to.deep.equal(before);
    holder.remove();
  });
});
