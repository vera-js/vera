/**
 * THE DIRECTIVE KERNEL — find, wire, watch, rebuild, tear down, and nothing else.
 *
 * **Everything here ran as a throwaway script first, and that was not good enough.** The kernel had
 * no bundle entry, so no suite could reach it, and four findings landed on it backed only by probe
 * output pasted into commit messages. A probe proves a thing once; a test proves it every time, and
 * against BOTH builds — which matters more here than usual, because two of these behaviors were
 * DIFFERENT in production before they were fixed: the whole point is that `__DEV__` folds the prose
 * away and must not fold the behavior with it.
 *
 * `tests/dist.mjs` resolves the artifact, so `npm test` and `npm run test:prod` both run this file
 * against the bundle they are for.
 *
 * **A CALLBACK THAT DOES NOTHING IS NOT A CALLBACK — prefer a side-effecting stub.** Every teardown
 * case here once used a `destroy` that only appended to a log, and that is why none of them caught
 * the live-`HTMLCollection` walk: a `destroy` which touches nothing exercises the walk without
 * exercising what the walk has to SURVIVE. The defect needed a directive removing a sibling, which
 * is an ordinary thing for a directive to do.
 *
 * It generalizes past that one bug. An `init` that never touches the DOM, a reporter that only
 * records, a loader hook that returns immediately — each makes the surrounding machinery look
 * correct precisely because the callback does not do a real callback's work. When a case here needs
 * a stub, give it the side effect a real implementation would have.
 *
 * **AND ON SIZE, because this file's history keeps proving it: at this scale gzip already compresses
 * repetition, so a consolidation must be argued on CORRECTNESS and defended on bytes, never the
 * reverse.** Measured four times now — the cross-bundle collapse, the `anchorElement` share, the
 * reader collapse, and this file's own de-duplication, which cost +19 gz while removing 44 raw.
 * Five copies of a prefix and two near-identical loops are exactly what a compressor is good at;
 * replacing them with parameterized helpers adds unique tokens that compress worse. Estimating from
 * a hand-edited minified bundle misses this entirely — only a real build from source measures it.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'ShadowRoot',
  'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { observe, deactivate, wireDirectives, strict, trust } = await load('directives/core');

/** The kernel delivers through MutationObserver, so every assertion waits for the checkpoint. */
const settle = () => new Promise((r) => setTimeout(r, 30));

/** A fresh body, fully settled, with the log cleared AFTER the teardown records have drained. */
const log = [];
const fresh = async () => {
  dom.window.document.body.innerHTML = '';
  await settle();
  log.length = 0;
};

/**
 * Append markup WITHOUT disturbing what is already there.
 *
 * `body.innerHTML += …` is not an append: it re-serializes the body and re-parses it, so every
 * element already on the page is destroyed and rebuilt. A test written with `+=` therefore records a
 * teardown and a second activation it never asked for, and reads as a kernel defect.
 */
const add = (markup) => dom.window.document.body.insertAdjacentHTML('beforeend', markup);

/** Unique names per test: the registry is module-global and a re-used name would leak between them. */
let n = 0;
const uniq = (prefix) => `${prefix}${n++}`;

/** Capture whatever a directive did, so behavior is observed through its effects, not its internals. */
const recorder = (name) => ({
  name,
  init: () => {
    log.push(`init ${name}`);
    return { destroy() { log.push(`destroy ${name}`); } };
  },
});

test('THE CONTROL: the kernel really activates and really tears down', async () => {
  /**
   * Asserted before anything else, because every test below reads a LIST OF EFFECTS — and a kernel
   * that activated nothing would produce an empty list that half of them would accept as success.
   */
  const name = uniq('ctl');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${name}="1"></div>`;
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'an element carrying the attribute activates');
  dom.window.document.body.innerHTML = '';
  await settle();
  assert.deepEqual(log, [`init ${name}`, `destroy ${name}`], 'and removing it tears the directive down');
});

test('WIDENING MUST NOT DISCONNECT: records made before a late wire are not lost', async () => {
  /**
   * **The bug this exists for.** Widening once did `disconnect()` then `observe(...)`, and the spec
   * says `disconnect()` EMPTIES the pending record queue — records are delivered at the microtask
   * checkpoint, so mutations already made in this task are sitting in it. A page that swapped markup
   * and then wired a pack in the SAME TASK therefore lost the removal (no `destroy`, a live
   * directive left on a detached node) and the addition (the element never activated). A route
   * change does exactly this.
   *
   * Late activation does not rescue it: that rescans only names the call NEWLY wired, and the lost
   * name was already registered.
   */
  const name = uniq('wide');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${name}="1"></div>`;
  await settle();
  log.length = 0;

  dom.window.document.body.innerHTML = `<div data-vd-${name}="2"></div>`;
  /** Wired in the same task as the mutation above — the whole point. */
  wireDirectives({ name: uniq('unrelated'), init: () => ({}) });
  await settle();

  assert.deepEqual(log, [`destroy ${name}`, `init ${name}`],
    'the removal and the addition both survive a wire in the same task');
});

test('observe() REFUSES A NON-ROOT IN BOTH BUILDS, and accepts the two real ones', async () => {
  /**
   * `MutationObserver.observe` accepts any Node, so a non-root does not fail on its own: `attach`
   * treats anything that is not a Document as the host and quietly watches THAT ELEMENT'S SUBTREE.
   * It even appears to work — which is why the refusal is behavior rather than a warning. Guarding
   * it behind `__DEV__` made a page inert in development and working-but-wrong in production, and
   * this assertion is what would have caught that: it runs against both builds and cannot pass in
   * one and fail in the other.
   */
  const host = dom.window.document.createElement('div');
  dom.window.document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });

  let observed = 0;
  const Real = dom.window.MutationObserver;
  globalThis.MutationObserver = class extends Real {
    observe(target, options) { observed++; return super.observe(target, options); }
  };
  const quiet = console.error;
  console.error = () => {};
  try {
    for (const bad of [host, undefined, null, 'body', 42]) observe(bad);
    assert.equal(observed, 0, 'no non-root reaches MutationObserver');
    observe(shadow);
    assert.ok(observed > 0, 'a ShadowRoot is accepted — the control that keeps the line above honest');
  } finally {
    console.error = quiet;
    globalThis.MutationObserver = Real;
    deactivate(shadow);
    host.remove();
  }
});

test('A MALFORMED ENTRY IS SKIPPED IN BOTH BUILDS, and its neighbors still wire', async () => {
  /**
   * The promise in the doc — one bad entry does not stop the others — was true in development only
   * while the skip sat behind `__DEV__`; production registered the bad one and threw
   * `undefined is not a function` at the first element. The structural test is behavior now, and
   * only the sentence folds, so this runs identically in both builds.
   */
  const good = uniq('good');
  const also = uniq('also');
  const quiet = console.error;
  console.error = () => {};
  try {
    wireDirectives([recorder(good), null, { name: 'no-init' }, recorder(also)]);
  } finally {
    console.error = quiet;
  }
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${good}="1"></div><div data-vd-${also}="1"></div>`;
  await settle();
  assert.deepEqual(log.sort(), [`init ${also}`, `init ${good}`].sort(),
    'both well-formed directives wired despite two malformed neighbors');
});

test('A NESTED SHADOW ROOT IS TORN DOWN WITH ITS HOST', async () => {
  /**
   * `scan` observes a nested root when it walks into the host, and `roots` is a real `Set` — it has
   * to be, since widening walks every live root and a WeakSet cannot be walked. So without release
   * the Set held every shadow root a page ever removed, with its observer and subtree. Observed
   * here through `destroy`, which is the effect a leak suppresses.
   */
  const name = uniq('nest');
  wireDirectives(recorder(name));
  await fresh();
  const host = dom.window.document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<span data-vd-${name}="1">x</span>`;
  dom.window.document.body.appendChild(host);
  observe(shadow);
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'the shadow content activated');

  host.remove();
  await settle();
  assert.deepEqual(log, [`init ${name}`, `destroy ${name}`],
    'removing the host tore down the directive inside its shadow root');
});

test('deactivate() TEARS DOWN rather than merely unwatching, and is idempotent', async () => {
  /**
   * The old engine's own note is the reason: it once disconnected the observer and forgot the root,
   * which reads as "deactivate" and is not — every interval kept ticking and every listener stayed
   * attached, because a directive's `destroy` is the only thing that knows how to undo its `init`.
   */
  const name = uniq('deact');
  wireDirectives(recorder(name));
  await fresh();
  const host = dom.window.document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<span data-vd-${name}="1">x</span>`;
  dom.window.document.body.appendChild(host);
  observe(shadow);
  await settle();
  log.length = 0;

  deactivate(shadow);
  assert.deepEqual(log, [`destroy ${name}`], 'tears down what it was watching');
  deactivate(shadow);
  assert.deepEqual(log, [`destroy ${name}`], 'a second call is free, not a second teardown');

  /** And a root never observed is a silent no-op — the control against a `deactivate` that just
   *  tears down whatever it is handed. */
  const other = dom.window.document.createElement('div').attachShadow({ mode: 'open' });
  deactivate(other);
  assert.deepEqual(log, [`destroy ${name}`]);
  host.remove();
});

test('A DIRECTIVE WIRED AFTER BOOT ACTIVATES THE MARKUP ALREADY THERE', async () => {
  /**
   * A deliberate divergence from the old engine, where a late wire with no loader activates nothing
   * and every element already in the markup stays permanently inert — which is what an ordinary
   * code-split page doing `import(...).then((m) => wireDirectives([m.thing]))` actually does.
   */
  const name = uniq('late');
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${name}="1"></div>`;
  await settle();
  assert.deepEqual(log, [], 'nothing claims it yet');
  wireDirectives(recorder(name));
  assert.deepEqual(log, [`init ${name}`], 'wiring it late activates the element already on the page');
});

test('SEAMS: a second claim on a name is refused, and a contributed reporter takes over', async () => {
  /**
   * Two layers claiming one seam is a mistake, and picking a winner would be the kernel guessing at
   * an intent nobody expressed — so it is refused BY NAME. The reporter is the one seam the kernel
   * reads itself, and it is late-bound: a seams object handed out BEFORE the reporter arrived must
   * still route through it afterwards, or which diagnostics a page gets depends on wiring order.
   */
  let early;
  wireDirectives((seams) => { early = seams; });
  assert.equal(early._$seams$, true, 'a connector receives the seams');

  const seen = [];
  wireDirectives((seams) => { seams.contribute('report', (element, code) => seen.push(code)); });
  early.report(null, 'through-the-old-seams-object');
  assert.deepEqual(seen, ['through-the-old-seams-object'],
    'the reporter contributed later serves a seams object handed out earlier');

  wireDirectives((seams) => { seams.contribute('report', () => seen.push('second')); });
  assert.deepEqual(seen, ['through-the-old-seams-object', 'kernel-seam-taken'],
    'a second reporter is refused by name, through the first one');

  wireDirectives((seams) => { seams.contribute('a-value', 7); });
  let read;
  wireDirectives((seams) => { read = seams.seam('a-value'); });
  assert.equal(read, 7, 'an ordinary contributed seam round-trips');

  /**
   * **The other one-holder registry, asserted here because this is where the live reporter is.**
   * The reporter seam is claimed once for the whole file, so a later test cannot read what the sink
   * was told — and a DIRECTIVE name is refused by the same rule as a seam name, through the same
   * sink. Keeping the two codes in one place is also how they stay consistent if either is renamed.
   */
  const taken = uniq('taken');
  wireDirectives(recorder(taken));
  const at = seen.length;
  wireDirectives({ name: taken, init: () => ({ destroy() {} }) });
  assert.deepEqual(seen.slice(at), ['kernel-name-taken'],
    'a second directive claiming a live name is refused by name, exactly as a seam is');

  wireDirectives(recorder(uniq('free')));
  assert.deepEqual(seen.slice(at), ['kernel-name-taken'], 'and an unclaimed name is not reported at all');
});

test('A MOVE IS NOT A RE-INSERTION, and an EDIT still rebuilds', async () => {
  /**
   * **Parity with the old engine (`engine.ts:841`), and a break that predates the kernel.**
   * Relocating a connected element produces a childList record, and rebuilding on it tore down a
   * working directive and built it again — every listener, timer and observer it owned discarded
   * and recreated for a node that never left the page. Only the ATTRIBUTE path may rebuild, because
   * only there can the value have changed.
   *
   * The three shapes are asserted together on purpose: a guard that skipped too much would make the
   * edit silent, and one that skipped too little would leave the move churning. Neither passes alone.
   */
  const name = uniq('mv');
  wireDirectives({
    name,
    init: (element, value) => { log.push(`init ${value}`); return { destroy() { log.push('destroy'); } }; },
  });
  await fresh();
  const a = dom.window.document.createElement('div');
  const b = dom.window.document.createElement('div');
  dom.window.document.body.append(a, b);
  const el = dom.window.document.createElement('span');
  el.setAttribute(`data-vd-${name}`, 'x');

  a.appendChild(el);
  await settle();
  assert.deepEqual(log, ['init x'], 'inserting activates');

  log.length = 0;
  b.appendChild(el);
  await settle();
  assert.deepEqual(log, [], 'MOVING a connected element does not churn the directive');

  el.setAttribute(`data-vd-${name}`, 'y');
  await settle();
  assert.deepEqual(log, ['destroy', 'init y'], 'but an attribute EDIT still rebuilds');

  el.remove();
  await settle();
  assert.deepEqual(log, ['destroy', 'init y', 'destroy'], 'and removal still tears down');
});

test('MARKUP ADDED AND WIRED IN THE SAME TASK activates exactly once', async () => {
  /**
   * Late activation runs synchronously; the childList record for the same element then arrives at
   * the checkpoint. Without the already-live guard both fire and the directive sees
   * `init, destroy, init` — visible churn for anything with real setup. This became reachable only
   * once widening stopped calling `disconnect()`, which used to discard the record entirely.
   */
  const name = uniq('st');
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${name}="1"></div>`;
  wireDirectives(recorder(name));
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'one activation, not two');
});

test('ONE KERNEL BY CONSTRUCTION: a second module instance is its own kernel, and development says so once', async () => {
  /**
   * **One kernel per page holds because a pack never contains one**: the page imports the kernel once
   * and a module is evaluated once per URL. So nothing global joins two instances, and a second one
   * (a setup mistake: a one-tag standalone plus the modular files, or two npm copies) is a second
   * kernel with its own registry. Development says so, once, from the later kernel; production says
   * nothing and carries nothing (the next test).
   *
   * `load(name, query)` gives a genuinely separate module instance, which is what that mistake is.
   */
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(args.join(' '));
  let second;
  let read = 'unread';
  try {
    second = await load('directives/core', '?second-kernel');
    /** Said at the later kernel's first wiring, when its namespace is known (the default one, like the first's). */
    assert.equal(said.filter((line) => line.includes('kernel-twice')).length, 0, 'nothing is said on load alone');
    /** The hazard the warning names, shown rather than asserted in prose: a seam given to one kernel is not
     *  in the other. */
    second.wireDirectives((seams) => { seams.contribute('only-in-second', 'here'); });
    second.wireDirectives((seams) => { seams.contribute('again-in-second', 'here'); });
    wireDirectives((seams) => { read = seams.seam('only-in-second'); });
  } finally {
    console.warn = warn;
  }
  assert.notEqual(second.wireDirectives, wireDirectives, 'a second instance is a second kernel: no global joins them');
  assert.equal(read, undefined, 'the registries are separate');
  const twice = said.filter((line) => line.includes('kernel-twice'));
  if (isProduction) assert.equal(twice.length, 0, 'production prints nothing');
  else {
    assert.equal(twice.length, 1, 'development says it exactly once, at the first wiring, not at each');
    assert.ok(twice[0].startsWith('[vera] directives: kernel — '), 'in the house format');
  }
});

test('THE TWO-KERNELS CHECK costs production nothing', () => {
  /** Read both builds from disk: the production min must not hold the check's event name or its code, and the
   *  development bundle must, which is the control that this search can hit at all. */
  const dir = new URL('../packages/directives/dist/', import.meta.url);
  const min = readFileSync(new URL('vera-directives-core.min.js', dir), 'utf8');
  const dev = readFileSync(new URL('development/vera-directives-core.js', dir), 'utf8');
  assert.equal(dev.includes('vera-kernel') && dev.includes('kernel-twice'), true, 'CONTROL: the development build carries it');
  assert.equal(min.includes('vera-kernel'), false, 'no event name in production');
  assert.equal(min.includes('kernel-twice'), false, 'no code in production');
});

test('UNTRUSTED: nothing activates inside a marked subtree, however deeply nested', async () => {
  /**
   * **Ruled 2026-09-14.** The threat model is user-written HTML inside a page-written ancestor: the
   * page marks the region, user content can only ever ADD the marker, and defences against a page
   * removing its own marker are out of scope.
   *
   * The nesting depth is the assertion that matters — a check that skipped only the marked element
   * would pass a shallow test and leave every child of a user-content region live, which is the
   * whole failure.
   */
  const name = uniq('uns');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = `
    <div data-vd-${name}="outside"></div>
    <section ${'data-vd-untrusted'}>
      <div data-vd-${name}="direct"></div>
      <div><p><span data-vd-${name}="deep"></span></p></div>
    </section>`;
  await settle();
  assert.deepEqual(log, [`init ${name}`],
    'exactly one activation — the element outside the marked region, and nothing within it');
});

test('UNTRUSTED: the marked element ITSELF does not activate', async () => {
  /** Inclusive, per principle 8 — when in doubt, refuse. */
  const name = uniq('unself');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-untrusted data-vd-${name}="self"></div>`;
  await settle();
  assert.deepEqual(log, [], 'an element carrying both the marker and a directive stays inert');
});

test('UNTRUSTED: marking at runtime TEARS DOWN, unmarking activates', async () => {
  /**
   * "Adding it only switches things off" is false if a directive already live survives the marker,
   * so the attribute path prunes. The marker is in the observer's filter for this reason — without
   * it the change would never be delivered at all.
   */
  const name = uniq('unlive');
  wireDirectives(recorder(name));
  await fresh();
  const region = dom.window.document.createElement('section');
  region.innerHTML = `<div data-vd-${name}="inside"></div>`;
  dom.window.document.body.appendChild(region);
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'live before the marker');

  region.setAttribute('data-vd-untrusted', '');
  await settle();
  assert.deepEqual(log, [`init ${name}`, `destroy ${name}`], 'marking tore the subtree down');

  region.removeAttribute('data-vd-untrusted');
  await settle();
  assert.deepEqual(log, [`init ${name}`, `destroy ${name}`, `init ${name}`],
    'unmarking activates what is now eligible');
});

test('UNTRUSTED: a late-wired directive does not reach into a marked subtree', async () => {
  /**
   * The one path that does not descend through `scan`: `activateLate` asks `querySelectorAll`,
   * which happily returns elements inside a marked region. Without the ancestor walk this is the
   * hole — markup already on the page, wired afterwards, activating inside user content.
   */
  const name = uniq('unlate');
  await fresh();
  dom.window.document.body.innerHTML = `
    <div data-vd-${name}="outside"></div>
    <section data-vd-untrusted><div data-vd-${name}="inside"></div></section>`;
  await settle();
  wireDirectives(recorder(name));
  assert.deepEqual(log, [`init ${name}`], 'only the element outside the marked region');
});

test('UNTRUSTED: a shadow root inside a marked subtree is never observed', async () => {
  /** "However they're nested" — `scan` returns before it reaches the host, so the root is never
   *  handed to an observer and its content cannot activate later either. */
  const name = uniq('unshadow');
  wireDirectives(recorder(name));
  await fresh();
  const region = dom.window.document.createElement('section');
  region.setAttribute('data-vd-untrusted', '');
  const host = dom.window.document.createElement('div');
  region.appendChild(host);
  dom.window.document.body.appendChild(region);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<span data-vd-${name}="shadow"></span>`;
  await settle();
  assert.deepEqual(log, [], 'nothing inside the shadow root of an untrusted host activates');
});

test('UNTRUSTED: a link at the top of an observed shadow root is refused under a marked host', async () => {
  /**
   * The climb to a marker crosses a shadow root through its `host`. An `<a>` or `<area>` has a `host` of its own: its URL's
   * host name, a string (empty without an `href`). A climb that read `node.host` before `node.parentNode` stopped at that
   * string for a link at the top of a shadow root, never reached the marked host, and let the link activate, while a
   * `<span>` in the same place was refused. The host is observed explicitly, as a component's own root is. The control:
   * the same root under an unmarked host activates all three.
   */
  const name = uniq('linkhost');
  wireDirectives(recorder(name));
  await fresh();
  const markup = `<a href="https://example.com/" data-vd-${name}="a"></a><a data-vd-${name}="bare"></a><span data-vd-${name}="span"></span>`;
  const open = dom.window.document.createElement('div');
  dom.window.document.body.appendChild(open);
  const openRoot = open.attachShadow({ mode: 'open' });
  openRoot.innerHTML = markup;
  observe(openRoot);
  await settle();
  assert.deepEqual(log, [`init ${name}`, `init ${name}`, `init ${name}`], 'CONTROL: under an unmarked host, all three activate');
  log.length = 0;
  const marked = dom.window.document.createElement('div');
  marked.setAttribute('data-vd-untrusted', '');
  dom.window.document.body.appendChild(marked);
  const markedRoot = marked.attachShadow({ mode: 'open' });
  markedRoot.innerHTML = markup;
  observe(markedRoot);
  await settle();
  assert.deepEqual(log, [], 'under a marked host nothing activates: neither link (whose .host is a string) nor the span');
});

test('UNTRUSTED: content injected into an ALREADY-MARKED region stays inert', async () => {
  /**
   * **The feature's primary threat case, and the one the first five cases all missed.** Every one of
   * them marked AROUND content that already existed — boot scan, mark/unmark at runtime, late wire,
   * shadow root — so the suite was green while the shape user content actually arrives in (fetched
   * comments, a third-party widget appended after boot) activated normally.
   *
   * `scan`'s early return prunes only when DESCENDING. A record arrives straight at the added node,
   * so nothing above it had been consulted.
   *
   * The unmarked control sits beside each case deliberately: a kernel that had simply stopped
   * activating anything would satisfy all three assertions below on its own.
   */
  const name = uniq('inj');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML =
    `<section id="region" data-vd-untrusted><p id="static">x</p><div id="wrap"></div></section>`;
  await settle();
  const d = dom.window.document;
  const region = d.getElementById('region');

  /** CONTROL: the same insertion outside the region must still activate. */
  log.length = 0;
  const outside = d.createElement('div');
  outside.setAttribute(`data-vd-${name}`, 'ctrl');
  d.body.appendChild(outside);
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'the control activates — this probe measures something');

  log.length = 0;
  const injected = d.createElement('div');
  injected.setAttribute(`data-vd-${name}`, 'direct');
  region.appendChild(injected);
  await settle();
  assert.deepEqual(log, [], 'appendChild into the marked region activates nothing');

  d.getElementById('wrap').innerHTML = `<article><span data-vd-${name}="deep"></span></article>`;
  await settle();
  assert.deepEqual(log, [], 'and neither does markup written deep inside it');

  d.getElementById('static').setAttribute(`data-vd-${name}`, 'onStatic');
  await settle();
  assert.deepEqual(log, [], 'nor a setAttribute on content already sitting there');
});

test('UNTRUSTED: a LIVE element moved into a marked region is torn down', async () => {
  /**
   * The interaction with the move guard, which deliberately does not rebuild an element it has
   * already seen. Skipping would therefore leave a running directive inside the untrusted region —
   * so the added-node path tears down rather than merely declining to activate.
   */
  const name = uniq('mvin');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = `<section id="r2" data-vd-untrusted></section>`;
  await settle();
  const mover = dom.window.document.createElement('div');
  mover.setAttribute(`data-vd-${name}`, 'mover');
  dom.window.document.body.appendChild(mover);
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'live while outside the region');

  log.length = 0;
  dom.window.document.getElementById('r2').appendChild(mover);
  await settle();
  assert.deepEqual(log, [`destroy ${name}`], 'moving it in tears it down rather than leaving it running');
});

test('UNTRUSTED: the walk crosses SHADOW BOUNDARIES', async () => {
  /**
   * `parentElement` is null at the top of a shadow root, so an ancestor walk using it alone stops at
   * the boundary and never sees the host's ancestors.
   *
   * **Reachable in practice, and only through one door.** The kernel never observes a root under a
   * marked host by itself — so this needs an explicit `observe()` of that root, which is exactly
   * what a component's constructor does for its own. A sanitizer that permits custom-element tags
   * therefore lets user HTML place a component that observes its own root and writes host
   * attributes into shadow markup.
   *
   * **What separates a leak from a clean run is WHEN the root becomes observed relative to the
   * marking** — not whether the host was served or inserted, which is what I first concluded and
   * got wrong. Both orderings below reach the short walk, by different routes:
   *
   *   - host served INSIDE the region: no add record for it, so nothing ever releases the root;
   *   - host INSERTED and the root observed AFTERWARDS: the add-record teardown runs while there is
   *     no root to release yet, and the later `observe()` re-opens one.
   *
   * A probe that inserts the host and observes the root BEFORE the record is delivered reports
   * clean while the walk is still short — which cost me a false "cannot reproduce" on a real
   * finding. Both shapes are asserted so the distinction cannot be mis-taught by either one alone.
   */
  const name = uniq('shw');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML =
    '<section data-vd-untrusted><div id="mhost"></div></section><section><div id="phost"></div></section>';
  await settle();

  const check = async (hostId) => {
    const root = dom.window.document.getElementById(hostId).attachShadow({ mode: 'open' });
    observe(root);
    await settle();
    log.length = 0;
    root.innerHTML = `<span data-vd-${name}="s"></span>`;
    await settle();
    return [...log];
  };

  /** CONTROL first: the same component outside the marked region must still work. */
  assert.deepEqual(await check('phost'), [`init ${name}`],
    'a component observing its own root activates normally outside a marked region');
  assert.deepEqual(await check('mhost'), [],
    'and activates nothing when its HOST sits inside one');

});

test('UNTRUSTED: a root observed AFTER its host was inserted is pruned too', async () => {
  /**
   * **The second ordering, and it is its own test on purpose.** Folded into the case above it could
   * never fail alone: the first assertion aborts the test, so a regression here would be reported
   * as the other shape's failure and this one would never be reached. A case that cannot fail
   * independently is not earning anything — measured against the parentElement-only mutant, which
   * stopped at the served-markup assertion and never ran this code at all.
   *
   * The route differs from the served case: the add record fires while the host has no shadow root
   * to release, and the explicit `observe()` afterwards opens one nothing has pruned.
   */
  const name = uniq('shwlate');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = '<section data-vd-untrusted></section><section id="ok"></section>';
  await settle();

  const check = async (selector) => {
    const host = dom.window.document.createElement('div');
    dom.window.document.querySelector(selector).appendChild(host);
    const root = host.attachShadow({ mode: 'open' });
    await settle();
    observe(root);
    await settle();
    log.length = 0;
    root.innerHTML = `<span data-vd-${name}="late"></span>`;
    await settle();
    return [...log];
  };

  /** CONTROL first, so a kernel that activated nothing could not satisfy the assertion below. */
  assert.deepEqual(await check('#ok'), [`init ${name}`], 'the same sequence outside a marked region works');
  assert.deepEqual(await check('[data-vd-untrusted]'), [], 'and is pruned inside one');
});

test('STRICT: nothing activates until a subtree is trusted, and the CONTROL proves it could', async () => {
  /**
   * Strict mode is a deliberate switch — calling `trust()` alone must not silently harden a page.
   * The control runs first: the same markup activates before strict mode is entered, so a suite
   * where the kernel had simply stopped working could not produce this pass.
   *
   * `strict` is one-way, so this test is ordered last-ish on purpose and every later case
   * must account for it.
   */
  const name = uniq('str');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${name}="before"></div>`;
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'CONTROL: activates while not strict');

  wireDirectives([strict]);
  assert.deepEqual(log, [`init ${name}`, `destroy ${name}`],
    'entering strict tears down what is now ineligible');

  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${name}="after"></div>`;
  await settle();
  assert.deepEqual(log, [], 'and untrusted content no longer activates');
});

test('TRUST: a trusted subtree activates, including content injected AFTER boot', async () => {
  /**
   * The injection shape, written FIRST this time rather than found in audit. Content arriving after
   * boot is how user — and component — content actually appears, and it is the case the untrusted
   * suite originally missed entirely.
   */
  const name = uniq('trs');
  wireDirectives(recorder(name));
  await fresh();
  const region = dom.window.document.createElement('section');
  dom.window.document.body.appendChild(region);
  await settle();

  region.innerHTML = `<div data-vd-${name}="pre"></div>`;
  await settle();
  assert.deepEqual(log, [], 'strict: nothing activates in an untrusted region');

  trust(region);
  assert.deepEqual(log, [`init ${name}`], 'trusting it activates the content already there');

  log.length = 0;
  region.insertAdjacentHTML('beforeend', `<div data-vd-${name}="injected"></div>`);
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'and content injected afterwards activates too');
});

test('TRUST: data-vd-untrusted still wins INSIDE a trusted region', async () => {
  /**
   * Ruled. The marker is a refusal and trust is a permission, so they are not symmetrical — a
   * permission cannot overrule a refusal. Asserted directly rather than assumed to fall out of the
   * walk, and with a trusted sibling beside the marked one so the region is demonstrably live.
   */
  const name = uniq('tmix');
  wireDirectives(recorder(name));
  await fresh();
  const region = dom.window.document.createElement('section');
  region.innerHTML = `<div data-vd-${name}="ok"></div>`
    + `<div data-vd-untrusted><span data-vd-${name}="nested"></span></div>`;
  dom.window.document.body.appendChild(region);
  await settle();
  trust(region);
  assert.deepEqual(log, [`init ${name}`],
    'the trusted sibling activates; the marked subtree inside the trusted region does not');
});

test('TRUST: a trusted HOST inside a marked region stays off', async () => {
  /** The intersection from the other side — trust applied beneath a marker must not re-open it. */
  const name = uniq('thost');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = '<section data-vd-untrusted><div id="th"></div></section>';
  await settle();
  const host = dom.window.document.getElementById('th');
  trust(host);
  host.innerHTML = `<span data-vd-${name}="x"></span>`;
  await settle();
  assert.deepEqual(log, [], 'trusting something beneath the marker does not re-open it');
});

test('TRUST: `trust(this)` also trusts LIGHT-DOM children — the documented trap', async () => {
  /**
   * **A trap that is only documented is one people still fall into**, so it is asserted.
   * An element's light-DOM children are inside it, and that is exactly where slotted user content
   * lives — so `trust(this)` trusts whatever a caller slotted in. `trust(this.shadowRoot)` is the
   * component's own markup and nobody else's.
   *
   * Both halves are asserted together: showing only the safe call would document the recommendation
   * without demonstrating the hazard it avoids.
   */
  const name = uniq('ttrap');
  wireDirectives(recorder(name));
  await fresh();

  /** The unsafe call: slotted content is a light-DOM child, and gets trusted with the host. */
  const loose = dom.window.document.createElement('div');
  loose.innerHTML = `<span data-vd-${name}="slotted"></span>`;
  dom.window.document.body.appendChild(loose);
  await settle();
  trust(loose);
  assert.deepEqual(log, [`init ${name}`],
    'trust(this) reaches light-DOM children — which is where slotted user content sits');

  /** The recommended call: only the component's own markup. */
  log.length = 0;
  const comp = dom.window.document.createElement('div');
  comp.innerHTML = `<span data-vd-${name}="light"></span>`;
  const root = comp.attachShadow({ mode: 'open' });
  dom.window.document.body.appendChild(comp);
  observe(root);
  await settle();
  trust(root);
  root.innerHTML = `<span data-vd-${name}="shadow"></span>`;
  await settle();
  assert.deepEqual(log, [`init ${name}`],
    'trust(this.shadowRoot) activates the shadow content and leaves the light-DOM child alone');
});

test('STRICT: a live element MOVED out of a trusted region stops, and can start again', async () => {
  /**
   * **The same argument that makes wiring `strict` sweep, arriving by move instead of by switch.**
   * A mode that leaves live directives behind is false for exactly the elements already running —
   * and the move guard skips a name the element already holds, so nothing re-evaluated it and the
   * directive went on running in a region strict mode says is off.
   *
   * `WAITING` therefore destroys the INSTANCES and keeps the observers. The third assertion is what
   * makes that distinction load-bearing rather than cosmetic: if the move had released the
   * machinery, trusting the destination afterwards could never start it again.
   */
  const name = uniq('mv2');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = '<main id="ok2"></main><aside id="no2"></aside>';
  await settle();
  const ok = dom.window.document.getElementById('ok2');
  const no = dom.window.document.getElementById('no2');
  trust(ok);

  const el = dom.window.document.createElement('div');
  el.setAttribute(`data-vd-${name}`, 'x');
  ok.appendChild(el);
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'runs inside the trusted region');

  no.appendChild(el);
  await settle();
  assert.deepEqual(log, [`init ${name}`, `destroy ${name}`],
    'moving it out of the trusted region stops it');

  trust(no);
  assert.deepEqual(log, [`init ${name}`, `destroy ${name}`, `init ${name}`],
    'and trusting the destination starts it again — the observers survived the wait');
});

test('STRICT: a non-trusted element moved INTO a trusted region activates', async () => {
  /** The other direction, so the case above cannot be satisfied by a kernel that simply stops
   *  things on every move. */
  const name = uniq('mv3');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = '<main id="ok3"></main><aside id="no3"></aside>';
  await settle();
  trust(dom.window.document.getElementById('ok3'));

  const el = dom.window.document.createElement('div');
  el.setAttribute(`data-vd-${name}`, 'y');
  dom.window.document.getElementById('no3').appendChild(el);
  await settle();
  assert.deepEqual(log, [], 'inert while outside');

  dom.window.document.getElementById('ok3').appendChild(el);
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'and activates when moved in');
});

test('STRICT: wiring it twice is a no-op, and there is no longer an OFF to ask for', async () => {
  /**
   * **The misuse this replaces was `strictMode(false)`**, which had to be reported because the
   * function took an argument it was always going to ignore — a diagnostic whose entire job was to
   * explain why a call did not do what it looked like. Wired rather than called, there is nowhere
   * to put the `false`, so the question cannot be asked and the diagnostic is gone. The cheapest
   * guard is the one the grammar makes impossible to need.
   *
   * What still has to hold is that a SECOND wire changes nothing. `wire([strict])` from two modules
   * that each want a hardened page is ordinary, and one-way means the second must be inert.
   */
  const said = [];
  const quiet = console.error;
  console.error = (...a) => said.push(a.join(' '));
  try {
    wireDirectives([strict]);
    wireDirectives([strict]);
  } finally {
    console.error = quiet;
  }
  assert.deepEqual(said, [], 'wiring it again says nothing, in either build');

  /** And it is STILL on — the control that keeps the assertion above from being the whole test. */
  const name = uniq('oneway');
  wireDirectives(recorder(name));
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${name}="z"></div>`;
  await settle();
  assert.deepEqual(log, [], 'strict mode is still on after a second wire');

  /** CONTROL: the same markup under a TRUSTED root does activate, so the silence above is strict
   *  mode refusing rather than the kernel having stopped. */
  const box = dom.window.document.createElement('div');
  dom.window.document.body.appendChild(box);
  trust(box);
  box.innerHTML = `<div data-vd-${name}="ok"></div>`;
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'trusted content still activates — the refusal is strict mode');
});

test('THE LOADER MISS HOOK: one loader, one offer per name, backlog included', async () => {
  /**
   * The kernel keeps only this much of the loader — *"unknown `data-vd-*` name, ask a loader"*. It
   * does not fetch, queue or retry; an autoloader contributes the hook and owns all of that, and a
   * page without one ignores unknown names exactly as before.
   *
   * **ONE test, because the seam is one-holder.** `contribute` refuses a second claim on a name, so
   * there is exactly one loader per page and a second test could not install its own hook — it
   * would be asserting against the first test's. Writing them separately failed for that reason,
   * which is the seam behaving correctly rather than a problem to work around.
   *
   * **Strict mode is on by now** (an earlier case turns it on, one-way), so the body is trusted or
   * `scan` returns before reaching any attribute. Untrusted content asking for nothing is correct
   * and is asserted at the end; here it would merely make everything vacuous.
   */
  trust(dom.window.document.body);

  /** FIRST: a name missed while NO loader exists. It must be remembered, not lost. */
  const early = uniq('missedearly');
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${early}="1"></div>`;
  await settle();

  const seen = [];
  wireDirectives((seams) => { seams.contribute('miss', (name) => seen.push(name)); });
  assert.ok(seen.includes(early),
    'a loader wired LATE is told what was missed before it existed — the server-rendered page shape');

  /** ONCE PER NAME, not per element. Late activation is what makes that sufficient: the loader does
   *  not need the element list, because `activateLate` finds them when the pack wires. */
  seen.length = 0;
  const unknown = uniq('nobodyclaims');
  dom.window.document.body.innerHTML =
    `<div data-vd-${unknown}="1"></div><div data-vd-${unknown}="2"></div><div data-vd-${unknown}="3"></div>`;
  await settle();
  assert.deepEqual(seen, [unknown], 'three elements, one unknown name, ONE offer');

  /** CONTROL: a name that IS wired is never offered, or the assertion above is satisfied by a hook
   *  that fires for everything. */
  seen.length = 0;
  const known = uniq('claimed');
  wireDirectives(recorder(known));
  dom.window.document.body.innerHTML = `<div data-vd-${known}="1"></div>`;
  await settle();
  assert.deepEqual(seen, [], 'a wired name is not a miss');

  /** And nothing inside a marked subtree is scanned, so nothing there is ever offered to a loader —
   *  an untrusted region must not be able to make the page fetch code. */
  seen.length = 0;
  dom.window.document.body.innerHTML =
    '<div data-vd-untrusted><span data-vd-neverasked="1"></span></div>';
  await settle();
  assert.deepEqual(seen, [], 'a marked subtree asks for nothing');
});

test('A DESTROY THAT REMOVES A SIBLING does not skip the next one', async () => {
  /**
   * **Every subtree walk ran over a LIVE `HTMLCollection`.** `node.children` updates as the DOM
   * does, so a directive's `destroy` that removes a sibling — its own cleanup, entirely legal —
   * shifted the collection mid-iteration and the loop skipped an element.
   *
   * Measured: three siblings where the first one's `destroy` removes the second gave
   * `["destroy one", "destroy three"]`. `two` never tore down, so its listeners and timers survived
   * on a detached node — the exact leak the nested-root release exists to prevent, reached from a
   * directive behaving correctly rather than from misuse.
   *
   * `init` adding or removing siblings during a scan is the same shape, which is why every walk that
   * can run a directive callback takes a copy first.
   */
  const name = uniq('sib');
  trust(dom.window.document.body);
  const torn = [];
  wireDirectives({
    name,
    init: (element, value) => ({
      destroy() {
        torn.push(value);
        /** The legal thing a directive might do: clean up a node it owns. */
        if (value === 'one') element.nextElementSibling?.remove();
      },
    }),
  });

  await fresh();
  const box = dom.window.document.createElement('div');
  box.innerHTML = `<span data-vd-${name}="one"></span>`
    + `<span data-vd-${name}="two"></span>`
    + `<span data-vd-${name}="three"></span>`;
  dom.window.document.body.appendChild(box);
  await settle();

  /** CONTROL: all three activated, or "all three tore down" is a statement about nothing. */
  assert.equal(torn.length, 0, 'nothing has torn down yet');
  box.remove();
  await settle();

  assert.deepEqual(torn.sort(), ['one', 'three', 'two'],
    'every sibling tore down, including the one whose predecessor removed it mid-walk');
});

test('A NAME IS ONE-HOLDER: the incumbent keeps it, and re-wiring the SAME descriptor is a no-op', async () => {
  /**
   * **The rule this replaces was dev-only, and that is where the damage was.** `register` used to
   * warn under `__DEV__` and then let the later directive overwrite the earlier one — so in
   * production two packs claiming `data-vd-foo` silently swapped, and the symptom was the FIRST
   * pack's directive quietly not running on a name it had every reason to believe it held. Nothing
   * printed, nothing threw. Now the incumbent keeps the name in BOTH builds, which is why this test
   * carries no `isProduction` branch: the behavior asserted here is the same program twice.
   *
   * **First-wins rather than last-wins is the only order that is safe mid-flight.** By the time a
   * duplicate arrives the incumbent may have live instances all over the page, built by the
   * descriptor the call would drop — and `stop()` would then be tearing them down through a
   * `destroy` that never built them.
   *
   * **Identity is the discriminator, not deep equality.** `wire([motion])` from two modules that
   * each depend on the pack is ordinary and correct, and must stay silent; a DIFFERENT descriptor
   * reaching for a held name is the mistake. Two factory calls produce two objects and so collide —
   * deliberately, because `pack({ a: 1 })` and `pack({ a: 2 })` have no defensible winner either.
   */
  const name = uniq('hold');
  const incumbent = recorder(name);
  wireDirectives(incumbent);

  /** A latecomer with a side effect of its own, so "it did not run" is observed and not inferred. */
  const latecomer = { name, init: () => { log.push(`LATE ${name}`); return { destroy() {} }; } };
  wireDirectives(latecomer);

  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${name}="1"></div>`;
  await settle();
  assert.deepEqual(log, [`init ${name}`],
    'the incumbent ran and the refused latecomer did not');

  /**
   * CONTROL: the latecomer is a working directive. Without this, a descriptor that could never
   * activate anything would satisfy the assertion above and the refusal would be proving nothing.
   */
  const own = uniq('own');
  wireDirectives({ ...latecomer, name: own, init: () => { log.push(`LATE ${own}`); return { destroy() {} }; } });
  add(`<div data-vd-${own}="1"></div>`);
  await settle();
  assert.ok(log.includes(`LATE ${own}`), 'the same shape of descriptor activates under a free name');

  /** Re-wiring the SAME object: silent, and it must not re-activate what is already live. */
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${name}="1"></div>`;
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'CONTROL: one activation before the re-wire');
  wireDirectives(incumbent);
  await settle();
  assert.deepEqual(log, [`init ${name}`], 'wiring the identical descriptor again activates nothing twice');

  /** And the name still WORKS after all that — a registry that had dropped it would also be silent. */
  add(`<div data-vd-${name}="2"></div>`);
  await settle();
  assert.deepEqual(log, [`init ${name}`, `init ${name}`], 'a new element still activates the held name');
});

test('PRIORITY: activation order is the directives\' own, not the order the attributes were typed', async () => {
  /**
   * **A PARITY BREAK the kernel shipped with, and the shape that exposes it.** Walking
   * `getAttributeNames()` straight through activates in whatever sequence the MARKUP spells the
   * attributes — so the same two directives on the same element ran in different orders on two
   * pages that differ only in typing. The old engine has sorted since `engine.ts:1090`, because its
   * invariant needs it: *"`state` (10) must exist before reflections read it"*.
   *
   * **Both orderings are asserted, and that is the whole test.** One of them passes without any
   * sort — whichever happens to match the typing — so a single case would have certified the defect
   * as fixed. The pair is what cannot pass by accident.
   */
  const early = uniq('pri-early');
  const late = uniq('pri-late');
  wireDirectives([
    { name: late, priority: 60, init: () => { log.push(late); return { destroy() {} }; } },
    { name: early, priority: 10, init: () => { log.push(early); return { destroy() {} }; } },
  ]);

  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${late}="1" data-vd-${early}="1"></div>`;
  await settle();
  assert.deepEqual(log, [early, late],
    'typed late-first: priority must still run the low number first');

  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${early}="1" data-vd-${late}="1"></div>`;
  await settle();
  assert.deepEqual(log, [early, late],
    'typed early-first: the same order, which is the point — the markup must not decide');
});

test('PRIORITY: a directive without one defaults to 50, and ties keep their encounter order', async () => {
  /** The default has to sit INSIDE the engine's vocabulary (10…70) or an unmarked directive would
   *  sort to one end and silently reorder every page that mixes marked and unmarked. */
  const plain = uniq('pri-plain');
  const low = uniq('pri-low');
  const high = uniq('pri-high');
  wireDirectives([
    { name: plain, init: () => { log.push(plain); return { destroy() {} }; } },
    { name: low, priority: 20, init: () => { log.push(low); return { destroy() {} }; } },
    { name: high, priority: 80, init: () => { log.push(high); return { destroy() {} }; } },
  ]);
  await fresh();
  dom.window.document.body.innerHTML = `<div data-vd-${high}="1" data-vd-${plain}="1" data-vd-${low}="1"></div>`;
  await settle();
  assert.deepEqual(log, [low, plain, high], 'the unmarked directive lands between 20 and 80');
});
