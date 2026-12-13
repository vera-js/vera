/**
 * @verajs/directives — with the `untrusted` pack wired, the engine honors `data-vd-untrusted`, as the kernel does
 * (`directives-kernel.test.mjs`). The pack is opt-in; `directives-untrusted-unwired.test.mjs` pins the engine without it.
 *
 * A page puts the marker around HTML its users wrote: nothing on or under it activates, server-renders, or runs a
 * delegated handler, across shadow hosts. Until 2026-12-13 only the kernel (`@verajs/directives/core`) implemented
 * it, and the engine that runs `@verajs/directives` activated user markup under it. Every row pairs the marked case
 * with the same markup outside the marker, which must activate, so a row cannot pass by activating nothing.
 *
 * Imports only the directives bundle (as `directives.test.mjs` does), so the production run proves the minified
 * engine too.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet', 'ShadowRoot']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, expressions, interactions, untrusted, settled, rejections, activate, renderDirectives } = await load('directives');
const doc = dom.window.document;
/** Expressions too: a handler's `n + 1` is an expression, which interactions alone refuse to parse. */
wireDirectives([untrusted, expressions, interactions]);

const mount = (html) => {
  const host = doc.createElement('div');
  host.innerHTML = html;
  doc.body.appendChild(host);
  return host;
};
const click = (el) => el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, composed: true }));
const text = (host, id) => host.querySelector(`#${id}`).textContent;

test('nothing activates on or under the marker; the same markup outside it does', async () => {
  const host = mount(`
    <div data-vd-state="{ n: 'ON' }"><span id="out" data-vd-text="n">off</span></div>
    <div data-vd-untrusted><div data-vd-state="{ n: 'ON' }"><span id="in" data-vd-text="n">off</span></div></div>
    <div data-vd-untrusted data-vd-state="{ n: 'ON' }" data-vd-text="n" id="on">off</div>`);
  await settled();
  assert.equal(text(host, 'out'), 'ON', 'CONTROL: the unmarked copy activated');
  assert.equal(text(host, 'in'), 'off', 'under the marker: not activated');
  assert.equal(text(host, 'on'), 'off', 'on the marked element itself: not activated');
  const named = rejections().filter((r) => r.directive === 'data-vd-untrusted');
  assert.equal(named.length, 0, 'the marker is not reported as an unknown directive');
  host.remove();
});

test('a delegated handler under the marker does not run; the same handler outside it does', async () => {
  const host = mount(`
    <div data-vd-state="{ n: 0 }">
      <span id="count" data-vd-text="n">x</span>
      <button id="ok" data-vd-on-click="{ n: n + 1 }">ok</button>
      <div data-vd-untrusted><button id="user" data-vd-on-click="{ n: n + 100 }">user</button></div>
    </div>`);
  await settled();
  assert.equal(text(host, 'count'), '0');
  click(host.querySelector('#ok'));
  await settled();
  assert.equal(text(host, 'count'), '1', 'CONTROL: the unmarked handler ran');
  click(host.querySelector('#user'));
  await settled();
  assert.equal(text(host, 'count'), '1', 'the marked handler did not run');
  host.remove();
});

test('content added under the marker later stays inert; content added outside activates', async () => {
  const host = mount(`<div data-vd-state="{ n: 'ON' }"><div id="free"></div><div id="region" data-vd-untrusted></div></div>`);
  await settled();
  host.querySelector('#free').innerHTML = '<span id="late-out" data-vd-text="n">off</span>';
  host.querySelector('#region').innerHTML = '<span id="late-in" data-vd-text="n">off</span>';
  await settled();
  assert.equal(text(host, 'late-out'), 'ON', 'CONTROL: added outside, activated');
  assert.equal(text(host, 'late-in'), 'off', 'added under the marker, inert');
  host.remove();
});

test('a live subtree moved under the marker is torn down; the marker leaving lets it activate again', async () => {
  const host = mount(`
    <div data-vd-state="{ open: false }">
      <button id="t" data-vd-on-click="{ open: !open }">t</button>
      <nav id="nav" data-vd-show="open">links</nav>
      <div id="region" data-vd-untrusted></div>
    </div>`);
  await settled();
  const nav = host.querySelector('#nav');
  const region = host.querySelector('#region');
  assert.equal(nav.hidden, true, 'CONTROL: show applied while unmarked');
  region.appendChild(nav);
  await settled();
  click(host.querySelector('#t'));
  await settled();
  assert.equal(nav.hidden, true, 'moved under the marker: show no longer follows state');
  region.removeAttribute('data-vd-untrusted');
  await settled();
  assert.equal(nav.hidden, false, 'the marker removed: the subtree activates and reads open = true');
  host.remove();
});

test('a marker added to a live region tears it down', async () => {
  const host = mount(`<div data-vd-state="{ open: false }"><button id="t" data-vd-on-click="{ open: !open }">t</button>
    <div id="region"><nav id="nav" data-vd-show="open">links</nav></div></div>`);
  await settled();
  const nav = host.querySelector('#nav');
  click(host.querySelector('#t'));
  await settled();
  assert.equal(nav.hidden, false, 'CONTROL: live before the marker');
  host.querySelector('#region').setAttribute('data-vd-untrusted', '');
  await settled();
  click(host.querySelector('#t'));
  await settled();
  assert.equal(nav.hidden, false, 'after the marker: the toggle no longer reaches it');
  host.remove();
});

test('a shadow root under a marked host activates nothing, including a top-level <a> (whose .host is a string)', async () => {
  const host = mount(`<div id="region" data-vd-untrusted><div id="h1"></div></div><div id="h2"></div>`);
  const fill = (hostEl) => {
    const root = hostEl.attachShadow({ mode: 'open' });
    root.innerHTML = `<a href="http://example.com/" data-vd-state="{ n: 'ON' }" data-vd-text="n">off</a>`;
    activate(root);
    return root;
  };
  const marked = fill(host.querySelector('#h1'));
  const free = fill(host.querySelector('#h2'));
  await settled();
  assert.equal(free.querySelector('a').textContent, 'ON', 'CONTROL: the unmarked host\'s shadow content activated');
  assert.equal(marked.querySelector('a').textContent, 'off', 'the marked host\'s shadow content did not');
  host.remove();
});

test('the climb crosses two shadow boundaries: a host inside the shadow root of a host under a marker is refused', async () => {
  const host = mount(`<div id="region" data-vd-untrusted><div id="o1"></div></div><div id="o2"></div>`);
  const nest = (outerEl) => {
    const outer = outerEl.attachShadow({ mode: 'open' });
    outer.innerHTML = '<p><span id="inner"></span></p>';
    const inner = outer.querySelector('#inner').attachShadow({ mode: 'open' });
    inner.innerHTML = `<b data-vd-state="{ n: 'ON' }" data-vd-text="n">off</b>`;
    activate(inner);
    return inner;
  };
  const marked = nest(host.querySelector('#o1'));
  const free = nest(host.querySelector('#o2'));
  await settled();
  assert.equal(free.querySelector('b').textContent, 'ON', 'CONTROL: two hosts deep, unmarked, activated');
  assert.equal(marked.querySelector('b').textContent, 'off', 'two hosts deep under the marker: not activated');
  host.remove();
});

test('renderDirectives writes nothing under the marker; it writes outside it', () => {
  /** A detached shell, never on the page, so the client engine never activates it: only the server pass can write. */
  const shell = doc.createElement('div');
  shell.innerHTML = `
    <div data-vd-state="{ n: 'ON' }"><span id="out" data-vd-text="n">off</span></div>
    <div data-vd-untrusted><div data-vd-state="{ n: 'ON' }"><span id="in" data-vd-text="n">off</span></div></div>`;
  renderDirectives(shell);
  assert.equal(shell.querySelector('#out').textContent, 'ON', 'CONTROL: the server pass wrote the unmarked text');
  assert.equal(shell.querySelector('#in').textContent, 'off', 'and left the marked one');
});
