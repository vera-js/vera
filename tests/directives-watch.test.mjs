/**
 * **`watch` — reacting to a state change you did not author.**
 *
 * The motivating case needs stating precisely, because the obvious version of it was ALREADY
 * handled and I spent several passes repeating a premise that measurement disproved: `list`
 * clamps `page` to the page count, so narrowing a search until the results shrink past your page
 * moves you back on its own. What no clamp can catch is a new query whose results are still long —
 * type a fresh search on page 4 of 8 and you land on page 4 of the NEW results, which no reader
 * expects and no existing behavior prevents.
 *
 * The two claims that make it correct rather than merely working are the ones a naive version gets
 * wrong: it must NOT fire on the first pass (or a shared link's `page` is destroyed at load, by the
 * very pack the link feature belongs to), and a watch that feeds itself must stop and say so rather
 * than hang the page.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/list' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet', 'location', 'history', 'PopStateEvent']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, expressions, interactions, query, settled, rejections, stateOf } =
  await load('directives');
wireDirectives([expressions, interactions, query]);

const doc = dom.window.document;
const url = (path) => dom.window.history.replaceState({}, '', path);
const mount = async (html) => {
  const host = doc.createElement('div');
  host.innerHTML = html;
  doc.body.appendChild(host);
  await settled();
  return host;
};
const ITEMS = ['alpha', 'alto', 'amber', 'ash', 'aspen', 'astor', 'atlas', 'auburn', 'august',
  'aurora', 'bay', 'beech', 'birch', 'bramble', 'briar', 'bronze'];
const LIST = `
  <ul data-vd-list="{ items: 'li', search: 'q', page: 'page', size: 2, counts: 'counts' }">
    ${ITEMS.map((one) => `<li>${one}</li>`).join('')}
  </ul>`;
const shown = (host) => [...host.querySelectorAll('li')].filter((li) => !li.hidden).map((li) => li.textContent);

test('a new query returns to the START of its results, which the clamp cannot do', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ q: '', page: 1, counts: {} }" data-vd-watch="{ q: { page: 1 } }">${LIST}</div>`);
  const carrier = host.querySelector('[data-vd-state]');

  stateOf(carrier).page = 4;
  await settled();
  assert.deepEqual(shown(host), ['atlas', 'auburn'], 'the control: paging works and we are mid-list');

  /** 'a' still matches ten items — seven pages — so nothing shrinks past page 4 and the clamp
   *  never fires. Without the watch this stays on page 4 of the new results. */
  stateOf(carrier).q = 'a';
  await settled();
  assert.equal(stateOf(carrier).page, 1, 'the watch reset it');
  assert.deepEqual(shown(host), ['alpha', 'alto'], 'and the reader is looking at the first matches');
  host.remove();
  await settled();
});

test('paging inside a result set does NOT reset — only the watched key does', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ q: '', page: 1, counts: {} }" data-vd-watch="{ q: { page: 1 } }">${LIST}</div>`);
  const carrier = host.querySelector('[data-vd-state]');
  stateOf(carrier).page = 3;
  await settled();
  assert.equal(stateOf(carrier).page, 3, 'a watch fires on ITS key changing, not on any re-run');
  assert.deepEqual(shown(host), ['aspen', 'astor']);
  host.remove();
  await settled();
});

test('THE SHARED LINK SURVIVES: a watch does not fire on its first pass', async () => {
  url('/list?q=a&page=3');
  const host = await mount(`
    <div data-vd-state="{ q: '', page: 1, counts: {} }" data-vd-query="q page"
         data-vd-watch="{ q: { page: 1 } }">${LIST}</div>`);
  const carrier = host.querySelector('[data-vd-state]');

  /**
   * The first observation establishes a baseline and nothing else. Firing on it would reset `page`
   * the instant the page loaded — the watch destroying the query pack's guarantee that a shared
   * link reproduces what the sender saw, which is the feature sabotaging the feature it serves.
   */
  assert.equal(stateOf(carrier).q, 'a', 'the link seeded the query');
  assert.equal(stateOf(carrier).page, 3, 'AND its page, un-reset');
  assert.deepEqual(shown(host), ['aspen', 'astor'], 'the reader sees what the sender saw');
  host.remove();
  await settled();
});

test('a watch that feeds itself is STOPPED and says which mistake was made', async () => {
  url('/list');
  const host = await mount(`<div data-vd-state="{ n: 0 }" data-vd-watch="{ n: { n: n + 1 } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');

  stateOf(carrier).n = 1;
  await settled();
  await settled();

  assert.ok(rejections(carrier).some((r) => r.code === 'watch-loop'),
    'the honest failure is to break the loop and name it, never to let the page hang');
  assert.ok(stateOf(carrier).n < 20, `it stopped rather than ran away (n = ${stateOf(carrier).n})`);
  if (!isProduction) {
    assert.match(rejections(carrier).find((r) => r.code === 'watch-loop').fix, /keys the watch does not read/);
  }
  host.remove();
  await settled();
});

test('refusals: a watch that is not an object, and an entry that is not assignments', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ n: 0 }">
      <div id="bad" data-vd-watch="oops"></div>
      <div id="entry" data-vd-watch="{ n: 3 }"></div>
    </div>`);
  assert.ok(rejections(host.querySelector('#bad')).some((r) => r.code === 'watch-not-object'));

  stateOf(host.querySelector('[data-vd-state]')).n = 1;
  await settled();
  assert.ok(rejections(host.querySelector('#entry')).some((r) => r.code === 'watch-entry-not-object'),
    'a watched key whose body is not assignments is refused when it fires, with the key named');
  host.remove();
  await settled();
});

test('an EQUAL object is not a change — identity is not the question', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ box: {}, hits: 0 }" data-vd-watch="{ box: { hits: hits + 1 } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');

  stateOf(carrier).box = { a: 1 };
  await settled();
  assert.equal(stateOf(carrier).hits, 1, 'a real change fires');

  /**
   * `Object.is` was the comparison first, so watching a key holding an OBJECT fired on every
   * republish of an equal value — and the writers that produce these build a fresh object each
   * time (`counts` from `list`, `@route` from the query pack). `watch` now shares the structural
   * comparison the server's fixed-point walk uses, because the two are asking the same question and
   * were about to answer it differently.
   */
  stateOf(carrier).box = { a: 1 };
  await settled();
  assert.equal(stateOf(carrier).hits, 1, 'a NEW object holding the same thing is not a change');
  host.remove();
  await settled();
});

test('the loop cap recovers: a page settles, then works again', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ n: 0, seen: 0 }" data-vd-watch="{ n: { seen: seen + 1 } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');

  /**
   * Each change here comes from outside, so each starts a fresh count (the shared cases below say
   * how a cascade is told apart). The consequence to pin is that a page changing a watched key many
   * times over its life is never silenced.
   */
  for (let i = 1; i <= 30; i++) {
    stateOf(carrier).n = i;
    await settled();
  }
  assert.equal(stateOf(carrier).seen, 30, 'thirty separate changes each fired — no cap in sight');
  assert.deepEqual(rejections(carrier).filter((r) => r.code === 'watch-loop'), [],
    'and nothing was mistaken for a loop');
  host.remove();
  await settled();
});

/**
 * **The cap counts a watch's OWN cascade, never changes from outside** — the rule omni's watch shares, with these five
 * cases agreed with it. A firing counts toward the cap only when every key it fires on holds exactly what a watch last
 * wrote into the store that OWNS that key (the element declaring the key's root; `@` is the one page store); any other
 * change starts a fresh count. The cap is exact: ten firings in one cascade run, the eleventh is refused before it runs.
 *
 * The cap used to reset only on a pass that fired nothing, and that pass comes from the re-run the body's OWN reads
 * cause. A body that reads nothing — `{ n: { page: 1 } }`, the motivating case — never re-runs, so the eleventh
 * keystroke in a search box was refused as a loop and the page's reset went silent for good.
 */
const loops = (el) => rejections(el).filter((r) => r.code === 'watch-loop').length;

test('shared case 1: thirty outside changes to a watch whose body reads nothing: none is taken for a loop', async () => {
  url('/list');
  const host = await mount(`<div data-vd-state="{ n: 0, page: 3 }" data-vd-watch="{ n: { page: 1 } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');
  /** `page` is left alone between changes: moving it from outside gave the old cap the quiet pass that hid the bug. */
  for (let i = 1; i <= 30; i++) {
    stateOf(carrier).n = i;
    await settled();
  }
  assert.equal(loops(carrier), 0, 'none of the thirty was taken for a loop');
  stateOf(carrier).page = 3;
  await settled();
  stateOf(carrier).n = 31;
  await settled();
  assert.equal(stateOf(carrier).page, 1, 'and the watch still fires after them');
  host.remove();
  await settled();
});

test('shared case 2: a watch that feeds itself runs exactly ten times, then is stopped once', async () => {
  url('/list');
  const host = await mount(`<div data-vd-state="{ n: 0 }" data-vd-watch="{ n: { n: n + 1 } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');
  stateOf(carrier).n = 1;
  await settled();
  await settled();
  assert.equal(stateOf(carrier).n, 11, 'the outside change to 1, then ten firings of its own');
  assert.equal(loops(carrier), 1, 'the eleventh was refused, once');
  assert.deepEqual(rejections(carrier).map((r) => r.code), ['watch-loop'], 'and nothing else is said: no level around it reports it again');
  stateOf(carrier).n = 100;
  await settled();
  await settled();
  assert.equal(stateOf(carrier).n, 110, 'the next outside change starts afresh: ten firings again');
  assert.equal(loops(carrier), 2, 'refused once more');
  host.remove();
  await settled();
});

test('shared case 3: two watches feeding each other from one outside change stop inside that cascade', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ a: 0, b: 0 }">
      <i data-vd-watch="{ a: { b: a + 1 } }"></i><b data-vd-watch="{ b: { a: b + 1 } }"></b>
    </div>`);
  const carrier = host.querySelector('[data-vd-state]');
  stateOf(carrier).a = 1;
  await settled();
  await settled();
  const stops = loops(host.querySelector('i')) + loops(host.querySelector('b'));
  assert.ok(stops >= 1, 'the chase was stopped and named');
  assert.ok(stateOf(carrier).a + stateOf(carrier).b < 60, `within the cap, not run away (a=${stateOf(carrier).a}, b=${stateOf(carrier).b})`);
  host.remove();
  await settled();
});

test('shared case 4: a value a watch wrote into ANOTHER store under the same key is an outside change here', async () => {
  url('/list');
  /**
   * The outer watch writes the outer `k`; the inner store declares its own `k`, set from outside to the same value each
   * time. Provenance kept by key alone would count every inner firing as a cascade and stop it at ten.
   */
  const host = await mount(`
    <div data-vd-state="{ k: 0, t: 0 }" data-vd-watch="{ t: { k: t } }">
      <p data-vd-state="{ k: 0, seen: 0 }" data-vd-watch="{ k: { seen: seen + 1 } }"></p>
    </div>`);
  const outer = host.querySelector('div');
  const inner = host.querySelector('p');
  for (let i = 1; i <= 30; i++) {
    stateOf(outer).t = i;
    await settled();
    stateOf(inner).k = i;
    await settled();
  }
  assert.equal(stateOf(outer).k, 30, 'CONTROL: the outer watch wrote its own k each time');
  assert.equal(stateOf(inner).seen, 30, 'every inner change fired');
  assert.equal(loops(inner) + loops(outer), 0, 'and none was taken for a loop');
  host.remove();
  await settled();
});

test('shared case 5: a loop across two nested stores still stops', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ a: 0 }">
      <p data-vd-state="{ b: 0 }"><i data-vd-watch="{ a: { b: a + 1 } }"></i><b data-vd-watch="{ b: { a: b + 1 } }"></b></p>
    </div>`);
  const outer = host.querySelector('div');
  const inner = host.querySelector('p');
  stateOf(outer).a = 1;
  await settled();
  await settled();
  assert.ok(loops(host.querySelector('i')) + loops(host.querySelector('b')) >= 1, 'the chase across the two stores was stopped');
  assert.ok(stateOf(outer).a + stateOf(inner).b < 60, `within the cap (a=${stateOf(outer).a}, b=${stateOf(inner).b})`);
  host.remove();
  await settled();
});

test('an outside change to a key a watch writes runs no pass and fires nothing: a write does not subscribe its hook', async () => {
  url('/list');
  /**
   * The watch reads `box.x` on each pass, and `x` is an accessor that counts passes. A write finds the key's owner on
   * the carrier's plain object, so the hook that writes `page` is not subscribed to `page`: an outside change to it runs
   * no pass (the code before read `key in store` inside the hook and ran one, both builds). Telling a cascade reads no
   * store either; any pass here would be a dependency the watch never asked for.
   */
  const host = await mount(`<div data-vd-state="{ box: { x: 0 }, page: 3 }" data-vd-watch="{ box.x: { page: 1 } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');
  let reads = 0;
  const counting = (value) => ({ get x() { reads++; return value; } });
  stateOf(carrier).box = counting(5);
  await settled();
  assert.equal(stateOf(carrier).page, 1, 'CONTROL: the change to box.x fired the watch');
  const passes = reads;
  assert.ok(passes > 0, 'CONTROL: a pass reads the accessor');
  stateOf(carrier).page = 7;
  await settled();
  assert.equal(reads, passes, 'no pass: the write did not subscribe the watch to page');
  assert.equal(stateOf(carrier).page, 7, 'and it fired nothing: page keeps the outside value');
  stateOf(carrier).box = counting(6);
  await settled();
  assert.ok(reads > passes, 'CONTROL: a change to what it reads still runs a pass');
  host.remove();
  await settled();
});

test('shared case 1b: a key a watch wrote, later changed from outside, is an outside change to the watch that reads it', async () => {
  url('/list');
  /**
   * A change to `page` from outside wakes the second watch with no watch's write running: an outside change, however
   * often the first watch wrote `page` before. Read by "a watch once wrote this key", every later outside change would
   * be a cascade and the second watch stopped after ten.
   */
  const host = await mount(`
    <div data-vd-state="{ q: '', page: 3, hits: 0 }">
      <i data-vd-watch="{ q: { page: 1 } }"></i><b data-vd-watch="{ page: { hits: hits + 1 } }"></b>
    </div>`);
  const carrier = host.querySelector('[data-vd-state]');
  stateOf(carrier).q = 'a';
  await settled();
  assert.equal(stateOf(carrier).page, 1, 'CONTROL: the first watch wrote page');
  const after = stateOf(carrier).hits;
  for (let i = 2; i <= 31; i++) {
    stateOf(carrier).page = i;
    await settled();
  }
  assert.equal(stateOf(carrier).hits - after, 30, 'every outside page change fired the second watch');
  assert.equal(loops(host.querySelector('b')), 0, 'and none was taken for a loop');
  host.remove();
  await settled();
});

test('a watch fed by another watch\'s write on every outside change starts each change at one, never taken for a loop', async () => {
  url('/list');
  /**
   * The first watch copies `q` into `echo` on every keystroke; the second fires on `echo`. Every firing of the second
   * sees a watch's write, so counted by "a watch wrote this" alone it was refused at the eleventh keystroke. Each
   * keystroke is a new cascade: the second watch joins it at one.
   */
  const host = await mount(`
    <div data-vd-state="{ q: '', echo: '', hits: 0 }">
      <i data-vd-watch="{ q: { echo: q } }"></i><b data-vd-watch="{ echo: { hits: hits + 1 } }"></b>
    </div>`);
  const carrier = host.querySelector('[data-vd-state]');
  for (let i = 1; i <= 30; i++) {
    stateOf(carrier).q = `k${i}`;
    await settled();
  }
  assert.equal(stateOf(carrier).echo, 'k30', 'CONTROL: the first watch copied every keystroke');
  assert.equal(stateOf(carrier).hits, 30, 'the second watch fired on every one');
  assert.equal(loops(host.querySelector('b')) + loops(host.querySelector('i')), 0, 'and none was taken for a loop');
  host.remove();
  await settled();
});

test('a write runs the watches it wakes inside itself: two writes in one tick fire a watch twice, one key each', async () => {
  url('/list');
  /**
   * The cap tells a cascade by the watch write running when a watch fires, which holds because a store write runs the
   * apply hooks it wakes inside itself. A runtime that queued them would wake a watch after the write returned, with
   * nothing running, and a loop would go uncounted (the cases above would turn red too). The `a` entry copies `b`:
   * run inside the first write, it reads the OLD `b`.
   */
  const host = await mount(`
    <div data-vd-state="{ a: 0, b: 0, both: -1, za: 0, zb: 0 }"
      data-vd-watch="{ a: { both: b, za: za + 1 }, b: { zb: zb + 1 } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');
  stateOf(carrier).a = 1;
  stateOf(carrier).b = 100;
  await settled();
  assert.equal(stateOf(carrier).za, 1, 'CONTROL: the a entry ran once');
  assert.equal(stateOf(carrier).zb, 1, 'CONTROL: the b entry ran once');
  assert.equal(stateOf(carrier).both, 0, 'the a entry read b before it was written (0, not 100): one key per pass');
  host.remove();
  await settled();
});

test('a value a watch wrote, changed and put back from outside, is never counted toward the cap', async () => {
  url('/list');
  /**
   * The first watch copies q into echo. Then echo is changed from outside and put back to the value the watch wrote
   * (A to B to A). Both changes come from outside, with no watch's write running, so the second watch starts afresh at
   * each. Were the value put back read as the first watch's cascade, thirty rounds would add up past the cap.
   */
  const host = await mount(`
    <div data-vd-state="{ q: '', echo: '', hits: 0 }">
      <i data-vd-watch="{ q: { echo: q } }"></i><b data-vd-watch="{ echo: { hits: hits + 1 } }"></b>
    </div>`);
  const carrier = host.querySelector('[data-vd-state]');
  for (let i = 1; i <= 30; i++) {
    stateOf(carrier).q = `k${i}`;
    await settled();
    stateOf(carrier).echo = 'x';
    await settled();
    stateOf(carrier).echo = `k${i}`;
    await settled();
  }
  assert.equal(stateOf(carrier).echo, 'k30', 'CONTROL: the value was put back each round');
  assert.equal(stateOf(carrier).hits, 90, 'the second watch fired on all three changes of every round');
  assert.equal(loops(host.querySelector('b')) + loops(host.querySelector('i')), 0, 'and none was taken for a loop');
  host.remove();
  await settled();
});

test('a watch whose body threw leaves no cascade running: another watch counts changes from outside afresh', async () => {
  url('/list');
  /**
   * The first watch's body reads `box.bad`, an accessor that throws once. The cascade a watch's write runs under is put
   * back in a `finally`: left set by the throw, every later change from outside would wake the second watch inside that
   * dead cascade, and thirty of them would pass the cap.
   */
  const host = await mount(`
    <div data-vd-state="{ n: 0, box: 0, page: 3, m: 0, hits: 0 }">
      <i data-vd-watch="{ n: { page: box.bad } }"></i><b data-vd-watch="{ m: { hits: hits + 1 } }"></b>
    </div>`);
  const carrier = host.querySelector('[data-vd-state]');
  let explode = true;
  stateOf(carrier).box = { get bad() { if (explode) { explode = false; throw new Error('boom'); } return 1; } };
  await settled();
  const error = console.error;
  console.error = () => {};
  try {
    stateOf(carrier).n = 1;
    await settled();
  } finally {
    console.error = error;
  }
  assert.equal(explode, false, 'CONTROL: the first watch\'s body threw');
  for (let i = 1; i <= 30; i++) {
    stateOf(carrier).m = i;
    await settled();
  }
  assert.equal(stateOf(carrier).hits, 30, 'the second watch fired on every change');
  assert.equal(loops(host.querySelector('b')), 0, 'and none was taken for a loop');
  host.remove();
  await settled();
});

test('a watch whose body threw is reported and fires on its next change', async () => {
  url('/list');
  /** Thrown out of the apply, it ended the directive for good (the engine quarantines one that throws): every later change was silent. */
  const host = await mount(`<div data-vd-state="{ n: 0, box: 0, page: 3 }" data-vd-watch="{ n: { page: box.bad } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');
  let explode = true;
  stateOf(carrier).box = { get bad() { if (explode) { explode = false; throw new Error('boom'); } return 1; } };
  await settled();
  const error = console.error;
  console.error = () => {};
  try {
    stateOf(carrier).n = 1;
    await settled();
  } finally {
    console.error = error;
  }
  assert.equal(explode, false, 'CONTROL: the body threw');
  const said = rejections(carrier).filter((r) => r.code === 'directive-threw');
  assert.equal(said.length, 1, 'the throw is reported, once');
  stateOf(carrier).n = 2;
  await settled();
  assert.equal(stateOf(carrier).page, 1, 'the watch fired on the change after the throw');
  host.remove();
  await settled();
});

test('a watch whose body threw a DOMException is reported as a throw, not under its number', async () => {
  url('/list');
  const host = await mount(`<div data-vd-state="{ n: 0, box: 0, page: 3 }" data-vd-watch="{ n: { page: box.bad } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');
  let explode = true;
  stateOf(carrier).box = { get bad() { if (explode) { explode = false; throw new dom.window.DOMException('not a selector', 'SyntaxError'); } return 1; } };
  await settled();
  stateOf(carrier).n = 1;
  await settled();
  assert.equal(explode, false, 'CONTROL: the body threw');
  assert.deepEqual(rejections(carrier).map((r) => r.code), ['directive-threw'], 'its code was 12, the number a SyntaxError carries');
  host.remove();
  await settled();
});

test('one of two bodies that throws does not stop the other, on this change or the next', async () => {
  url('/list');
  const host = await mount(`<div data-vd-state="{ n: 0, box: 0, seen: 0 }" data-vd-watch="{ box: { gone: missing() }, n: { seen: n } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');
  for (const n of [1, 2]) {
    stateOf(carrier).box = n;
    stateOf(carrier).n = n;
    await settled();
    assert.equal(stateOf(carrier).seen, n, `the good body ran at change ${n}`);
  }
  assert.ok(rejections(carrier).length > 0, 'CONTROL: the other body was refused');
  host.remove();
  await settled();
});

test('a watch that feeds itself and then throws is still stopped at ten, one report for each run that threw', async () => {
  url('/list');
  const host = await mount(`<div data-vd-state="{ n: 0, x: 0 }" data-vd-watch="{ n: { n: n + 1, x: missing() } }"></div>`);
  const carrier = host.querySelector('[data-vd-state]');
  stateOf(carrier).n = 1;
  await settled();
  await settled();
  assert.equal(stateOf(carrier).n, 11, 'ten firings of its own, as for a body that does not throw');
  assert.equal(loops(carrier), 1, 'the eleventh was refused, once');
  assert.equal(rejections(carrier).length, 11, 'the ten runs that threw, and the refusal');
  host.remove();
  await settled();
});

/** Last in the file: the second copy it wires stays on this document. */
test('a loop through the watches of two engine copies stops at the cap, and the next outside change starts afresh', async () => {
  url('/list');
  const first = { wireDirectives, stateOf, rejections };
  const second = await load('directives', '?watch-second-copy');
  let relayed = 0;
  /** Each copy keeps its own store for the element: this carries `m` in one to `n` in the other, and closes the loop. */
  const relay = (to) => ({
    name: 'relay',
    value: 'expression',
    setup: () => ({
      apply(el, value) {
        if (!value) return;
        if (++relayed > 1000) throw new Error('the loop ran away');
        to.stateOf(el.parentNode).n = value;
      },
    }),
  });
  first.wireDirectives(relay(second));
  second.wireDirectives([second.expressions, second.interactions, relay(first)]);
  const host = await mount(`
    <div data-vd-state="{ n: 0, m: 0 }"><i data-vd-watch="{ n: { m: n + 1 } }"></i><b data-vd-relay="m"></b></div>`);
  await second.settled();
  const carrier = host.querySelector('[data-vd-state]');
  const watcher = host.querySelector('i');
  const stops = () => loops(watcher) + second.rejections(watcher).filter((r) => r.code === 'watch-loop').length;
  for (const [round, from] of [[1, 1], [2, 1000]]) {
    relayed = 0;
    stateOf(carrier).n = from;
    await settled();
    await second.settled();
    assert.equal(relayed, 20, `round ${round}: ten firings in each copy, each carried across once`);
    assert.equal(stops(), round, `round ${round}: refused once`);
  }
  host.remove();
  await settled();
  await second.settled();
});
