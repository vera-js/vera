/**
 * **`data-vd-css` in real engines.** What jsdom cannot answer: the rules style the element and nothing outside it,
 * one adopted sheet per hash per tree, a shadow root's own sheet, `@property` registered from an adopted sheet, the
 * sheet gone a frame after the last user leaves (CONTROL: a keyed reorder inserts none), and `:wrapper` styling the
 * part parent (CONTROL: with no part parent it styles the element itself). An engine without `@scope` gets nothing
 * delivered, and the row says which branch it read.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, activate, settled } from '../../packages/directives/dist/development/vera-directives.js';
import { scopedCss } from '../../packages/styles/dist/development/vera-styles-css.js';

wireDirectives([scopedCss]);

const scoping = typeof CSSScopeRule === 'function';
const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
const ours = (root) => root.adoptedStyleSheets.filter((s) => [...s.cssRules].some((r) => r.cssText.includes('data-vd-css')));
const mount = async (html) => {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  await settled();
  return host;
};

describe(`data-vd-css (${scoping ? '@scope supported' : 'no @scope: nothing delivered'})`, () => {
  afterEach(async () => {
    document.body.replaceChildren();
    await settled();
    await frame();
    await frame();
  });

  it('styles the element and what is inside it, not a sibling outside it', async () => {
    const host = await mount('<p data-vd-css=":scope { padding-top: 7px } i { padding-top: 5px }"><i>x</i></p><i id="out">y</i>');
    const p = host.querySelector('p');
    const inner = p.querySelector('i');
    const out = host.querySelector('#out');
    expect(/^[0-9a-f]{16}$/.test(p.getAttribute('data-vd-css')) || !scoping, 'the attribute holds the hash').to.equal(true);
    if (!scoping) {
      expect(getComputedStyle(p).paddingTop).to.equal('0px');
      expect(ours(document).length).to.equal(0);
      return;
    }
    expect(getComputedStyle(p).paddingTop, 'the element').to.equal('7px');
    expect(getComputedStyle(inner).paddingTop, 'inside it').to.equal('5px');
    expect(getComputedStyle(out).paddingTop, 'CONTROL: the same selector outside the scope').to.equal('0px');
  });

  it('one adopted sheet for one text, however many elements', async () => {
    if (!scoping) return;
    await mount('<p data-vd-css=":scope { margin-top: 3px }"></p><p data-vd-css=":scope { margin-top: 3px }"></p><p data-vd-css=":scope { margin-top: 4px }"></p>');
    expect(ours(document).length, 'two texts, two sheets').to.equal(2);
  });

  it('a shadow root gets its own sheet and styles inside it', async () => {
    if (!scoping) return;
    const outer = document.createElement('div');
    document.body.append(outer);
    const root = outer.attachShadow({ mode: 'open' });
    root.innerHTML = '<p data-vd-css=":scope { padding-left: 6px }">x</p>';
    activate(root);
    await settled();
    expect(ours(root).length, 'the shadow root holds it').to.equal(1);
    expect(ours(document).length, 'the document does not').to.equal(0);
    expect(getComputedStyle(root.querySelector('p')).paddingLeft).to.equal('6px');
  });

  it('@property registers from an adopted sheet, under the hashed name', async () => {
    if (!scoping) return;
    const host = await mount(
      '<p data-vd-css="@property --vd-w { syntax: \'&lt;length&gt;\'; inherits: false; initial-value: 3px } :scope { color: red }"></p>');
    const p = host.querySelector('p');
    const name = `--vd-${p.getAttribute('data-vd-css')}-vd-w`;
    expect(getComputedStyle(p).color, 'CONTROL: the sheet applies').to.equal('rgb(255, 0, 0)');
    expect(getComputedStyle(p).getPropertyValue(name).trim(), `${name} is registered with its initial value`).to.equal('3px');
    expect(getComputedStyle(p).getPropertyValue('--vd-w').trim(), 'the authored name is not').to.equal('');
  });

  it('the sheet goes a frame after the last user leaves; a keyed reorder keeps it', async () => {
    if (!scoping) return;
    const host = await mount('<i data-vd-css=":scope { color: blue }"></i><b></b>');
    const [user, other] = host.children;
    const sheet = ours(document)[0];
    expect(sheet, 'CONTROL: delivered').to.not.equal(undefined);
    host.insertBefore(other, user);
    host.append(user);
    await settled();
    await frame();
    await frame();
    expect(ours(document).length, 'one sheet after the reorder').to.equal(1);
    expect(ours(document)[0] === sheet, 'the same sheet, not a new one').to.equal(true);
    user.remove();
    await settled();
    await frame();
    await frame();
    expect(ours(document).length, 'gone once a frame passed with no user').to.equal(0);
  });

  it(':wrapper styles the part parent; with no part parent it styles the element itself', async () => {
    if (!scoping) return;
    const css = ':wrapper { border-left: 3px solid red }';
    const host = await mount(`<div data-vd-part="box"><p data-vd-css="${css}"></p></div><div id="plain"><p data-vd-css="${css}"></p></div>`);
    const part = host.querySelector('[data-vd-part]');
    const plain = host.querySelector('#plain');
    expect(getComputedStyle(part).borderLeftWidth, 'the part parent').to.equal('3px');
    expect(getComputedStyle(part.firstElementChild).borderLeftWidth, 'not the element under a part').to.equal('0px');
    expect(getComputedStyle(plain.firstElementChild).borderLeftWidth, 'CONTROL: no part parent, the element itself').to.equal('3px');
    expect(getComputedStyle(plain).borderLeftWidth, 'and not the plain parent').to.equal('0px');
  });
});
