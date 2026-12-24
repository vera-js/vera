/**
 * **An object inside `data-vd-state` is data, whichever grammar reads the attribute.** With the `expressions` pack its
 * values are expressions; the seed kept them unread, so `cart.total` was a parsed node and a text over it wrote
 * `[object Object]`. The base grammar's rows come first here: the pack replaces the parser for the whole page.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, interactions, parseValue, settled, stateOf, renderDirectives } = await load('directives');
const { expressions } = await load('directives/expressions');
const doc = dom.window.document;
wireDirectives([interactions]);

const mount = async (markup) => {
  const host = doc.createElement('div');
  host.innerHTML = markup;
  doc.body.append(host);
  await settled();
  return host;
};
const texts = (host) => [...host.querySelectorAll('[data-vd-text]')].map((node) => node.textContent);

const FLAT_AND_NESTED = `<div data-vd-state="{ flat: 4, cart: { total: 4, in: { deep: 'x' } } }">
  <i data-vd-text="flat"></i><i data-vd-text="cart.total"></i><i data-vd-text="cart.in.deep"></i></div>`;
const TWO_ALIKE = '<p data-vd-state="{ cart: { total: 4 } }"></p><p data-vd-state="{ cart: { total: 4 } }"></p>';
/** Written in place, as an action may: the other element's object is another object. */
const apart = async () => {
  const [one, two] = (await mount(TWO_ALIKE)).children;
  stateOf(one).cart.total = 9;
  assert.deepEqual([stateOf(one).cart.total, stateOf(two).cart.total], [9, 4]);
};

test('the base grammar: a nested object is read, and is its element\'s own', async () => {
  assert.deepEqual(texts(await mount(FLAT_AND_NESTED)), ['4', '4', 'x']);
  await apart();
});

test('with expressions: a nested object is read, and is its element\'s own', async () => {
  wireDirectives([expressions]);
  assert.deepEqual(texts(await mount(FLAT_AND_NESTED)), ['4', '4', 'x']);
  await apart();
});

test('with expressions: a nested value reads the keys before it and the state above', async () => {
  const host = await mount(`<div data-vd-state="{ rate: 2 }"><div data-vd-state="{ price: 20, qty: 3, sum: { total: price * qty, taxed: price * qty * rate } }">
    <i data-vd-text="sum.total"></i><i data-vd-text="sum.taxed"></i></div></div>`);
  assert.deepEqual(texts(host), ['60', '120']);
});

test('with expressions: objects in an array, and an array in an object', async () => {
  const host = await mount(`<div data-vd-state="{ name: 'ada', people: [{ name: name, at: { x: 1 + 1 } }], box: { list: [name, 2] } }"></div>`);
  const { people, box } = stateOf(host.firstElementChild);
  assert.deepEqual([people[0].name, people[0].at.x, ...box.list], ['ada', 2, 'ada', 2]);
});

test('with expressions: a nested key named kind is a key', async () => {
  assert.deepEqual(texts(await mount(`<div data-vd-state="{ item: { kind: 'book', n: 2 } }"><i data-vd-text="item.kind"></i><i data-vd-text="item.n"></i></div>`)), ['book', '2']);
});

test('with expressions: a path to an object in the state above gives that object, nested or not', async () => {
  const host = await mount('<div data-vd-state="{ user: { name: \'ada\' } }"><div data-vd-state="{ flat: user, held: { user: user } }"><i data-vd-text="held.user.name"></i></div></div>');
  const [outer, inner] = [stateOf(host.firstElementChild), stateOf(host.querySelector('i'))];
  assert.equal(inner.flat === outer.user, true, 'CONTROL: flat');
  assert.equal(inner.held.user === outer.user, true, 'nested');
  outer.user.name = 'bea';
  await settled();
  assert.deepEqual(texts(host), ['bea'], 'and a change to it is seen');
});

test('the server pass writes what the browser does', async () => {
  const host = doc.createElement('div');
  host.innerHTML = FLAT_AND_NESTED + '<div data-vd-state="{ price: 20, sum: { total: price * 3 } }"><i data-vd-text="sum.total"></i></div>';
  globalThis._$ssr$ = true;
  try {
    renderDirectives(host);
  } finally {
    delete globalThis._$ssr$;
  }
  assert.deepEqual(texts(host), ['4', '4', 'x', '60']);
});

/** The seed tells an author's object from a node of the parser's by its prototype, so that a key named `kind` is a key: a node with none would be stored as data. */
test('both parsers: an object that was written has no prototype, and a path or an expression has one', () => {
  let parseTier;
  /** Last in this file: it wires the pack to an engine that is none. */
  expressions({ _$seams$: true, seam: () => ({ push: (connect) => connect({ setParse: (parse) => (parseTier = parse), setEvalExpr() {}, action() {} }) }) });
  const nodes = [parseValue('a.b'), parseValue('!a'), parseValue('@a'), parseValue('{ x: a }').x, parseTier('a.b'), parseTier('a + 1'), parseTier('[a]'), parseTier('{ x: a }').x];
  assert.deepEqual(nodes.map(({ kind }) => kind), ['path', 'path', 'path', 'path', 'expr', 'expr', 'expr', 'expr'], 'CONTROL: these are nodes');
  assert.deepEqual(nodes.map((node) => Object.getPrototypeOf(node) === Object.prototype), nodes.map(() => true));
  const written = [parseValue('{ x: { kind: 1 } }'), parseValue('{ x: { kind: 1 } }').x, parseTier('{ x: { kind: 1 } }'), parseTier('{ x: { kind: 1 } }').x];
  assert.deepEqual(written.map((object) => Object.getPrototypeOf(object)), [null, null, null, null]);
});
