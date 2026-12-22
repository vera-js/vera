/**
 * A directive moves with its element: set up under one root and moved to another (the document and a shadow root,
 * two shadow roots, another document), it is torn down and set up again there, once; moved within its own tree (a
 * keyed reorder, a wrapper), it is left running. A probe directive logs each setup with the root it ran under and
 * each teardown, so every row reads the exact sequence.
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

const { wireDirectives, activate, settled } = await load('directives');
const doc = dom.window.document;

/** Names each root a row uses, so the log reads `setup a in A`. */
const names = new Map([[doc, 'document']]);
const log = [];
wireDirectives([
  {
    name: 'probe',
    value: 'literal',
    setup: (el) => {
      log.push(`setup ${el.id} in ${names.get(el.getRootNode()) ?? '?'}`);
      return () => log.push(`teardown ${el.id}`);
    },
  },
  /** Its teardown takes its own attribute off. */
  { name: 'leaves', value: 'literal', setup: (el) => { log.push('setup-leaves'); return () => el.removeAttribute('data-vd-leaves'); } },
  /** Sorts before `probe` on one element (a lower priority runs first). */
  {
    name: 'early',
    value: 'literal',
    priority: 10,
    setup: (el) => {
      log.push(`setup-early ${el.id} in ${names.get(el.getRootNode()) ?? '?'}`);
      return () => log.push(`teardown-early ${el.id}`);
    },
  },
]);

const shadow = (name, activated = true) => {
  const host = doc.createElement('div');
  doc.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  names.set(root, name);
  if (activated) activate(root);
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
  await settled();
  log.length = 0;
};

test('document to a shadow root: torn down, then set up in the shadow root, once', async () => {
  await fresh();
  const a = probe('a');
  doc.body.append(a);
  await settled();
  assert.deepEqual(log, ['setup a in document'], 'CONTROL: set up in the document');
  const root = shadow('S');
  root.append(a);
  await settled();
  assert.deepEqual(log, ['setup a in document', 'teardown a', 'setup a in S']);
});

test('a shadow root to the document: torn down, then set up in the document, once', async () => {
  await fresh();
  const root = shadow('S');
  const a = probe('a');
  root.append(a);
  await settled();
  doc.body.append(a);
  await settled();
  assert.deepEqual(log, ['setup a in S', 'teardown a', 'setup a in document']);
});

test('shadow root A to shadow root B: torn down, then set up in B, once', async () => {
  await fresh();
  const [rootA, rootB] = [shadow('A'), shadow('B')];
  const a = probe('a');
  rootA.append(a);
  await settled();
  rootB.append(a);
  await settled();
  assert.deepEqual(log, ['setup a in A', 'teardown a', 'setup a in B']);
});

test('adopted into another document (an iframe the engine serves): torn down, then set up there, once', async () => {
  await fresh();
  const frame = doc.createElement('iframe');
  doc.body.append(frame);
  const other = frame.contentDocument;
  names.set(other, 'iframe');
  activate(other);
  const a = probe('a');
  doc.body.append(a);
  await settled();
  other.body.append(other.adoptNode(a));
  await settled();
  assert.deepEqual(log, ['setup a in document', 'teardown a', 'setup a in iframe']);
});

test('moved into a shadow root the engine does not serve: torn down, and set up only once that root is activated', async () => {
  await fresh();
  const root = shadow('U', false);
  const a = probe('a');
  doc.body.append(a);
  await settled();
  root.append(a);
  await settled();
  assert.deepEqual(log, ['setup a in document', 'teardown a'], 'nothing runs against a tree it left');
  activate(root);
  await settled();
  assert.deepEqual(log, ['setup a in document', 'teardown a', 'setup a in U']);
});

test('a parent and child moved together: both torn down, parent first as on removal, before either is set up', async () => {
  await fresh();
  const parent = probe('parent');
  parent.append(probe('child'));
  doc.body.append(parent);
  await settled();
  const root = shadow('S');
  root.append(parent);
  await settled();
  assert.deepEqual(log, ['setup parent in document', 'setup child in document', 'teardown parent', 'teardown child', 'setup parent in S', 'setup child in S']);
});

test('CONTROL: a move within one tree (a keyed reorder, a new wrapper) restarts nothing', async () => {
  await fresh();
  const [a, b] = [probe('a'), probe('b')];
  doc.body.append(a, b);
  const root = shadow('S');
  const [c, d] = [probe('c'), probe('d')];
  root.append(c, d);
  await settled();
  log.length = 0;
  doc.body.insertBefore(b, a);
  const wrapper = doc.createElement('section');
  doc.body.append(wrapper);
  wrapper.append(a);
  root.insertBefore(d, c);
  await settled();
  assert.deepEqual(log, [], 'no teardown, no setup');
});

/** The kernel leaves this one running (`directives-kernel-move.test.mjs`, KNOWN): the engine reads each instance's home. */
test('moved to another tree while its old parent is detached in the same batch: torn down and set up there, once', async () => {
  await fresh();
  const wrapper = doc.createElement('section');
  const a = probe('a');
  wrapper.append(a);
  doc.body.append(wrapper);
  const root = shadow('S');
  await settled();
  log.length = 0;
  root.append(a);
  wrapper.remove();
  await settled();
  assert.deepEqual(log, ['teardown a', 'setup a in S']);
});

/** One element's own lines, in order: what a row asserts when two elements' lines may interleave either way. */
const own = (id) => log.filter((line) => line.endsWith(` ${id}`) || line.includes(` ${id} in `));

test('a same-tree re-add in one task (removed, then appended) restarts nothing; a cross-tree move beside it restarts once', async () => {
  await fresh();
  const [a, b] = [probe('a'), probe('b')];
  doc.body.append(a, b);
  const root = shadow('S');
  await settled();
  log.length = 0;
  a.remove();
  doc.body.append(a);
  root.append(b);
  await settled();
  assert.deepEqual(own('a'), [], 'no teardown, no setup');
  assert.deepEqual(own('b'), ['teardown b', 'setup b in S'], 'CONTROL: the cross-tree move reads one of each');
});

/**
 * Observers run in the order they were made, so which record of a move comes first depends on which root was served
 * first. Arriving in the OLDER root, the addition comes first and the walk finds each live descendant set up elsewhere
 * (the path `activateDirective` checks); arriving in the newer one, the removal comes first and rehomes the subtree.
 */
for (const [title, from, to] of [
  ['arriving in the older root (the addition first)', 'B', 'A'],
  ['arriving in the newer root (the removal first)', 'A', 'B'],
]) {
  test(`a moved subtree whose top carries no directive, ${title}: each descendant torn down once before it is set up once`, async () => {
    await fresh();
    const roots = { A: shadow('A'), B: shadow('B') };
    const top = doc.createElement('section');
    top.append(probe('x'), probe('y'));
    roots[from].append(top);
    await settled();
    log.length = 0;
    roots[to].append(top);
    await settled();
    assert.deepEqual(own('x'), ['teardown x', `setup x in ${to}`]);
    assert.deepEqual(own('y'), ['teardown y', `setup y in ${to}`]);
    assert.equal(log.length, 4, 'nothing else ran');
  });
}

test('one task moving nodes out of two roots, both ways: each is detected, torn down once and set up once where it arrived', async () => {
  await fresh();
  const [s1, s2] = [shadow('S1'), shadow('S2')];
  const [a, b, c] = [probe('a'), probe('b'), probe('c')];
  doc.body.append(a, b);
  s1.append(c);
  await settled();
  log.length = 0;
  s1.append(a);
  s2.append(b);
  doc.body.append(c);
  await settled();
  assert.deepEqual(own('a'), ['teardown a', 'setup a in S1']);
  assert.deepEqual(own('b'), ['teardown b', 'setup b in S2']);
  assert.deepEqual(own('c'), ['teardown c', 'setup c in document']);
  assert.equal(log.length, 6, 'nothing else ran');
});

/**
 * A directive added in the same task as a move, sorting first, is set up under the new root before the walk reaches the
 * moved live one; the rehome that follows tears down only what was set up elsewhere. Torn down per element, the new one
 * went with the old one. Its own attribute record is the old root's, which leaves an element in another root alone.
 */
test('a new directive sorting first, added in the task that moves a live one: the rehome tears down only the moved one', async () => {
  await fresh();
  const [rootA, rootB] = [shadow('A'), shadow('B')];
  const e = probe('e');
  rootB.append(e);
  await settled();
  log.length = 0;
  e.setAttribute('data-vd-early', '');
  rootA.append(e);
  await settled();
  assert.deepEqual(log, ['setup-early e in A', 'teardown e', 'setup e in A']);
});

/**
 * A reorder inside a parent and a move of that parent (or of what holds it) in ONE task: when the records are read, the
 * reordered child is still in the parent its record names, so only the moved node's own record says the root changed.
 * Read arriving in a newer root (the reorder's records come first) and in an older one (the arrival's come first).
 */
const tree = (parts) => {
  const [holder, parent] = [doc.createElement('section'), doc.createElement('div')];
  parent.append(probe('x'), probe('y'));
  holder.append(parent);
  return { ...parts, holder, parent, reorder: () => parent.insertBefore(parent.lastElementChild, parent.firstElementChild) };
};
for (const [arrival, from, to] of [
  ['a newer root', 'A', 'B'],
  ['an older root', 'B', 'A'],
])
  for (const moved of ['parent', 'holder'])
    for (const first of ['the reorder', 'the move'])
      test(`a child reordered in a parent whose ${moved === 'parent' ? 'own' : "holder's"} move to ${arrival} shares the task, ${first} first: each torn down once, then set up once there`, async () => {
        await fresh();
        const t = tree({ A: shadow('A'), B: shadow('B') });
        t[from].append(t.holder);
        await settled();
        assert.deepEqual(log, [`setup x in ${from}`, `setup y in ${from}`], 'CONTROL: both set up where they started');
        log.length = 0;
        const steps = [t.reorder, () => t[to].append(t[moved])];
        for (const step of first === 'the reorder' ? steps : steps.toReversed()) step();
        await settled();
        assert.equal(t.parent.firstElementChild.id, 'y', 'CONTROL: the reorder happened');
        assert.deepEqual(own('x'), ['teardown x', `setup x in ${to}`]);
        assert.deepEqual(own('y'), ['teardown y', `setup y in ${to}`]);
        assert.equal(log.length, 4, 'nothing else ran');
      });

for (const first of ['the reorder', 'the move'])
  test(`a child reordered in a parent that moves to a root the engine does not serve, ${first} first: each torn down once, none set up`, async () => {
    await fresh();
    const t = tree({ A: shadow('A'), U: shadow('U', false) });
    t.A.append(t.holder);
    await settled();
    log.length = 0;
    const steps = [t.reorder, () => t.U.append(t.parent)];
    for (const step of first === 'the reorder' ? steps : steps.toReversed()) step();
    await settled();
    assert.deepEqual([...log].sort(), ['teardown x', 'teardown y']);
  });

for (const [through, home, away] of [
  ['a newer root', 'A', 'B'],
  ['an older root', 'B', 'A'],
])
  test(`a node that leaves for ${through} and comes back to its parent in one task restarts nothing`, async () => {
    await fresh();
    const t = tree({ A: shadow('A'), B: shadow('B') });
    t[home].append(t.holder);
    await settled();
    log.length = 0;
    const x = t.parent.firstElementChild;
    t[away].append(x);
    t.parent.append(x);
    await settled();
    assert.equal(t.parent.lastElementChild, x, 'CONTROL: it came back, to the other end');
    assert.deepEqual(log, [], 'no teardown, no setup');
  });

/**
 * A record is read after its task: an element written or added under this root may have left it by then, and what is set
 * up there has no observer to tear it down. The real-engine twin, both step orders, is `tests/browser/directives-own-root.test.js`
 * (jsdom delivers no record for a change made under a moved parent after the move).
 */
test('a value written, then a move to a root the engine does not serve, or a removal: torn down, not set up', async () => {
  await fresh();
  const [A, U] = [shadow('A'), shadow('U', false)];
  const [a, b, c] = [probe('a'), probe('b'), probe('c')];
  A.append(a, b, c);
  await settled();
  log.length = 0;
  for (const el of [a, b, c]) el.setAttribute('data-vd-probe', 'new');
  U.append(a);
  b.remove();
  await settled();
  assert.deepEqual(own('a'), ['teardown a']);
  assert.deepEqual(own('b'), ['teardown b']);
  assert.deepEqual(own('c'), ['teardown c', 'setup c in A'], 'CONTROL: the one that stayed is rebuilt');
});

test('added, then moved to a root the engine does not serve, or removed, in one task: never set up', async () => {
  await fresh();
  const [A, B, U] = [shadow('A'), shadow('B'), shadow('U', false)];
  const [a, b, c, d] = [probe('a'), probe('b'), probe('c'), probe('d')];
  A.append(a, b, c, d);
  U.append(a);
  b.remove();
  B.append(c);
  await settled();
  assert.deepEqual([...log].sort(), ['setup c in B', 'setup d in A'], 'the served root sets its own up, once; the one that stayed is set up');
});

test('a detached container can be activated: what is added or written in it is set up, and torn down when it leaves', async () => {
  await fresh();
  const box = doc.createElement('div');
  names.set(box, 'box');
  box.append(probe('a'));
  activate(box);
  assert.deepEqual(log, ['setup a in box']);
  const b = probe('b');
  box.append(b);
  await settled();
  b.setAttribute('data-vd-probe', 'new');
  await settled();
  b.remove();
  await settled();
  assert.deepEqual(own('b'), ['setup b in box', 'teardown b', 'setup b in box', 'teardown b']);
});

test('a directive whose teardown removes its own attribute is not set up again by the write that tore it down', async () => {
  await fresh();
  const ups = () => log.filter((line) => line === 'setup-leaves').length;
  const el = doc.createElement('p');
  el.setAttribute('data-vd-leaves', '1');
  doc.body.append(el);
  await settled();
  assert.equal(ups(), 1, 'CONTROL: set up once');
  el.setAttribute('data-vd-leaves', '2');
  await settled();
  assert.equal(el.hasAttribute('data-vd-leaves'), false, 'CONTROL: the teardown ran');
  assert.equal(ups(), 1);
});

/** The instance keeps the root it was set up under, and a container that is itself moved takes its own observer along. */
test('a container activated while detached, then put in a root nothing else serves, and moved again: writes in it still rebuild', async () => {
  await fresh();
  const [U, V] = [shadow('U', false), shadow('V', false)];
  const box = doc.createElement('div');
  names.set(box, 'box');
  const a = probe('a');
  box.append(a);
  activate(box);
  assert.deepEqual(log, ['setup a in box'], 'CONTROL: set up while detached');
  for (const [root, name] of [[U, 'U'], [V, 'V']]) {
    root.append(box);
    await settled();
    log.length = 0;
    a.setAttribute('data-vd-probe', name);
    await settled();
    assert.deepEqual(log, ['teardown a', `setup a in ${name}`], 'a write');
    a.removeAttribute('data-vd-probe');
    await settled();
    assert.deepEqual(log.slice(2), ['teardown a'], 'the value removed');
    a.setAttribute('data-vd-probe', '');
    await settled();
    assert.deepEqual(log.slice(3), [`setup a in ${name}`], 'and set again');
  }
});
