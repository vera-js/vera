/**
 * The kernel (`@verajs/directives/core`): a directive moves with its element, as in the engine
 * (`directives-move.test.mjs`). Moved to another tree (the document and a shadow root, two shadow roots, another
 * document the kernel observes), it is torn down and set up again there, once; moved within its own tree, it keeps
 * running. A probe directive logs each `init` with the root it ran under and each `destroy`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'ShadowRoot', 'CSSStyleSheet'])
  globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { observe, wireDirectives } = await load('directives/core');
const doc = dom.window.document;

/** The kernel delivers through MutationObserver, so every assertion waits for the checkpoint. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
const names = new Map([[doc, 'document']]);
const log = [];
wireDirectives({
  name: 'probe',
  init: (el) => {
    log.push(`setup ${el.id} in ${names.get(el.getRootNode()) ?? '?'}`);
    return { destroy: () => log.push(`teardown ${el.id}`) };
  },
});

/** A shadow root under a host in the document: the kernel watches it from its host's walk. */
const shadow = async (name) => {
  const host = doc.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  names.set(root, name);
  doc.body.append(host);
  await settle();
  return root;
};
const probe = (id) => {
  const el = doc.createElement('p');
  el.id = id;
  el.setAttribute('data-vd-probe', '');
  return el;
};
const fresh = async () => {
  doc.body.replaceChildren();
  await settle();
  log.length = 0;
};

test('document to a shadow root: torn down, then set up in the shadow root, once', async () => {
  await fresh();
  const a = probe('a');
  doc.body.append(a);
  const root = await shadow('S');
  assert.deepEqual(log, ['setup a in document'], 'CONTROL: set up in the document');
  root.append(a);
  await settle();
  assert.deepEqual(log, ['setup a in document', 'teardown a', 'setup a in S']);
});

test('a shadow root to the document: torn down, then set up in the document, once', async () => {
  await fresh();
  const root = await shadow('S');
  const a = probe('a');
  root.append(a);
  await settle();
  doc.body.append(a);
  await settle();
  assert.deepEqual(log, ['setup a in S', 'teardown a', 'setup a in document']);
});

test('shadow root A to shadow root B: torn down, then set up in B, once', async () => {
  await fresh();
  const rootA = await shadow('A');
  const rootB = await shadow('B');
  const a = probe('a');
  rootA.append(a);
  await settle();
  rootB.append(a);
  await settle();
  assert.deepEqual(log, ['setup a in A', 'teardown a', 'setup a in B']);
});

test('adopted into another document the kernel observes: torn down, then set up there, once', async () => {
  await fresh();
  const frame = doc.createElement('iframe');
  doc.body.append(frame);
  const other = frame.contentDocument;
  names.set(other, 'iframe');
  observe(other);
  const a = probe('a');
  doc.body.append(a);
  await settle();
  other.body.append(other.adoptNode(a));
  await settle();
  assert.deepEqual(log, ['setup a in document', 'teardown a', 'setup a in iframe']);
});

test('a parent and child moved together: both torn down, parent first, before either is set up', async () => {
  await fresh();
  const parent = probe('parent');
  parent.append(probe('child'));
  doc.body.append(parent);
  const root = await shadow('S');
  root.append(parent);
  await settle();
  assert.deepEqual(log, ['setup parent in document', 'setup child in document', 'teardown parent', 'teardown child', 'setup parent in S', 'setup child in S']);
});

test('CONTROL: a move within one tree (a keyed reorder, a new wrapper) restarts nothing', async () => {
  await fresh();
  const [a, b] = [probe('a'), probe('b')];
  doc.body.append(a, b);
  const root = await shadow('S');
  const [c, d] = [probe('c'), probe('d')];
  root.append(c, d);
  await settle();
  log.length = 0;
  doc.body.insertBefore(b, a);
  const wrapper = doc.createElement('section');
  doc.body.append(wrapper);
  wrapper.append(a);
  root.insertBefore(d, c);
  await settle();
  assert.deepEqual(log, [], 'no teardown, no setup');
});

/**
 * KNOWN BEHAVIOR, pinned so a change to it is deliberate: the kernel tells a cross-tree move by the old parent's root,
 * and a parent detached in the same batch names no tree, so the moved directive is left running as it was. The engine
 * keeps each instance's home and restarts here (`directives-move.test.mjs`, the same row). A future fix flips this row.
 */
test('KNOWN: moved to another tree while its old parent is detached in the same batch, the kernel leaves it running', async () => {
  await fresh();
  const wrapper = doc.createElement('section');
  const a = probe('a');
  wrapper.append(a);
  doc.body.append(wrapper);
  const root = await shadow('S');
  log.length = 0;
  root.append(a);
  wrapper.remove();
  await settle();
  assert.deepEqual(log, [], 'no teardown, no setup: the old parent names no tree');
});

/** One element's own lines, in order. */
const ownLines = (id) => log.filter((line) => line === `teardown ${id}` || line.startsWith(`setup ${id} in `));

/**
 * The reordered child's own record names a parent that moved with it (same root), so it restarts nothing; the parent's
 * removal record carries the whole subtree across. Each element restarts exactly once, under the new root.
 */
test('a child reordered under its parent in the task that moves the parent to a shadow root: each restarts once there', async () => {
  await fresh();
  const p = probe('p');
  const [first, second] = [probe('first'), probe('second')];
  p.append(first, second);
  doc.body.append(p);
  const root = await shadow('S');
  log.length = 0;
  p.insertBefore(second, first);
  root.append(p);
  await settle();
  for (const id of ['p', 'first', 'second']) assert.deepEqual(ownLines(id), [`teardown ${id}`, `setup ${id} in S`], id);
  assert.equal(log.length, 6, 'nothing else ran');
});
