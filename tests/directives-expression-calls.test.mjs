/**
 * **`@verajs/directives/compile`: `compileExpression(source, { call })` hands a caller the names it does not know**, dotted ones too, and reads a field
 * of what the caller answers. An attribute has no such door: there a name alone is an action, and a dotted call is refused.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { compileExpression } = await load('directives/compile');

const STATE = { slug: 'home', n: 2, a: { b: 3 } };
const read = ([head, ...rest]) => rest.reduce((value, name) => value?.[name], STATE[head]);
/** What the expression gives, and each call it made. */
const run = (source, answer = (name) => ({ name, rows: [{ title: 'first' }], n: 5 })) => {
  const calls = [];
  const value = compileExpression(source, { call: (name, args) => (calls.push([name, args]), answer(name, args)) })(read);
  return { value, calls };
};
const code = (source, options) => {
  try { compileExpression(source, options); } catch (error) { return error.code; }
  return 'compiled';
};

test('a name the language does not hold goes to `call`, with its arguments read', () => {
  assert.deepEqual(run('price(n + 1, slug)').calls, [['price', [3, 'home']]]);
  assert.deepEqual(run("cms.entries.get('page', slug)").calls, [['cms.entries.get', ['page', 'home']]]);
  assert.deepEqual(run('inner(outer.of(1))', (name) => name).calls, [['outer.of', [1]], ['inner', ['outer.of']]], 'the inside first');
  assert.deepEqual(run('max(n, 7)'), { value: 7, calls: [] }, "the language's own functions stay its own");
  assert.deepEqual(run('n > 5 && cms.get()'), { value: false, calls: [] }, 'what is not reached is not called');
});

test('a field of an answer is read, own properties alone', () => {
  assert.equal(run('cms.get().rows.0.title').value, 'first');
  assert.equal(run('get().n * 2 + 1').value, 11);
  assert.equal(run('get().n - 1').value, 4);
  assert.equal(run("get().missing.deeper ?? 'none'").value, 'none');
  assert.equal(run('get().n', () => null).value, undefined);
  assert.equal(run('get().length', () => 'text').value, undefined, 'a text has no fields');
  assert.equal(run('get().toString').value, undefined, 'nor is anything read off a prototype');
  assert.equal(run('get().hidden', () => Object.create({ hidden: 1 })).value, undefined);
});

test('refused where the text is read: names that reach a prototype, and a field left out', () => {
  const call = { call: () => ({}) };
  for (const source of ['a.constructor(1)', 'constructor.of(1)', 'a.__proto__(1)', 'get().constructor', 'get().a.prototype'])
    assert.equal(code(source, call), 'name-forbidden', source);
  for (const source of ['get().', 'get()..a', 'get().a.', 'get().a(1)', 'cms..get()', '.get()', '@a.get()'])
    assert.notEqual(code(source, call), 'compiled', source);
});

test('without `call` nothing is new: a dotted call and a field of an answer are refused', () => {
  for (const source of ['cms.get()', 'max(1).a', 'get().a']) {
    assert.equal(code(source), 'expr-trailing', source);
    assert.equal(code(source, {}), 'expr-trailing', source);
  }
  assert.throws(() => compileExpression('price(1)')(read), (error) => error.code === 'unknown-action');
});

test("a page's pack takes no `call`: one it is handed is not asked", async () => {
  for (const entry of ['directives/expressions', 'directives']) {
    const { compileExpression: own } = await load(entry);
    const asked = [];
    const call = (name) => asked.push(name);
    for (const source of ['cms.get()', 'max(1).a']) assert.throws(() => own(source, { call }), (error) => error.code === 'expr-trailing', source);
    assert.throws(() => own('price(1)', { call })(read), (error) => error.code === 'unknown-action');
    assert.equal(own('max(n, 7)', { call })(read), 7);
    assert.deepEqual(asked, []);
  }
});

test('an attribute has no such door', async () => {
  const { wireDirectives, interactions, expressions, settled, rejections } = await load('directives');
  const { warn } = console;
  console.warn = () => {};
  try {
    wireDirectives([interactions, expressions]);
    /** Compiled with a `call` first: the text is read again for the attribute, never taken from here. */
    for (const source of ['cms.get()', 'get().a']) {
      compileExpression(source, { call: () => 'called' })(read);
      const host = dom.window.document.createElement('div');
      host.innerHTML = `<i data-vd-text="${source}"></i>`;
      dom.window.document.body.append(host);
      await settled();
      assert.deepEqual([host.firstChild.textContent, rejections(host.firstChild).map((r) => r.code)], ['', ['expr-trailing']], source);
    }
  } finally {
    console.warn = warn;
  }
});
