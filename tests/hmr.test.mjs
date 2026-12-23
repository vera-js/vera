/**
 * **`@verajs/hmr` — redefinition in development** (2026-10-22). A redefine swaps the live elements to the new code IN
 * PLACE: the element itself kept (identity, parent bindings), the old setup's cleanups run EXACTLY once, the new setup
 * runs, module stores and props survive, and what an element cannot take (a shadow-mode change, `formAssociated`)
 * becomes a cancelable reload request. Counts are exact, each with a control that the counted thing ran.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

/**
 * The code as a whole token, in the form a development diagnostic prints it: `(code)` at the end. Development only, as
 * the check that says it is (`checkDefine`, behind `__DEV__`): production never emits this code, so its `/e/code` form
 * has no branch here. A substring match would also count a code that CONTAINS this one (`motion-function-redefined` held
 * `redefine`, the name first proposed), and an absence row would then pass or fail on another package's warning.
 */
const TAG_DEFINED_AGAIN = /\(tag-defined-again\)$/;
/** The matcher's own control: the code is found, and a near-miss containing it is not. */
assert.ok(TAG_DEFINED_AGAIN.test('[vera] core: x — y (tag-defined-again)'));
assert.ok(!TAG_DEFINED_AGAIN.test('[vera] core: x — y (tag-defined-again-x)') && !TAG_DEFINED_AGAIN.test('[vera] core: x — y (tag-defined-again) z'));

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'requestAnimationFrame', 'cancelAnimationFrame'])
  globalThis[key] = dom.window[key];
const { define, html, wire, createStore, flush, effect, inserts } = await load('core');
const { renderer } = await load('renderer');
const { hmr } = await load('hmr');
const { portal } = await load('renderer/portal');
/** Defined BEFORE hmr is wired: its registration is the real class, so a redefine refuses. */
define('x-hmr-early', () => () => html`<i>early</i>`);
/**
 * The absence row's CONTROL, a REAL emission: before hmr is wired, a repeated define() warns, and the row's matcher must
 * catch that exact message once — a synthetic string cannot show the real one still ends in its code, and if it did not,
 * the absence row would pass forever. Development only, like the row (the check is development code).
 */
const realRepeat = [];
if (!isProduction) {
  const warn = console.warn;
  console.warn = (...args) => realRepeat.push(args.join(' '));
  try {
    define('x-hmr-control', () => () => html`<b></b>`);
    try {
      define('x-hmr-control', () => () => html`<b></b>`);
    } catch {
      /** The platform's own refusal of the second definition, which the warning comes before. */
    }
  } finally {
    console.warn = warn;
  }
}
wire([renderer, hmr]);
const settle = async () => { flush(); await new Promise((resolve) => setTimeout(resolve, 0)); flush(); };
const reloads = [];
window.addEventListener('vera-hmr-reload', (event) => { reloads.push(event.detail); event.preventDefault(); });

test('wired twice: the second does nothing, and nothing throws', () => {
  assert.equal(inserts.$hot, true, 'CONTROL: the first wiring set the flag');
  assert.doesNotThrow(() => wire([hmr]));
  assert.equal(inserts.$hot, true);
});

test('a redefined setup swaps IN PLACE: old cleanup exactly once, new setup runs, the element kept', async () => {
  const counts = { old: 0, oldCleanup: 0, next: 0 };
  define('x-hmr-basic', () => { counts.old++; effect(() => () => counts.oldCleanup++); return () => html`<b>one</b>`; });
  const el = document.createElement('x-hmr-basic');
  document.body.append(el);
  await settle();
  assert.deepEqual(counts, { old: 1, oldCleanup: 0, next: 0 }, 'CONTROL: the first version ran once');
  assert.equal(el.textContent, 'one');
  define('x-hmr-basic', () => { counts.next++; return () => html`<b>two</b>`; });
  await settle();
  assert.deepEqual(counts, { old: 1, oldCleanup: 1, next: 1 }, 'the old cleanup ran ONCE and the new setup ran ONCE');
  assert.equal(el.textContent, 'two', 'the same element shows the new version');
  assert.equal(document.querySelector('x-hmr-basic'), el, 'the element itself was kept');
  el.remove();
});

test('a module store survives the swap and still drives the new version', async () => {
  const state = createStore({ n: 1 });
  define('x-hmr-store', () => () => html`<b>a${state.n}</b>`);
  const el = document.createElement('x-hmr-store');
  document.body.append(el);
  await settle();
  define('x-hmr-store', () => () => html`<b>b${state.n}</b>`);
  await settle();
  assert.equal(el.textContent, 'b1');
  state.n = 2;
  await settle();
  assert.equal(el.textContent, 'b2', 'a write after the swap reaches the new render');
  el.remove();
});

test('props are kept, and code OUTSIDE the component that reads them stays subscribed across the swap', async () => {
  define({ tag: 'x-hmr-props', props: { title: 'a' } }, (host) => () => html`<b>${host.title}</b>`);
  const el = document.createElement('x-hmr-props');
  document.body.append(el);
  await settle();
  el.title = 'kept';
  let outside = 0;
  define('x-hmr-reader', () => () => { outside++; return html`<i>${el.title}</i>`; });
  const reader = document.createElement('x-hmr-reader');
  document.body.append(reader);
  await settle();
  const before = outside;
  define({ tag: 'x-hmr-props', props: { title: 'a' } }, (host) => () => html`<u>${host.title}</u>`);
  await settle();
  assert.equal(el.textContent, 'kept', 'the value survived the swap');
  el.title = 'later';
  await settle();
  assert.equal(reader.textContent, 'later', 'the outside reader heard a write made after the swap');
  assert.ok(outside > before, 'CONTROL: the outside reader re-rendered');
  el.remove();
  reader.remove();
});

test('a prop the new version DECLARES gets its default on the live element', async () => {
  define({ tag: 'x-hmr-newprop', props: { a: 1 } }, (host) => () => html`<b>${host.a}</b>`);
  const el = document.createElement('x-hmr-newprop');
  document.body.append(el);
  await settle();
  define({ tag: 'x-hmr-newprop', props: { a: 1, b: 2 } }, (host) => () => html`<b>${host.a}${host.b}</b>`);
  await settle();
  assert.equal(el.textContent, '12');
  el.remove();
});

test('the class define returns after a redefine is the registered one: `new` and `instanceof` work', async () => {
  const First = define('x-hmr-class', () => () => html`<b>1</b>`);
  const Next = define('x-hmr-class', () => () => html`<b>2</b>`);
  assert.equal(Next, First, 'the registered class both times');
  const made = new Next();
  assert.ok(made instanceof Next);
  document.body.append(made);
  await settle();
  assert.equal(made.textContent, '2', 'a new element runs the new version');
  made.remove();
});

test('the class hmr registers carries Symbol.for(\'vera.hot\'), so a registration guard can tell a swap from a second copy', { skip: isProduction && 'development only, like hmr itself' }, () => {
  const MARK = Symbol.for('vera.hot');
  const Marked = define('x-hmr-marked', () => () => html`<b>m</b>`);
  assert.equal(customElements.get('x-hmr-marked'), Marked, 'CONTROL: the class define returned is the registered one');
  assert.equal(Marked[MARK], true, 'hmr registered it, so it is marked');
  /** CONTROL: a tag registered before hmr was wired went through no hmr code, so it is unmarked. */
  assert.equal(customElements.get('x-hmr-early')[MARK], undefined, 'a class hmr did not register is not marked');
  assert.equal(define('x-hmr-marked', () => () => html`<b>n</b>`), Marked, 'a redefine keeps the registered (marked) class');
  assert.equal(Marked[MARK], true);
});

/**
 * **Two names are a protocol, not the package's own**: it was `hot` first, and what is on npm reads them. Core 0.5.3's
 * development build reads `$hot` on its registry, and the registration guard of each component published beside it reads
 * `Symbol.for('vera.hot')` on the registered class. Renamed with the package, a page on those would stop swapping.
 */
test('the names published packages read stay as they are: `$hot` on the registry, Symbol.for(\'vera.hot\') on the class', { skip: isProduction && 'development only, like hmr itself' }, () => {
  assert.deepEqual(Object.keys(inserts).filter((key) => /hot|hmr/i.test(key)), ['$hot'], 'on the registry, that one alone');
  const Class = define('x-hmr-protocol', () => () => html`<i></i>`);
  assert.deepEqual(Object.getOwnPropertySymbols(Class).map(Symbol.keyFor).filter((key) => key !== undefined && /hot|hmr/i.test(key)), ['vera.hot'], 'on the class, that one alone');
});

test('a frozen class defines through hmr in both builds without throwing, and is left unmarked', () => {
  /** A library may freeze its statics; marking it would throw in a module (strict mode) in development only. */
  const Frozen = Object.freeze(class extends HTMLElement {});
  assert.equal(Object.isExtensible(Frozen), false, 'CONTROL: the class really is frozen');
  assert.doesNotThrow(() => customElements.define('x-hmr-frozen', Frozen));
  assert.equal(customElements.get('x-hmr-frozen'), Frozen, 'registered');
  assert.equal(Frozen[Symbol.for('vera.hot')], undefined, 'unmarked: a guard reads it as defined before hmr');
});

test('methods are swapped on the registered prototype', async () => {
  define({ tag: 'x-hmr-methods', methods: { hello() { return 'old'; } } }, () => () => html`<b></b>`);
  const el = document.createElement('x-hmr-methods');
  document.body.append(el);
  await settle();
  assert.equal(el.hello(), 'old', 'CONTROL');
  define({ tag: 'x-hmr-methods', methods: { hello() { return 'new'; }, more() { return 1; } } }, () => () => html`<b></b>`);
  assert.equal(el.hello(), 'new');
  assert.equal(el.more(), 1);
  el.remove();
});

test("a class component's disconnectedCallback is forwarded: a redefine that changes it takes effect", async () => {
  const calls = [];
  customElements.define('x-hmr-disc', class extends HTMLElement { disconnectedCallback() { calls.push('old'); } });
  const el = document.createElement('x-hmr-disc');
  document.body.append(el);
  customElements.define('x-hmr-disc', class extends HTMLElement { disconnectedCallback() { calls.push('new'); } });
  el.remove();
  assert.deepEqual(calls, ['new']);
});

test('a removed element is not touched by a later swap (the live set holds only live elements)', async () => {
  let setups = 0;
  define('x-hmr-gone', () => { setups++; return () => html`<b></b>`; });
  const el = document.createElement('x-hmr-gone');
  document.body.append(el);
  await settle();
  el.remove();
  assert.equal(setups, 1, 'CONTROL');
  define('x-hmr-gone', () => { setups++; return () => html`<b></b>`; });
  await settle();
  assert.equal(setups, 1, 'the removed element was not set up again');
});

test('attributes: a name the new version stops observing is filtered; a name it starts observing is watched and replayed', async () => {
  const seen = [];
  customElements.define('x-hmr-attrs', class extends HTMLElement {
    static observedAttributes = ['a'];
    attributeChangedCallback(name, _old, value) { seen.push(`old:${name}=${value}`); }
  });
  const el = document.createElement('x-hmr-attrs');
  el.setAttribute('b', 'present');
  document.body.append(el);
  el.setAttribute('a', '1');
  assert.deepEqual(seen, ['old:a=1'], 'CONTROL: the first version observes a');
  customElements.define('x-hmr-attrs', class extends HTMLElement {
    static observedAttributes = ['b'];
    attributeChangedCallback(name, _old, value) { seen.push(`new:${name}=${value}`); }
  });
  await settle();
  assert.deepEqual(seen, ['old:a=1', 'new:b=present'], "b's current value was replayed once");
  el.setAttribute('a', '2');
  el.setAttribute('b', 'changed');
  await settle();
  assert.deepEqual(seen, ['old:a=1', 'new:b=present', 'new:b=changed'], 'a filtered out; b delivered (asynchronously)');
  el.remove();
});

test('a shadow-mode change is a reload request, and the live element is not set up with the wrong root', async () => {
  let setups = 0;
  define({ tag: 'x-hmr-shadow', shadow: 'open' }, () => { setups++; return () => html`<b></b>`; });
  const el = document.createElement('x-hmr-shadow');
  document.body.append(el);
  await settle();
  assert.equal(setups, 1, 'CONTROL');
  reloads.length = 0;
  define({ tag: 'x-hmr-shadow', shadow: 'closed' }, () => { setups++; return () => html`<b></b>`; });
  await settle();
  assert.deepEqual(reloads, [{ tag: 'x-hmr-shadow', reason: 'its shadow-root mode changed' }]);
  assert.equal(setups, 1, 'its setup was deferred, not run against the old root');
  el.remove();
});

test('a formAssociated change is a reload request', async () => {
  customElements.define('x-hmr-form', class extends HTMLElement {});
  const el = document.createElement('x-hmr-form');
  document.body.append(el);
  reloads.length = 0;
  customElements.define('x-hmr-form', class extends HTMLElement { static formAssociated = true; });
  assert.deepEqual(reloads, [{ tag: 'x-hmr-form', reason: 'formAssociated changed' }]);
  el.remove();
});

test("define's formAssociated reaches hmr (the static is set before registering): a re-save without it is a reload request", async () => {
  const Field = define({ tag: 'x-hmr-dform', formAssociated: true }, () => () => html`<i>f</i>`);
  assert.equal(Field.formAssociated, true, 'CONTROL: the registered class is form-associated');
  const el = document.createElement('x-hmr-dform');
  document.body.append(el);
  await settle();
  reloads.length = 0;
  define({ tag: 'x-hmr-dform' }, () => () => html`<i>g</i>`);
  assert.deepEqual(reloads, [{ tag: 'x-hmr-dform', reason: 'formAssociated changed' }], 'hmr recorded it as form at the first define');
  el.remove();
});

test('one reload request per swap: two live elements of one tag ask once, and another tag asks for itself', async () => {
  customElements.define('x-hmr-form2', class extends HTMLElement {});
  customElements.define('x-hmr-form3', class extends HTMLElement {});
  const els = ['x-hmr-form2', 'x-hmr-form2', 'x-hmr-form3'].map((tag) => document.body.appendChild(document.createElement(tag)));
  reloads.length = 0;
  customElements.define('x-hmr-form2', class extends HTMLElement { static formAssociated = true; });
  customElements.define('x-hmr-form3', class extends HTMLElement { static formAssociated = true; });
  assert.deepEqual(reloads.map((r) => r.tag), ['x-hmr-form2', 'x-hmr-form3']);
  for (const el of els) el.remove();
});

test('a tag defined BEFORE hmr was wired refuses a redefine, by code', () => {
  assert.throws(() => define('x-hmr-early', () => () => html`<i></i>`), /hmr-defined-first/);
});

test('a component INSIDE another closed root is reached by a swap', async () => {
  define('x-hmr-inner', () => () => html`<b>in1</b>`);
  define({ tag: 'x-hmr-outer', shadow: 'closed' }, () => () => html`<x-hmr-inner></x-hmr-inner>`);
  const outer = document.createElement('x-hmr-outer');
  document.body.append(outer);
  await settle();
  let inner;
  define('x-hmr-inner', (host) => { inner = host; return () => html`<b>in2</b>`; });
  await settle();
  assert.ok(inner !== undefined, 'the inner element (inside a CLOSED root) was set up again');
  assert.equal(inner.textContent, 'in2');
  outer.remove();
});

test('development: tag-defined-again stays silent while hmr is wired', { skip: isProduction && 'the warning is development-only' }, async () => {
  const warns = [];
  const warn = console.warn;
  console.warn = (...args) => warns.push(args.join(' '));
  try {
    define('x-hmr-quiet', () => () => html`<b></b>`);
    define('x-hmr-quiet', () => () => html`<b></b>`);
  } finally {
    console.warn = warn;
  }
  assert.equal(realRepeat.filter((w) => TAG_DEFINED_AGAIN.test(w)).length, 1, `the control: a real repeat, unwired, is caught (${realRepeat.join(' | ')})`);
  assert.deepEqual(warns.filter((w) => TAG_DEFINED_AGAIN.test(w)), []);
});

test('a redefine while a RENDER IS PENDING: the new version renders once, nothing throws, the old render never lands', async () => {
  const s = createStore({ n: 1 });
  const counts = { oldRenders: 0, next: 0 };
  define('x-hmr-pend', () => () => (counts.oldRenders++, html`<b>old ${s.n}</b>`));
  const el = document.createElement('x-hmr-pend');
  document.body.append(el);
  await settle();
  assert.equal(counts.oldRenders, 1, 'CONTROL: the old version rendered');
  s.n = 2;
  define('x-hmr-pend', () => { counts.next++; return () => html`<b>new ${s.n}</b>`; });
  await settle();
  assert.deepEqual([counts.oldRenders, counts.next, el.textContent], [1, 1, 'new 2'], 'the queued old render did not run; the new one shows the write');
  el.remove();
});

test('no doubled INTERVAL or LISTENER after a swap: exactly one of each is live', async () => {
  const ticks = { old: 0, next: 0 }, heard = { old: 0, next: 0 };
  const version = (which) => () => {
    effect(() => { const id = setInterval(() => ticks[which]++, 5); return () => clearInterval(id); });
    effect(() => { const on = () => heard[which]++; window.addEventListener('x-hmr-ping', on); return () => window.removeEventListener('x-hmr-ping', on); });
    return () => html`<i>${which}</i>`;
  };
  define('x-hmr-timers', version('old'));
  const el = document.createElement('x-hmr-timers');
  document.body.append(el);
  await settle();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(ticks.old > 0, true, 'CONTROL: the old interval ran');
  define('x-hmr-timers', version('next'));
  await settle();
  const oldAt = ticks.old;
  window.dispatchEvent(new window.Event('x-hmr-ping'));
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual([ticks.old - oldAt, ticks.next > 0, heard.old, heard.next], [0, true, 0, 1], 'the old ones stopped; one new interval, one new listener');
  el.remove();
  await settle();
});

test('a component NESTED in a redefined one: no doubled children, the child works (recreated when the new template differs)', async () => {
  const s = createStore({ n: 1 });
  let childSetups = 0;
  define('x-hmr-kid', () => { childSetups++; return () => html`<i>${s.n}</i>`; });
  define('x-hmr-parent', () => () => html`<p>v1</p><x-hmr-kid></x-hmr-kid>`);
  const el = document.createElement('x-hmr-parent');
  document.body.append(el);
  await settle();
  assert.equal(childSetups, 1, 'CONTROL: the child set up');
  define('x-hmr-parent', () => () => html`<p>v2</p><x-hmr-kid></x-hmr-kid>`);
  await settle();
  s.n = 2;
  await settle();
  const kids = el.querySelectorAll('x-hmr-kid');
  assert.deepEqual([kids.length, el.querySelector('p').textContent, kids[0].textContent, childSetups], [1, 'v2', '2', 2], 'one child, live; set up again because the new template is a new template');
  el.remove();
  await settle();
});

test('a redefine of a component that owns a PORTAL: the old content removed exactly once, the new drawn once', async () => {
  const target = document.createElement('div');
  document.body.append(target);
  define('x-hmr-portal', () => { portal(target, () => html`<b>old</b>`); });
  const el = document.createElement('x-hmr-portal');
  document.body.append(el);
  await settle();
  assert.equal(target.textContent, 'old', 'CONTROL: drawn');
  define('x-hmr-portal', () => { portal(target, () => html`<b>new</b>`); });
  await settle();
  assert.deepEqual([target.textContent, target.querySelectorAll('b').length, target.childNodes.length], ['new', 1, 3], 'only the new range: two markers and one <b>');
  el.remove();
  await settle();
  assert.equal(target.childNodes.length, 0, 'removal takes it all');
  target.remove();
});
