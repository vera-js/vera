/**
 * An element passed to `activate` in a tree nobody activated: what leaves it stops, though it is still on the page and under
 * the same root, and starts again when it is back. The real-engine twin, with both step orders, is
 * `tests/browser/directives-element-root.test.js`.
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

const { wireDirectives, activate, deactivate, settled } = await load('directives');
const doc = dom.window.document;
const log = [];
wireDirectives([
  {
    name: 'probe',
    value: 'literal',
    setup: (el) => {
      const line = `${el.id}=${el.getAttribute('data-vd-probe')}`;
      log.push(`+${line}`);
      return () => log.push(`-${line}`);
    },
  },
]);
const probe = (id) => {
  const el = doc.createElement('p');
  el.id = id;
  el.setAttribute('data-vd-probe', '1');
  return el;
};
/** Two activated boxes, a place nothing serves, and `x`, live in the first; `tree` is a shadow root nobody activated. */
const start = async (tree = doc.body.appendChild(doc.createElement('div')).attachShadow({ mode: 'open' })) => {
  const [A, B, out] = Array.from({ length: 3 }, () => tree.appendChild(doc.createElement('div')));
  const x = A.appendChild(probe('x'));
  activate(A);
  activate(B);
  await settled();
  assert.equal(log.at(-1), '+x=1', 'CONTROL: set up in the box');
  log.length = 0;
  return { A, B, out, x };
};

test('moved out it stops, moved back it starts, and removed after it left it is not stopped twice', async () => {
  const { A, out, x } = await start();
  out.append(x);
  await settled();
  assert.deepEqual(log, ['-x=1']);
  A.append(x);
  await settled();
  assert.deepEqual(log, ['-x=1', '+x=1']);
  out.append(x);
  await settled();
  x.remove();
  await settled();
  assert.deepEqual(log, ['-x=1', '+x=1', '-x=1']);
});

test('moved within the box, or out and back in one task, it keeps running', async () => {
  const { A, out, x } = await start();
  A.append(doc.createElement('i'), x);
  await settled();
  out.append(x);
  A.append(x);
  await settled();
  assert.deepEqual(log, []);
});

test('a value written or an element added, then moved out in the same task: nothing is set up outside', async () => {
  const { A, out, x } = await start();
  const y = A.appendChild(probe('y'));
  x.setAttribute('data-vd-probe', '2');
  out.append(x, y);
  await settled();
  assert.deepEqual(log, ['-x=1']);
});

test('moved to another activated element it keeps running, and with a new value it is rebuilt there once', async () => {
  const { A, B, x } = await start();
  B.append(x);
  await settled();
  assert.deepEqual(log, []);
  x.setAttribute('data-vd-probe', '2');
  A.append(x);
  await settled();
  assert.deepEqual(log, ['-x=1', '+x=2']);
});

test('an activated element inside what moved out keeps its own running, until it is deactivated', async () => {
  const { A, out } = await start();
  const wrap = A.appendChild(doc.createElement('div'));
  const inner = wrap.appendChild(doc.createElement('div'));
  wrap.append(probe('z'));
  inner.append(probe('y'));
  await settled();
  activate(inner);
  log.length = 0;
  out.append(wrap);
  await settled();
  assert.deepEqual(log, ['-z=1']);
  deactivate(inner);
  assert.deepEqual(log, ['-z=1', '-y=1']);
});

test('CONTROL: in the document, which is active from the start, the same move restarts nothing', async () => {
  const { out, x } = await start(doc.body);
  out.append(x);
  await settled();
  assert.deepEqual(log, []);
});
