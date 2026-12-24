/**
 * **`{ cart.total: 0 }` writes through a path.** The object at the root key is copied along the path and written back
 * whole, so everything that compares it (`watch`, `persist`, a reader of a value it did not hold yet) sees the change,
 * and an object someone kept is never changed under them.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'localStorage',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, interactions, settled, stateOf, rejections, renderDirectives } = await load('directives');
const { expressions } = await load('directives/expressions');
const doc = dom.window.document;
wireDirectives([interactions, expressions]);

/** The refusals and warnings are what some rows read; none may reach the output. */
console.warn = () => {};

const mount = async (markup) => {
  const host = doc.createElement('div');
  host.innerHTML = markup;
  doc.body.append(host);
  await settled();
  return host;
};
const press = async (host) => {
  for (const button of host.querySelectorAll('button')) button.click();
  await settled();
};
const texts = (host) => [...host.querySelectorAll('[data-vd-text]')].map((node) => node.textContent);
const codes = (host) => [host, ...host.querySelectorAll('*')].flatMap((el) => rejections(el).map((r) => r.code));

test('a path is written, and what stands beside it stays the same object', async () => {
  const host = await mount(`<div data-vd-state="{ cart: { total: 4, in: { deep: 'x', kept: 1 }, side: { a: 1 } } }">
    <button data-vd-on-click="{ cart.total: cart.total + 1, cart.in.deep: 'y' }"></button>
    <i data-vd-text="cart.total"></i><i data-vd-text="cart.in.deep"></i><i data-vd-text="cart.in.kept"></i></div>`);
  const state = stateOf(host.firstElementChild);
  const before = state.cart;
  const side = state.cart.side;
  await press(host);
  assert.deepEqual(texts(host), ['5', 'y', '1']);
  assert.deepEqual([before.total, before.in.deep], [4, 'x'], 'the object held before is as it was');
  assert.notEqual(state.cart, before);
  assert.equal(state.cart.side, side);
  assert.deepEqual(codes(host), []);
});

test('watch on the root key runs, and persist saves the change', async () => {
  localStorage.clear();
  const host = await mount(`<div data-vd-state="{ cart: { total: 4 }, runs: 0 }" data-vd-persist="cart">
    <u data-vd-watch="{ cart: { runs: runs + 1 } }"></u>
    <button data-vd-on-click="{ cart.total: 9 }"></button></div>`);
  await press(host);
  const stored = Object.keys(localStorage).map((key) => localStorage.getItem(key));
  assert.equal(stateOf(host.firstElementChild).runs, 1);
  assert.ok(stored.some((text) => text.includes('9')), `persist: ${stored}`);
  assert.deepEqual(codes(host), []);
});

test('a value the object does not hold yet reaches its reader', async () => {
  const host = await mount(`<div data-vd-state="{ todo: { title: 'a' } }">
    <button data-vd-on-click="{ todo.done: !todo.done }"></button><i data-vd-text="todo.done ? 'done' : 'open'"></i></div>`);
  assert.deepEqual(texts(host), ['open']);
  await press(host);
  assert.deepEqual(texts(host), ['done']);
});

test('a place in a list is written, and a place it does not have is refused', async () => {
  const host = await mount(`<div data-vd-state="{ rows: [{ n: 1 }, { n: 2 }] }">
    <button data-vd-on-click="{ rows.1.n: 7 }"></button><i data-vd-text="rows.0.n"></i><i data-vd-text="rows.1.n"></i></div>`);
  const state = stateOf(host.firstElementChild);
  const first = state.rows[0];
  await press(host);
  assert.deepEqual(texts(host), ['1', '7']);
  assert.ok(Array.isArray(state.rows));
  assert.equal(state.rows[0], first);
  for (const key of ['rows.2', 'rows.5.n', 'rows.length', 'rows.push']) state[key] = 0;
  assert.equal(state.rows.length, 2);
  assert.deepEqual(codes(host), Array(4).fill('key-not-writable'));
});

test('the page store takes a path as well', async () => {
  const host = await mount(`<div data-vd-state="{ x: 1 }"><button data-vd-on-click="{ @box: { n: 1, m: 2 } }"></button>
    <i data-vd-text="@box.n"></i><i data-vd-text="@box.m"></i></div>`);
  await press(host);
  stateOf(host.firstElementChild)['@box.n'] = 5;
  await settled();
  assert.deepEqual(texts(host), ['5', '2']);
});

test('refused by name, and nothing is written: a missing step, a text, a Date, `__proto__`', async () => {
  const host = await mount(`<div data-vd-state="{ a: { b: null, s: 'text' }, n: 1 }"></div>`);
  const state = stateOf(host.firstElementChild);
  const day = new Date(0);
  state.a = { b: null, s: 'text', day };
  const a = state.a;
  const wrong = ['a.b.c', 'a.none.c', 'a.s.length', 'a.day.x', 'n.x', 'gone.x', 'a.__proto__', 'a.__proto__.x', '@__proto__.x', '@constructor.x'];
  for (const key of wrong) state[key] = { bad: 1 };
  assert.equal(state.a, a);
  assert.equal({}.x, undefined);
  assert.equal(state.a.bad, undefined);
  assert.deepEqual(codes(host), wrong.map(() => 'key-not-writable'));
});

test('writing the value that is there writes nothing', async () => {
  const host = await mount(`<div data-vd-state="{ a: { n: 1 } }"><button data-vd-on-click="{ a.n: 1 }"></button></div>`);
  const state = stateOf(host.firstElementChild);
  const a = state.a;
  await press(host);
  assert.equal(state.a, a);
});

test('a write inside a hook does not subscribe it to what it copies', async () => {
  let applied = 0;
  wireDirectives([{ name: 'writes', value: 'literal', apply: (el, value, ctx) => {
    applied++;
    ctx.get('go');
    ctx.set('runs.n', 5);
  } }]);
  const host = await mount('<div data-vd-state="{ go: 0, runs: { n: 0, other: 1 } }"><u data-vd-writes="x"></u></div>');
  const state = stateOf(host.firstElementChild);
  assert.deepEqual([applied, state.runs.n], [1, 5]);
  state['runs.n'] = 0;
  state['runs.other'] = 2;
  await settled();
  assert.deepEqual([applied, state.runs.n], [1, 0], 'nobody asked it to run');
  state.go = 1;
  await settled();
  assert.deepEqual([applied, state.runs.n], [2, 5], 'CONTROL: what it reads runs it');
});

test('an edit field over a path writes it', async () => {
  const host = await mount(`<div data-vd-state="{ todo: { title: 'a' } }"><input data-vd-sync="todo.title"><i data-vd-text="todo.title"></i></div>`);
  const input = host.querySelector('input');
  assert.equal(input.value, 'a');
  input.value = 'b';
  input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await settled();
  assert.deepEqual(texts(host), ['b']);
  assert.deepEqual(codes(host), []);
});

test('the server pass settles', async () => {
  const host = doc.createElement('div');
  host.innerHTML = `<div data-vd-state="{ a: { n: 1 } }"><i data-vd-text="a.n"></i></div>`;
  globalThis._$ssr$ = true;
  try {
    renderDirectives(host);
    stateOf(host.firstElementChild)['a.n'] = 2;
    renderDirectives(host);
  } finally {
    delete globalThis._$ssr$;
  }
  assert.deepEqual(texts(host), ['2']);
  assert.deepEqual(codes(host), []);
});

test('a key declared with a dot in its name is said, since nothing reads it', async () => {
  const host = await mount(`<div data-vd-state="{ 'user.name': 'a', user: { name: 'b' } }"><i data-vd-text="user.name"></i></div>`);
  assert.deepEqual(texts(host), ['b'], 'a read walks the path');
  assert.deepEqual(codes(host), process.env.VERA_DIST === 'production' ? [] : ['state-dotted-key']);
});
