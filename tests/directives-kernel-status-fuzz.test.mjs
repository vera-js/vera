/**
 * **EVERY ELEMENT IS ACTIVE EXACTLY WHEN THE KERNEL'S OWN RULE ALLOWS IT** — a differential fuzz.
 *
 * The rule (`status()` in `packages/directives/src/kernel.ts`): an element may run its directives unless it or an
 * ancestor (crossing shadow hosts) carries `data-vd-untrusted`; in strict mode it must also be, or sit inside, a node
 * passed to `trust()`. This suite re-implements that rule independently and checks it against the shipped kernel's
 * observable state — which elements a directive is live on — for every element of random trees, after boot and after
 * every random mutation. The scan carries the status down its recursion instead of re-walking every ancestor per
 * element; this is what proves the carried status equals the full rule, everywhere the kernel can be entered: boot,
 * `trust()` before and after boot, a mark gained or lost, a subtree moved or inserted, and shadow roots.
 *
 * Each case gets its own document and its own kernel instance (a query on the bundle URL): strict mode is one-way, so a
 * kernel cannot be shared between a strict case and a lax one.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { extendSeeds } from './fuzz-seeds.mjs';

const SEEDS = extendSeeds(Array.from({ length: 60 }, (_, i) => 101 + i * 7919));
const UNTRUSTED = 'data-vd-untrusted';
const settle = () => new Promise((r) => setTimeout(r, 0));

/** A fresh document and kernel instance: strict mode is one-way, so no two cases share a kernel. */
const freshKernel = async (key) => {
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent']) globalThis[k] = dom.window[k];
  const kernel = await load('directives/kernel', `?status-fuzz-${key}`);
  const on = new Set();
  const directive = { name: 'k', init(el) { on.add(el); return { destroy() { on.delete(el); } }; } };
  return { document: dom.window.document, kernel, on, directive };
};

/** One case: a fresh document, a fresh kernel, a random tree, then random mutations, compared after each step. */
const runCase = async (seed) => {
  let s = seed;
  const random = () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  const chance = (p) => random() < p;
  const pick = (list) => list[Math.floor(random() * list.length)];

  const { document, kernel, on, directive } = await freshKernel(seed);
  const strictMode = chance(0.5);
  const trusted = new Set();
  const all = [];
  let built = 0;
  /** A random subtree: depth up to 24, a few hundred elements at most, marks and shadow roots sprinkled in. */
  const grow = (parent, depth) => {
    const width = depth > 22 ? 0 : depth < 2 ? 3 : Math.floor(random() * 3);
    for (let i = 0; i < width && built < 300; i++) {
      const el = document.createElement('div');
      built++;
      el.id = `n${built}`;
      if (chance(0.7)) el.setAttribute('data-vd-k', '');
      if (chance(0.08)) el.setAttribute(UNTRUSTED, '');
      all.push(el);
      parent.appendChild(el);
      if (chance(0.04) && depth < 20) grow(el.attachShadow({ mode: 'open' }), depth + 1);
      grow(el, depth + 1);
    }
  };
  grow(document.body, 0);
  const label = (el) => {
    const path = [];
    for (let n = el; n && n !== document; n = n.nodeType === 11 ? n.host : n.parentNode) {
      if (n.nodeType === 1) path.unshift(`${n.id || n.tagName.toLowerCase()}${n.hasAttribute(UNTRUSTED) ? '[untrusted]' : ''}${trusted.has(n) ? '[trusted]' : ''}`);
      else if (n.nodeType === 11) path.unshift('#shadow');
    }
    return path.join(' > ');
  };
  /** The ORACLE: the rule, written from its documentation, sharing no code with the kernel. */
  const allowed = (el) => {
    let permitted = !strictMode;
    for (let n = el; n; n = n.nodeType === 11 ? n.host : n.parentNode) {
      if (n.nodeType === 1 && n.hasAttribute(UNTRUSTED)) return false;
      if (trusted.has(n)) permitted = true;
    }
    return permitted;
  };
  let offPage = 0;
  const check = (step) => {
    let compared = 0;
    for (const el of all) {
      if (!el.hasAttribute('data-vd-k')) continue;
      compared++;
      /** Off the page nothing runs, whatever it is trusted with: the rule is about where an element IS. */
      const want = el.isConnected && allowed(el);
      /** Counted for the floor: off the page, yet the rule would allow it there, so only `isConnected` keeps it off. */
      if (!el.isConnected && allowed(el)) offPage++;
      assert.equal(on.has(el), want, `seed ${seed} (${strictMode ? 'strict' : 'lax'}), after ${step}: ${label(el)} is ${on.has(el) ? 'ACTIVE' : 'inactive'}, the rule says ${want ? 'allowed' : 'not allowed'}`);
    }
    return compared;
  };

  if (strictMode) kernel.strict();
  /** Trusted BEFORE boot: the kernel holds them until its first wire. */
  for (const el of all) if (chance(0.06)) { kernel.trust(el); trusted.add(el); }
  /** And shadow roots, which a component trusts instead of itself: the first wire's walk reaches them, not `trust()`. */
  for (const el of all) if (el.shadowRoot && chance(0.3)) { kernel.trust(el.shadowRoot); trusted.add(el.shadowRoot); }
  kernel.wireDirectives(directive);
  await settle();
  let compared = check('boot');
  const moves = { 'marked-host': 0, observed: 0, late: 0 };

  const OPS = [
    ['mark', (el) => { el.setAttribute(UNTRUSTED, ''); }],
    ['unmark', (el) => { el.removeAttribute(UNTRUSTED); }],
    ['trust', (el) => { kernel.trust(el); trusted.add(el); }],
    ['move', (el, live) => {
      const to = pick(live);
      if (to === el || el.contains(to) || !to.isConnected) return;
      (chance(0.5) ? to : to.parentNode).appendChild(el);
    }],
    ['insert', (el) => { grow(el, 18); }],
  ];
  /**
   * **Moves into shadow roots**, the one place a move is not seen as an insertion: a root under a marked host is never
   * observed, and a root attached after its host was walked is observed by nobody yet. Each kind is reached on purpose
   * (round-robin, so every kind gets its floor), its destination built fresh where it must be:
   * - `marked-host`: a new marked host with an open root, inserted (the kernel sees the host and skips its root);
   * - `observed`: a new unmarked host with an open root, inserted (the kernel walks the host and observes its root);
   * - `late`: a root attached to a host ALREADY on the page, after boot, so no observer has seen it.
   * After the move, a fresh directive element is inserted INTO that root and everything is checked again: a root the
   * kernel did not start observing would leave it inactive where the rule allows it.
   */
  const SHADOW_KINDS = ['marked-host', 'observed', 'late'];
  const shadowMove = async (el, live, kind) => {
    let root;
    if (kind === 'late') {
      const host = live.find((h) => h !== el && !el.contains(h) && !h.shadowRoot && !h.contains(el));
      if (!host) return false;
      root = host.attachShadow({ mode: 'open' });
    } else {
      const host = document.createElement('div');
      host.id = `n${++built}`;
      if (kind === 'marked-host') host.setAttribute(UNTRUSTED, '');
      root = host.attachShadow({ mode: 'open' });
      (pick(live.filter((h) => h !== el && !el.contains(h))) ?? document.body).appendChild(host);
      all.push(host);
      await settle();
    }
    root.appendChild(el);
    await settle();
    compared += check(`${kind} shadow move of ${el.id}`);
    const later = document.createElement('div');
    later.id = `n${++built}`;
    later.setAttribute('data-vd-k', '');
    all.push(later);
    root.appendChild(later);
    await settle();
    moves[kind] += check(`an insert into the ${kind} root after the move of ${el.id}`);
    return true;
  };
  /**
   * **Trust given to a node that is not on the page** only records it; the node activates when it is inserted, under
   * the rule of wherever it lands. A detached subtree is grown (sometimes as a host whose own shadow root, not yet
   * observed by anyone, holds the subtree), one node of it or that shadow root is trusted, everything is checked while
   * it is still detached, and then it is inserted (round-robin): under a live element, into a region marked on the spot,
   * or as a host's shadow root content where that host is new. A kernel that activated on trust regardless of the page
   * reads ACTIVE in the detached check.
   */
  const DETACHED_KINDS = ['watched', 'marked', 'fresh-root'];
  const detached = { watched: 0, marked: 0, 'fresh-root': 0 };
  const trustDetached = async (el, kind) => {
    const top = document.createElement('div');
    top.id = `n${++built}`;
    all.push(top);
    const shadowed = chance(0.5);
    const inner = shadowed ? top.attachShadow({ mode: 'open' }) : top;
    const sub = document.createElement('div');
    sub.id = `n${++built}`;
    sub.setAttribute('data-vd-k', '');
    all.push(sub);
    inner.appendChild(sub);
    grow(sub, 18);
    const candidates = [sub, ...sub.querySelectorAll('*')];
    const target = shadowed && chance(0.3) ? inner : pick(candidates);
    kernel.trust(target);
    trusted.add(target);
    await settle();
    compared += check(`trust of detached ${target.id || '#shadow'}`);
    if (kind === 'marked') el.setAttribute(UNTRUSTED, '');
    if (kind === 'fresh-root') {
      const host = document.createElement('div');
      host.id = `n${++built}`;
      all.push(host);
      host.attachShadow({ mode: 'open' }).appendChild(top);
      el.appendChild(host);
    } else el.appendChild(top);
    await settle();
    detached[kind] += check(`insert (${kind}) of detached ${top.id} into ${el.id}`);
  };
  for (let step = 0; step < 15; step++) {
    const live = all.filter((el) => el.isConnected && el.getRootNode() === document);
    if (!live.length) break;
    const el = pick(live);
    if (step % 5 === 4) {
      const kind = SHADOW_KINDS[(seed + step) % 3];
      await shadowMove(el, live, kind);
      continue;
    }
    if (step % 5 === 2) {
      await trustDetached(el, DETACHED_KINDS[(seed + step) % 3]);
      continue;
    }
    const [name, op] = pick(OPS);
    op(el, live);
    await settle();
    compared += check(`${name} on ${el.id}`);
  }
  return { compared, strictMode, size: all.length, moves, detached, offPage };
};

test('the active set equals the kernel\'s own rule on every element, after boot and every mutation (differential fuzz)', async () => {
  let compared = 0, strictCases = 0, laxCases = 0, deep = 0;
  const moves = { 'marked-host': 0, observed: 0, late: 0 };
  const detached = { watched: 0, marked: 0, 'fresh-root': 0 };
  let offPage = 0;
  for (const seed of SEEDS) {
    const r = await runCase(seed);
    compared += r.compared;
    if (r.strictMode) strictCases++; else laxCases++;
    if (r.size > 100) deep++;
    for (const kind in moves) moves[kind] += r.moves[kind];
    for (const kind in detached) detached[kind] += r.detached[kind];
    offPage += r.offPage;
  }
  /** Floors on the corpus: a generator that produced nothing, or only one mode, would pass every assertion above. */
  assert.ok(compared > SEEDS.length * 200, `CONTROL: only ${compared} element comparisons across ${SEEDS.length} seeds`);
  assert.ok(strictCases >= 10 && laxCases >= 10, `CONTROL: ${strictCases} strict and ${laxCases} lax cases; both modes need at least 10`);
  assert.ok(deep >= SEEDS.length / 4, `CONTROL: only ${deep} trees over 100 elements`);
  for (const kind in moves) assert.ok(moves[kind] >= SEEDS.length * 20, `CONTROL: only ${moves[kind]} comparisons after ${kind} shadow moves`);
  for (const kind in detached) assert.ok(detached[kind] >= SEEDS.length * 20, `CONTROL: only ${detached[kind]} comparisons after ${kind} inserts of a subtree trusted while detached`);
  assert.ok(offPage >= SEEDS.length, `CONTROL: only ${offPage} detached elements the rule would allow on the page; the detached checks measure nothing`);
});

test('A LIVE ELEMENT MOVED INTO A REFUSED HOST\'S SHADOW ROOT stops, though no observer watches that root', async () => {
  /**
   * The kernel never observes a shadow root inside a marked subtree (nothing there may run), so a move INTO one is seen
   * only as a removal, from the tree it left, of a node that is still connected. A removal that is not a disconnect
   * must still re-check where the node went, or the element keeps running inside a region the rule refuses.
   */
  const { document, kernel, on, directive } = await freshKernel('shadow-move');
  document.body.innerHTML = '<div id="from"><div id="e" data-vd-k></div><div id="c" data-vd-k></div></div><div id="host" data-vd-untrusted><div id="lightdest"></div></div>';
  const host = document.getElementById('host');
  const shadow = host.attachShadow({ mode: 'open' });
  kernel.wireDirectives(directive);
  await settle();
  const e = document.getElementById('e'), c = document.getElementById('c');
  assert.equal(on.has(e) && on.has(c), true, 'CONTROL: both elements must be live before the moves, or nothing below is measured');
  /** CONTROL: a move into the host's LIGHT tree is seen by the document's observer, and stops. */
  document.getElementById('lightdest').appendChild(c);
  await settle();
  assert.equal(on.has(c), false, 'CONTROL: a live element moved into a marked light subtree stops');
  shadow.appendChild(e);
  await settle();
  assert.equal(e.isConnected, true, 'CONTROL: the moved element is still in the document');
  assert.equal(on.has(e), false, 'a live element moved into the shadow root of a marked host must stop: it is still running');
});

test('STRICT: a node trusted BEFORE the first wire activates at boot, under ancestors that are not trusted', async () => {
  const { document, kernel, on, directive } = await freshKernel('trust-before-boot');
  document.body.innerHTML = '<div id="p"><div id="t" data-vd-k><div id="u" data-vd-k></div></div><div id="w" data-vd-k></div></div>';
  kernel.strict();
  kernel.trust(document.getElementById('t'));
  kernel.wireDirectives(directive);
  await settle();
  assert.equal(on.has(document.getElementById('w')), false, 'CONTROL: an untrusted sibling stays off in strict mode');
  assert.equal(on.has(document.getElementById('t')), true, 'the node trusted before boot must activate at boot');
  assert.equal(on.has(document.getElementById('u')), true, 'and so must what it contains');
});

test('A NODE TRUSTED WHILE DETACHED only records the trust, and activates when it is inserted (strict and lax)', async () => {
  for (const mode of ['strict', 'lax']) {
    const { document, kernel, on, directive } = await freshKernel(`trust-detached-${mode}`);
    document.body.innerHTML = '<div id="w" data-vd-k></div>';
    if (mode === 'strict') kernel.strict();
    kernel.wireDirectives(directive);
    await settle();
    const t = document.createElement('div');
    t.setAttribute('data-vd-k', '');
    const u = t.appendChild(document.createElement('div'));
    u.setAttribute('data-vd-k', '');
    const host = document.createElement('div');
    const s = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
    s.setAttribute('data-vd-k', '');
    kernel.trust([t, host.shadowRoot]);
    await settle();
    assert.equal(on.has(t) || on.has(u) || on.has(s), false, `${mode}: a detached node and a detached shadow root must not activate on trust()`);
    document.body.append(t, host);
    await settle();
    assert.equal(on.has(t) && on.has(u) && on.has(s), true, `${mode}: the trusted nodes must activate once inserted`);
    assert.equal(on.has(document.getElementById('w')), mode === 'lax', `CONTROL (${mode}): the untrusted sibling is on only in lax mode`);
  }
});

test('STRICT: inserting a waiting subtree does not stop a trusted node inside it', async () => {
  const { document, kernel, on, directive } = await freshKernel('quiesce-keeps-trusted');
  document.body.innerHTML = '<div id="p"><div id="t" data-vd-k></div><div id="w" data-vd-k></div></div><div id="q"></div>';
  kernel.strict();
  kernel.wireDirectives(directive);
  await settle();
  const t = document.getElementById('t');
  kernel.trust(t);
  await settle();
  assert.equal(on.has(t), true, 'CONTROL: trusting after boot activates, or the move below measures nothing');
  document.getElementById('q').appendChild(document.getElementById('p'));
  await settle();
  assert.equal(on.has(document.getElementById('w')), false, 'CONTROL: the untrusted sibling stays off');
  assert.equal(on.has(t), true, 'a trusted node inside a moved waiting subtree is still allowed, and must keep running');
});

test('THE CHILD WALK: an only child whose directive inserts a sibling still gets that sibling activated', async () => {
  /** A parent with one child is walked without copying its children: there is no next child to lose. A sibling the
   *  only child's directive inserts arrives through the observer instead, like any insertion. */
  const { document, kernel, on } = await freshKernel('only-child-inserts');
  document.body.innerHTML = '<div id="p"><div id="a" data-vd-k data-vd-grow></div></div>';
  kernel.wireDirectives([
    { name: 'k', init(el) { on.add(el); return { destroy() { on.delete(el); } }; } },
    { name: 'grow', priority: 60, init(el) { const b = document.createElement('div'); b.id = 'b'; b.setAttribute('data-vd-k', ''); el.after(b); } },
  ]);
  await settle();
  assert.equal(on.has(document.getElementById('a')), true, 'CONTROL: the only child activates');
  assert.equal(on.has(document.getElementById('b')), true, 'the sibling its directive inserted must activate too');
});

test('THE CHILD WALK: a directive that moves its own element away does not stop the walk over its siblings', async () => {
  /**
   * Two or more children are walked over a copy. A live walk loses its place when the element it stands on leaves:
   * `nextElementSibling` of a moved element answers from its NEW position, and a live collection shifts down under the
   * index. Removing the NEXT sibling is not the dangerous case (both live walks step over it); removing the current one
   * is.
   */
  const { document, kernel, on } = await freshKernel('moves-itself');
  document.body.innerHTML = '<div id="p"><div id="a" data-vd-k data-vd-leave></div><div id="b" data-vd-k></div><div id="c" data-vd-k></div></div><div id="away"></div>';
  kernel.wireDirectives([
    { name: 'k', init(el) { on.add(el); return { destroy() { on.delete(el); } }; } },
    { name: 'leave', priority: 60, init(el) { if (el.parentNode.id !== 'away') document.getElementById('away').appendChild(el); } },
  ]);
  await settle();
  assert.equal(document.getElementById('a').parentNode.id, 'away', 'CONTROL: the directive moved its own element');
  assert.equal(on.has(document.getElementById('b')), true, 'the sibling after the moved element must still activate');
  assert.equal(on.has(document.getElementById('c')), true, 'and so must the one after it');
});

/**
 * **An `init` that returns nothing runs once per activation, not once per walk.** Most directives set something up and
 * return undefined; such an init used to be re-run by every later walk over its element (a move, an ancestor moved, a
 * re-walk from `trust()`), doubling listeners and observers. An attribute edit and a teardown still run it again.
 */
test('AN INIT THAT RETURNS NOTHING runs once across moves and re-walks, and again only on an edit or a teardown', async () => {
  const { document, kernel } = await freshKernel('returns-nothing');
  document.body.innerHTML = '<div id="g"><div id="p"><div id="e" data-vd-k="1"></div></div></div><div id="q"></div>';
  let runs = 0;
  kernel.wireDirectives({ name: 'k', init() { runs++; } });
  await settle();
  assert.equal(runs, 1, 'CONTROL: it ran at boot');
  const e = document.getElementById('e');
  document.getElementById('q').appendChild(e);
  await settle();
  assert.equal(runs, 1, 'a move within a watched root does not run it again');
  const p = document.getElementById('p');
  p.remove();
  document.getElementById('q').appendChild(p);
  p.appendChild(e);
  await settle();
  assert.equal(runs, 1, 'an ancestor removed and re-inserted in the same task (a move) does not run it again');
  kernel.trust(document.getElementById('q'));
  await settle();
  assert.equal(runs, 1, 'a re-walk from trust() does not run it again');
  e.setAttribute('data-vd-k', '2');
  await settle();
  assert.equal(runs, 2, 'an attribute edit rebuilds: it runs again');
  e.remove();
  await settle();
  document.getElementById('q').appendChild(e);
  await settle();
  assert.equal(runs, 3, 'a teardown and a later re-insertion run it again');
});

test('A DIRECTIVE THAT MOVES ITS OWN ELEMENT and returns nothing settles instead of looping', async () => {
  /** The directive counts its runs and stops moving past 20, so a regression reads 21 here rather than hanging the
   *  process: a loop through MutationObserver callbacks is microtasks only, and would starve any timer-based alarm. */
  const { document, kernel } = await freshKernel('self-mover');
  document.body.innerHTML = '<div id="e" data-vd-mover></div><div id="away"></div>';
  let runs = 0;
  kernel.wireDirectives({ name: 'mover', init(el) { if (++runs > 20) return; document.getElementById('away').appendChild(el); } });
  await settle();
  assert.equal(document.getElementById('e').parentNode.id, 'away', 'CONTROL: it moved its element');
  assert.equal(runs, 1, 'it ran once, and the move it made did not run it again');
});
