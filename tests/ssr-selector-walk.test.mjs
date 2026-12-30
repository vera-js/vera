/**
 * **A selector's walk goes back**: the nearest ancestor or earlier sibling that passes a step is not always the one the rest of the selector needs. The walk
 * kept it and answered nothing, with nothing said. jsdom is the oracle for these plain steps.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import '@verajs/ssr';
import { extendSeeds } from './fuzz-seeds.mjs';

const real = new JSDOM('<!doctype html><body></body>').window.document;
const hostIn = (doc, markup) => {
  const host = doc.createElement('div');
  host.innerHTML = markup;
  return host;
};
const ids = (host, selector) => [...host.querySelectorAll(selector)].map((element) => element.getAttribute('id')).join(',');

const NESTED = '<div class="x" id="1"><div class="b" id="2"><p id="3"><i class="b" id="4"><u class="c" id="5"></u></i></p></div></div>';
const BESIDE = '<b class="a" id="1"></b><b class="m" id="2"></b><b class="m" id="3"></b><b class="c" id="4"><i id="5"></i></b>';
for (const [markup, selector, expected] of [
  [NESTED, '.x > .b .c', '5'],
  [NESTED, '.x > .b u', '5'],
  [BESIDE, '.a + .m ~ .c', '4'],
  [BESIDE, '.a + .m ~ .c > i', '5'],
  [NESTED, '.b .c', '5'],
  [NESTED, 'p > .b .b', ''],
  [BESIDE, '.c ~ .m', ''],
])
  test(`${selector} answers ${expected || 'nothing'}`, () => {
    assert.equal(ids(hostIn(document, markup), selector), expected);
    assert.equal(ids(hostIn(real, markup), selector), expected, 'and so does jsdom');
  });

test('an SVG element is asked by its name as it is, and an HTML one in any case', () => {
  const host = hostIn(document, '<svg><linearGradient id="g"></linearGradient><foreignObject id="f"><p id="p"></p></foreignObject></svg><LI id="l"></LI>');
  for (const [selector, expected] of [['linearGradient', 'g'], ['svg > foreignObject', 'f'], ['foreignObject P', 'p'], ['LI', 'l'], ['li', 'l'], ['lineargradient', '']])
    assert.equal(ids(host, selector), expected, selector);
});

const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (t ^ (t >>> 14)) >>> 0;
};
const PARTS = ['b', 'i', 'u', '.p', '.q', 'b.p', '*', ':not(.p)'];
const JOINS = [' ', ' > ', ' + ', ' ~ '];

test('two to five steps over random trees answer as jsdom does', () => {
  let found = 0;
  for (const seed of extendSeeds([1, 2])) {
    const random = seeded(seed);
    const upTo = (n) => random() % n;
    let id = 0;
    const tree = (depth) =>
      Array.from({ length: 1 + upTo(4) }, () => {
        const name = ['b', 'i', 'u'][upTo(3)];
        return `<${name} id="${++id}" class="${'pq'[upTo(2)]}">${depth > 0 ? tree(depth - 1) : ''}</${name}>`;
      }).join('');
    for (let i = 0; i < 150; i++) {
      const markup = tree(3);
      const [ours, theirs] = [hostIn(document, markup), hostIn(real, markup)];
      for (let j = 0; j < 8; j++) {
        let selector = PARTS[upTo(PARTS.length)];
        for (let more = 1 + upTo(4); more > 0; more--) selector += JOINS[upTo(JOINS.length)] + PARTS[upTo(PARTS.length)];
        const answer = ids(theirs, selector);
        if (answer !== '') found++;
        assert.equal(ids(ours, selector), answer, `seed ${seed}: ${selector} over ${markup}`);
      }
    }
  }
  assert.ok(found > 1000, `${found} questions found something`);
});

test('going back stops where nothing further up or before can help', () => {
  const deep = hostIn(document, `${'<b data-k>'.repeat(60)}<i></i>${'</b>'.repeat(60)}`);
  const wide = hostIn(document, `${'<b data-k></b>'.repeat(60)}<i></i>`);
  const reads = (host, selector) => {
    const [first] = host.querySelectorAll('b');
    const prototype = Object.getPrototypeOf(first);
    const { getAttribute } = prototype;
    let count = 0;
    prototype.getAttribute = function (name) {
      if (name === 'data-k') count++;
      return getAttribute.call(this, name);
    };
    try {
      assert.equal(host.querySelectorAll(selector).length, 0);
    } finally {
      delete prototype.getAttribute;
      if (prototype.getAttribute !== getAttribute) prototype.getAttribute = getAttribute;
    }
    return count;
  };
  for (const [host, selector] of [[deep, 'u [data-k] [data-k] [data-k] i'], [wide, 'u ~ [data-k] ~ [data-k] ~ [data-k] ~ i'], [wide, 'u [data-k] ~ [data-k] ~ [data-k] ~ i']]) {
    const count = reads(host, selector);
    assert.ok(count >= 3 && count <= 200, `${selector}: ${count} reads over 60 elements`);
  }
});
