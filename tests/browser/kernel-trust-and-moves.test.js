/**
 * **The kernel's trust rule holds where jsdom is not the oracle**: trust given before the first wire, a trusted node
 * inside a waiting subtree that moves, a shadow root trusted while its host is detached, and moves into shadow roots (one under a marked host, which the kernel never
 * observes, and one attached after its host was walked, which nobody observes yet). The jsdom fuzz
 * (`tests/directives-kernel-status-fuzz.test.mjs`) covers the rule broadly; this file is the same cases in real
 * engines.
 *
 * Each case takes its own kernel instance (a query on the bundle URL) and its own directive name: strict mode is
 * one-way, so a strict case and a lax one cannot share a kernel. A fresh instance on a page that already has one raises
 * the development `kernel-twice` warning by design; it is kept off the console here.
 */
import { expect } from '@esm-bundle/chai';
import { until } from './until.js';

const KERNEL = '../../packages/directives/dist/development/vera-directives-kernel.js';

let count = 0;
const fresh = async () => {
  const key = `tm${++count}`;
  const warn = console.warn;
  console.warn = () => {};
  let kernel;
  try {
    kernel = await import(`${KERNEL}?trust-and-moves-${key}`);
  } finally {
    console.warn = warn;
  }
  const on = new Set();
  return { kernel, on, attr: `data-vd-${key}`, directive: { name: key, init(el) { on.add(el); return { destroy() { on.delete(el); } }; } } };
};

let host;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
afterEach(() => { host.remove(); });

describe('the kernel trust rule in a real engine', () => {
  it('STRICT: a node trusted before the first wire activates at boot, under ancestors that are not trusted', async () => {
    const { kernel, on, attr, directive } = await fresh();
    host.innerHTML = `<div><div id="t" ${attr}><div id="u" ${attr}></div></div><div id="w" ${attr}></div></div>`;
    kernel.strict();
    kernel.trust(host.querySelector('#t'));
    kernel.wireDirectives(directive);
    await until(() => on.has(host.querySelector('#t')) && on.has(host.querySelector('#u')), 'the trusted node and its child to activate', 2000);
    expect(on.has(host.querySelector('#w')), 'CONTROL: an untrusted sibling stays off in strict mode').to.equal(false);
  });

  it('STRICT: moving a waiting subtree does not stop a trusted node inside it', async () => {
    const { kernel, on, attr, directive } = await fresh();
    host.innerHTML = `<div id="p"><div id="t" ${attr}></div><div id="w" ${attr}></div></div><div id="q"></div><div id="r"></div>`;
    kernel.strict();
    kernel.wireDirectives(directive);
    const t = host.querySelector('#t');
    kernel.trust(t);
    /** A trusted, empty region for the sentinel below: trusting it now activates nothing. */
    kernel.trust(host.querySelector('#r'));
    await until(() => on.has(t), 'CONTROL: trusting after boot activates', 2000);
    host.querySelector('#q').appendChild(host.querySelector('#p'));
    /** Inserted AFTER the move into the trusted region, the sentinel activates through the same observer's records, so
     *  once it is live the move's records have been handled. */
    const sentinel = document.createElement('div');
    sentinel.setAttribute(attr, '');
    host.querySelector('#r').appendChild(sentinel);
    await until(() => on.has(sentinel), 'the sentinel inserted after the move to activate', 2000);
    expect(on.has(t), 'a trusted node inside a moved waiting subtree is still allowed, and must keep running').to.equal(true);
    expect(on.has(host.querySelector('#w')), 'CONTROL: the untrusted sibling stays off').to.equal(false);
  });

  it('STRICT: a component trusting its shadow root while detached activates that root when it is inserted, not before', async () => {
    const { kernel, on, attr, directive } = await fresh();
    host.innerHTML = `<div id="w" ${attr}></div>`;
    kernel.strict();
    kernel.wireDirectives(directive);
    const component = document.createElement('div');
    const inside = document.createElement('div');
    inside.setAttribute(attr, '');
    component.attachShadow({ mode: 'open' }).appendChild(inside);
    kernel.trust(component.shadowRoot);
    /** A sentinel trusted and inserted after the trust() call: once it is live, the kernel has had its chance to act. */
    const r = host.appendChild(document.createElement('div'));
    kernel.trust(r);
    const sentinel = document.createElement('div');
    sentinel.setAttribute(attr, '');
    r.appendChild(sentinel);
    await until(() => on.has(sentinel), 'the sentinel inserted after the detached trust to activate', 2000);
    expect(on.has(inside), 'content of a trusted root that is not on the page must not run').to.equal(false);
    host.appendChild(component);
    await until(() => on.has(inside), 'the trusted root\'s content to activate once its host is inserted', 2000);
    expect(on.has(host.querySelector('#w')), 'CONTROL: an untrusted sibling stays off in strict mode').to.equal(false);
  });

  it('a live element moved into the shadow root of a marked host stops', async () => {
    const { kernel, on, attr, directive } = await fresh();
    host.innerHTML = `<div id="e" ${attr}></div><div id="c" ${attr}></div><div id="m" data-vd-untrusted><div id="light"></div></div>`;
    const shadow = host.querySelector('#m').attachShadow({ mode: 'open' });
    kernel.wireDirectives(directive);
    const e = host.querySelector('#e');
    const c = host.querySelector('#c');
    await until(() => on.has(e) && on.has(c), 'CONTROL: both elements live before the moves', 2000);
    host.querySelector('#light').appendChild(c);
    await until(() => !on.has(c), 'CONTROL: a move into the marked LIGHT subtree to stop', 2000);
    shadow.appendChild(e);
    await until(() => !on.has(e), 'the element moved into the marked host\'s shadow root to stop', 2000);
  });

  it('a root attached after its host was walked is observed once an element moves into it', async () => {
    const { kernel, on, attr, directive } = await fresh();
    host.innerHTML = `<div id="e" ${attr}></div><div id="h"></div>`;
    kernel.wireDirectives(directive);
    const e = host.querySelector('#e');
    await until(() => on.has(e), 'CONTROL: the element is live before the move', 2000);
    const late = host.querySelector('#h').attachShadow({ mode: 'open' });
    late.appendChild(e);
    /** The document's observer delivers the move's record before this sentinel's: once it is live, the move is handled. */
    const sentinel = document.createElement('div');
    sentinel.setAttribute(attr, '');
    host.appendChild(sentinel);
    await until(() => on.has(sentinel), 'the sentinel inserted after the move to activate', 2000);
    expect(on.has(e), 'the moved element is allowed where it went, and keeps running').to.equal(true);
    const after = document.createElement('div');
    after.setAttribute(attr, '');
    late.appendChild(after);
    await until(() => on.has(after), 'an element inserted into the late root after the move to activate (the root must now be observed)', 2000);
  });
});
