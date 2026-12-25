/**
 * **`@verajs/directives/compile`: `compileExpression(source, { missing })` is asked where arithmetic or a function of the language is about to work on
 * `null` or `undefined`**, with the operator or the function and its place in the source. What it answers stands in; it may throw. Without it, and in an
 * attribute, every expression answers as it did.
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

/** `gone` is not there and `empty` is null: two kinds of nothing. */
const STATE = { n: 6, name: 'Ada', zero: 0, blank: '', no: false, empty: null, a: { b: 2 } };
const read = ([head, ...rest]) => rest.reduce((value, name) => value?.[name], STATE[head]);
/** What the expression gives, and what was asked. */
const run = (source, answer = () => 3, more = {}) => {
  const asked = [];
  const value = compileExpression(source, { ...more, missing: (...given) => (asked.push(given), answer(...given)) })(read);
  return { value, asked };
};

test('each operator asks for each side that is null or undefined, and the answer stands in for it', () => {
  const want = { '+': [9, 9], '-': [3, -3], '*': [18, 18], '/': [2, 0.5], '%': [0, 3] };
  for (const [op, [right, left]] of Object.entries(want))
    for (const nothing of ['gone', 'empty']) {
      assert.deepEqual(run(`n ${op} ${nothing}`), { value: right, asked: [[op, 2]] }, `n ${op} ${nothing}`);
      assert.deepEqual(run(`${nothing} ${op} n`), { value: left, asked: [[op, nothing.length + 1]] }, `${nothing} ${op} n`);
    }
  assert.deepEqual(run('gone + empty'), { value: 6, asked: [['+', 5], ['+', 5]] }, 'both sides, the left first');
  assert.deepEqual(run("'Dear ' + gone", () => 'friend').value, 'Dear friend');
});

test('the unary minus asks, and a number written with one does not', () => {
  assert.deepEqual(run('-gone'), { value: -3, asked: [['-', 0]] });
  assert.deepEqual(run('n * -empty'), { value: -18, asked: [['-', 4]] });
  assert.deepEqual(run('-5 + n'), { value: 1, asked: [] });
});

test('0, an empty text and false are values: nobody is asked', () => {
  for (const [source, value] of [['zero + 1', 1], ["blank + 'x'", 'x'], ['no + 1', 1], ['-zero + 1', 1], ['len(blank)', 0], ['a.b + 1', 3]])
    assert.deepEqual(run(source), { value, asked: [] }, source);
});

test('a chain asks once for each side that is not there, and not again for the answer', () => {
  assert.deepEqual(run('gone + 1 + empty'), { value: 7, asked: [['+', 5], ['+', 9]] });
  assert.deepEqual(run('(gone + 1) * 2'), { value: 8, asked: [['+', 6]] });
  assert.deepEqual(run('n + gone * 2'), { value: 12, asked: [['*', 9]] });
  assert.deepEqual(run('(no ? 1 : gone) + 1'), { value: 4, asked: [['+', 16]] }, 'what a ternary came to is a side as any other');
});

test('each function of the language asks for each argument that is not there', () => {
  const want = { abs: 3, min: 3, max: 3, round: 3, floor: 3, ceil: 3, len: NaN, upper: '3', lower: '3' };
  for (const [name, value] of Object.entries(want))
    for (const nothing of ['gone', 'empty']) assert.deepEqual(run(`${name}(${nothing})`), { value, asked: [[name, 0]] }, `${name}(${nothing})`);
  assert.deepEqual(run('min(1, gone)', () => 0), { value: 0, asked: [['min', 0]] }, 'for its second alone');
  assert.deepEqual(run('1 + max(gone, empty)'), { value: 4, asked: [['max', 4], ['max', 4]] });
  assert.deepEqual(run('len(gone)', () => 'four').value, 4);
});

test('what has an answer for nothing never asks: comparisons, !, &&, ||, ?? and the ternary', () => {
  for (const [source, value] of [
    ['empty == null', true], ['gone != null', true], ['gone < 1', false], ['empty <= 0', true], ['gone > 1', false], ['empty >= 0', true],
    ['!gone', true], ['gone && 1', undefined], ['empty || 1', 1], ['gone ?? 1', 1], ['gone ? 1 : 2', 2], ['gone', undefined],
    ['(gone ?? 1) + 1', 2], ['(empty || 4) * 2', 8], ['upper(gone ?? name)', 'ADA'], ['[gone, empty]', [undefined, null]],
  ]) assert.deepEqual(run(source), { value, asked: [] }, source);
});

test('what is not reached is not asked for', () => {
  assert.deepEqual(run('no && gone + 1'), { value: false, asked: [] });
  assert.deepEqual(run('no ? gone + 1 : 5'), { value: 5, asked: [] });
});

test("the arguments of `call` go as they are, and what it answers is a side as any other", () => {
  const given = [];
  const call = (name, args) => (given.push([name, args]), null);
  assert.deepEqual(run('price(gone, empty)', undefined, { call }), { value: null, asked: [] });
  assert.deepEqual(given, [['price', [undefined, null]]]);
  assert.deepEqual(run('price(n) + 1', undefined, { call }), { value: 4, asked: [['+', 9]] });
  assert.deepEqual(run('price(gone + 1)', undefined, { call }).asked, [['+', 11]], 'arithmetic inside an argument asks');
});

test('a throw reaches whoever evaluates, and compiling asks nothing', () => {
  const refuse = (name, at) => { throw new RangeError(`${name} at ${at}`); };
  const evaluate = compileExpression("'Dear ' + gone", { missing: refuse });
  assert.throws(() => evaluate(read), { name: 'RangeError', message: '+ at 8' });
  assert.equal(compileExpression("'Dear ' + name", { missing: refuse })(read), 'Dear Ada');
});

test('CONTROL: without `missing` every expression answers as it did', () => {
  for (const [source, value] of [
    ["'Dear ' + empty", 'Dear null'], ["'Dear ' + gone", 'Dear undefined'], ['empty + 1', 1], ['gone + 1', NaN], ['-empty', -0], ['len(empty)', NaN],
    ['upper(gone)', ''], ['min(1, empty)', 0], ['n / empty', Infinity],
  ]) assert.deepEqual(compileExpression(source)(read), value, source);
});

test('the length of the source has no limit here: past the 4,096 characters of an attribute it compiles', () => {
  const source = `1${'+1'.repeat(3000)}`;
  assert.ok(source.length > 4096);
  assert.equal(compileExpression(source)(read), 3001);
});
