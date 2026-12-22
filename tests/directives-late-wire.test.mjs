/**
 * A directive wired after its root is active. The root's observer filters on exact attribute names, so a name added later
 * has to widen it: once a `wireDirectives` call, for every live root, and without losing the records already queued.
 * The real-engine twin is `tests/browser/directives-late-wire.test.js`.
 *
 * Standalone, as `directives.test.mjs` is: it imports nothing but the directives bundle.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet'])
  globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

/** Every `observe` the engine makes, and every `disconnect`. */
const calls = [];
for (const name of ['observe', 'disconnect']) {
  const native = dom.window.MutationObserver.prototype[name];
  dom.window.MutationObserver.prototype[name] = function (...args) {
    calls.push(name);
    return native.apply(this, args);
  };
}
const { wireDirectives, activate, settled, untrusted } = await load('directives');
const doc = dom.window.document;

const log = [];
const follow = (name) => ({
  name,
  value: 'literal',
  setup: (el) => {
    const value = el.getAttribute(`data-vd-${name}`);
    log.push(`${name}=${value}`);
    return () => log.push(`${name}=${value} off`);
  },
});
const add = (name) => {
  const el = doc.createElement('p');
  el.setAttribute(`data-vd-${name}`, '1');
  doc.body.append(el);
  return el;
};

test('wired before any root is observed: the boot observes the document once, and a connector and a list count as one', async () => {
  wireDirectives([follow('early'), follow('second'), follow('third')]);
  await settled();
  assert.deepEqual(calls, ['observe']);
});

test('wired after activation: a new value rebuilds it, and its removal tears it down', async () => {
  wireDirectives(follow('late'));
  const el = add('late');
  await settled();
  assert.deepEqual(log, ['late=1'], 'CONTROL: set up when it is added');
  el.setAttribute('data-vd-late', '2');
  await settled();
  assert.deepEqual(log, ['late=1', 'late=1 off', 'late=2']);
  el.removeAttribute('data-vd-late');
  await settled();
  assert.deepEqual(log.slice(3), ['late=2 off']);
});

test('an element already on the page is not started by the wire; the next write of its attribute starts it', async () => {
  const el = add('waits');
  await settled();
  log.length = 0;
  wireDirectives(follow('waits'));
  await settled();
  assert.deepEqual(log, []);
  el.setAttribute('data-vd-waits', '2');
  await settled();
  assert.deepEqual(log, ['waits=2']);
});

test('one call re-observes each live root once, however many names it adds, and never disconnects', () => {
  activate(doc.body.appendChild(doc.createElement('div')).attachShadow({ mode: 'open' }));
  calls.length = 0;
  wireDirectives([follow('a'), follow('b'), untrusted, follow('c')]);
  assert.deepEqual(calls, ['observe', 'observe'], 'the document and the shadow root');
});

test('changes made in the task that wires a pack are kept: a value, an addition and a removal', async () => {
  const [written, leaves] = [add('early'), add('early')];
  await settled();
  log.length = 0;
  written.setAttribute('data-vd-early', '2');
  leaves.remove();
  add('early');
  wireDirectives([follow('same-task'), untrusted]);
  await settled();
  assert.deepEqual([...log].sort(), ['early=1', 'early=1 off', 'early=1 off', 'early=2']);
});
