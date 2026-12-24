/**
 * **`??` in the expression language is JavaScript's**: only `null` and `undefined` give way, the right side is read only
 * then, it stands where `||` stands, and beside `||` or `&&` it needs parentheses. JavaScript itself is the judge: every
 * generated expression answers what it answers there, or is refused where it is a syntax error there.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { extendSeeds } from './fuzz-seeds.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, interactions, settled, stateOf, renderDirectives } = await load('directives');
const { expressions, compileExpression } = await load('directives/expressions');
wireDirectives([interactions, expressions]);

const STATE = { n: null, u: undefined, z: 0, f: false, e: '', t: 'text', one: 1, two: 2 };
const NAMES = Object.keys(STATE);
const ask = (source) => {
  const asked = [];
  try {
    return { value: compileExpression(source)(([name]) => (asked.push(name), STATE[name])), asked };
  } catch (error) {
    return { code: error.code ?? String(error) };
  }
};
/** The same text in JavaScript, whose strict equality is ours. */
const judge = (source) => {
  const asked = [];
  let run;
  try {
    run = new Function('$', `return ${source.replace(/==/g, '===').replace(/!=(?!=)/g, '!==').replace(/\b[a-z]+\b/g, (name) => (NAMES.includes(name) ? `$('${name}')` : name))}`);
  } catch {
    return { code: 'syntax' };
  }
  return { value: run((name) => (asked.push(name), STATE[name])), asked };
};

test('null and undefined give way; 0, false and the empty text stay', () => {
  assert.deepEqual(NAMES.map((name) => ask(`${name} ?? 'else'`).value), ['else', 'else', 0, false, '', 'text', 1, 2]);
  assert.deepEqual(ask('one ?? two').asked, ['one'], 'the right side is not read where it is not needed');
  assert.equal(ask('n ?? u ?? z ?? one').value, 0);
  assert.equal(ask('n ?? one + two').value, 3);
  assert.equal(ask('one ?? z == z').value, 1, 'a comparison binds closer');
});

test('beside || or && it needs parentheses, and says so', () => {
  for (const source of ['n ?? one || two', 'n || one ?? two', 'n && one ?? two', 'n ?? one && two', 'n ?? one == one && two', 'n || one && two ?? t'])
    assert.equal(ask(source).code, 'nullish-mixed', source);
  for (const source of ['(n || one) ?? two', 'n ?? (one && two)', 'f || one ? n ?? two : t', 'max(n ?? 1, f || 2) && one']) assert.equal(ask(source).code, undefined, source);
});

test('generated expressions answer as JavaScript does, or are refused with it', () => {
  let same = 0, refused = 0, nullish = 0;
  for (const seed of extendSeeds([1, 2, 3])) {
    let state = seed;
    const rnd = (n) => ((state = (Math.imul(state, 1103515245) + 12345) >>> 0) >>> 8) % n;
    const pick = (list) => list[rnd(list.length)];
    const make = (depth) => {
      const kind = depth === 0 ? 0 : rnd(10);
      if (kind < 2) return pick(NAMES);
      if (kind === 2) return `(${make(depth - 1)})`;
      if (kind === 3) return `!${pick(NAMES)}`;
      if (kind === 4) return `${make(depth - 1)} ? ${make(depth - 1)} : ${make(depth - 1)}`;
      return `${make(depth - 1)}${pick([' ?? ', ' ?? ', '??', ' || ', ' && ', ' == ', ' + '])}${make(depth - 1)}`;
    };
    for (let i = 0; i < 4000; i++) {
      const source = make(1 + rnd(3));
      const [ours, theirs] = [ask(source), judge(source)];
      if (theirs.code) {
        assert.equal(ours.code, 'nullish-mixed', `seed ${seed}: ${source}`);
        refused++;
      } else {
        assert.deepEqual(ours, theirs, `seed ${seed}: ${source}`);
        same++;
        if (source.includes('??')) nullish++;
      }
    }
  }
  assert.ok(nullish > 2000 && refused > 500, `CONTROL: ${same} answered, ${nullish} of them with ??, ${refused} refused`);
});

test('on a page and on a server: the same text, and it follows the state', async () => {
  const markup = `<div data-vd-state="{ name: null, count: 0 }"><b data-vd-text="name ?? 'nobody'"></b><i data-vd-text="count ?? 'none'"></i></div>`;
  const texts = (host) => [...host.querySelectorAll('b, i')].map((el) => el.textContent);
  const served = document.createElement('div');
  served.innerHTML = markup;
  globalThis._$ssr$ = true;
  try {
    renderDirectives(served);
  } finally {
    delete globalThis._$ssr$;
  }
  const host = document.createElement('div');
  host.innerHTML = markup;
  document.body.append(host);
  await settled();
  assert.deepEqual(texts(host), ['nobody', '0']);
  assert.deepEqual(texts(served), texts(host));
  stateOf(host.firstElementChild).name = '';
  await settled();
  assert.deepEqual(texts(host), ['', '0']);
  stateOf(host.firstElementChild).name = 'Ada';
  await settled();
  assert.deepEqual(texts(host), ['Ada', '0']);
});
