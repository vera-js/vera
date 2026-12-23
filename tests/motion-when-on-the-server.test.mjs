/**
 * **A `when` is taken on the server as it is in the page**: motion asks `document` whether the text is a selector, of a
 * fragment that holds nothing, so the server's DOM and a browser's must agree on what is one.
 * Each row is served twice, over `parsePage`'s document and over jsdom's, each with its own `document` global. What an
 * engine takes is `tests/browser/selector-grammar.test.js`; jsdom is the net here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { parsePage } from '@verajs/ssr';
import { isProduction, load } from './dist.mjs';

const { motion } = await load('motion');
const { renderHostMotion } = await load('motion/host-ssr');
const PAGE = '<!doctype html><html><head><title>t</title></head><body><a class="card"><span></span></a></body></html>';
const serverDocument = globalThis.document;

/** One `when` served over `page` while `document` is `global`: how many elements, the rule's name, the sheet and the codes. */
const servedOver = (page, global, when) => {
  const span = page.querySelector('span');
  span.setAttribute('data-vd-motion', `{ play: 0.2, when: ${JSON.stringify(when)}, keyframes: { 'translate-x': '0, 6' } }`);
  globalThis.document = global;
  try {
    assert.equal(globalThis.document, global, 'CONTROL: motion asks the document this row is about');
    const { rendered, problems } = renderHostMotion(page, { wire: [motion({ play: 0.6 })] });
    const sheet = [...page.querySelectorAll('style')].map((style) => style.textContent).join('\n');
    return { rendered, name: span.getAttribute('data-vm-motion'), sheet, problems: JSON.stringify(problems) };
  } finally {
    globalThis.document = serverDocument;
  }
};
const onTheServer = (when) => servedOver(parsePage(PAGE), serverDocument, when);
const inThePage = (when) => {
  const page = new JSDOM(PAGE).window.document;
  return servedOver(page, page, when);
};

test('a state the server cannot answer is served with the name and the rules the page gives it', () => {
  for (const when of ['.open *', '.card:hover *', '.card:active *', '.card:focus-visible *', '.card:focus-within *', ':is(.a, .b) *', '.card:hover *, .card:focus-visible *']) {
    const server = onTheServer(when);
    assert.equal(server.rendered, 1, `${when}: ${server.problems}`);
    assert.match(server.name, /^vm[0-9a-z]{14}$/, when);
    assert.ok(server.sheet.includes(when), `${when} is in the sheet`);
    assert.deepEqual(server, inThePage(when), when);
  }
});

test('what motion refuses, and what is no selector, is refused on both and writes no rule', () => {
  for (const when of [
    '.card:has(.x) *', '.a:visited *', '.a:hoverr', '.a:hover){}body{', '.a:hover, .b[x="', '.a:hover) {} (', '.a:hover /*', '.a:is(.b', '.a[x="b',
    '.a:hover}', '.a:hover;', '.a:hover,', ':is(.a)) *', '.a:nth-child(2n', '.a{} *', '.1a:hover',
  ]) {
    const server = onTheServer(when);
    assert.equal(server.rendered, 0, `${when} was served`);
    assert.equal(server.name, null, when);
    assert.equal(server.sheet, '', `${when} wrote a rule`);
    /** Production reports no problem of an attribute's. */
    if (!isProduction) assert.notEqual(server.problems, '[]', `${when} is reported`);
    assert.deepEqual(server, inThePage(when), when);
  }
});
