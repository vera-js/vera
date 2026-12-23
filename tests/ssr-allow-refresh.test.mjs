/**
 * **A server and `allowRefresh`** (`tests/allow-refresh.test.mjs` holds the two clients): the page's one wiring serves both
 * sides. `allowRefresh(true)` serves a bound refresh as the client writes it; a function is refused on the server, which has
 * no page address to resolve the target against. With neither, nothing is served, as before the option.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { serializeTemplate } from '@verajs/ssr';
import { html, wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { allowRefresh } from '@verajs/renderer/allow-refresh';

const TEMPLATES = {
  whole: (v) => html`<meta http-equiv="refresh" content=${v}>`,
  later: (v) => html`<meta content=${v} http-equiv=REFRESH>`,
  encoded: (v) => html`<meta http-equiv="refres&#104;" content="0;url=${v}">`,
  policy: (v) => html`<meta http-equiv="content-security-policy" content=${v}>`,
  named: (v) => html`<meta name="description" content=${v}>`,
  bound: (v) => html`<meta http-equiv=${v} content="0;url=/x">`,
};
/** What each serves for `value`, and what was said. */
const served = (value) => {
  const lines = [];
  const { warn } = console;
  console.warn = (...parts) => lines.push(parts.join(' '));
  try {
    return [Object.fromEntries(Object.entries(TEMPLATES).map(([name, template]) => [name, serializeTemplate(template(value))])), lines.filter((line) => line.includes('refresh-refused')).length];
  } finally {
    console.warn = warn;
  }
};
const NONE = {
  whole: '<meta http-equiv="refresh">',
  later: '<meta http-equiv=REFRESH>',
  encoded: '<meta http-equiv="refres&#104;">',
  policy: '<meta http-equiv="content-security-policy">',
  bound: '<meta content="0;url=/x">',
};

test('no option: no instruction is served, and a named meta is', () => {
  assert.deepEqual(served('5'), [{ ...NONE, named: '<meta name="description" content="5">' }, 0]);
});

test('allowRefresh(true): a refresh is served, another http-equiv and a bound one are not, nor a script or data target', () => {
  wire([renderer({ allowRefresh: allowRefresh(true) })]);
  assert.deepEqual(served('5'), [
    {
      ...NONE,
      whole: '<meta http-equiv="refresh" content="5">',
      later: '<meta content="5" http-equiv=REFRESH>',
      encoded: '<meta http-equiv="refres&#104;" content="0;url=5">',
      named: '<meta name="description" content="5">',
    },
    0,
  ]);
  for (const target of ['javascript:go()', 'data:text/html,x', ' JAVA\tscript:go()']) {
    assert.equal(served(target)[0].encoded, NONE.encoded, target);
    assert.equal(served(`0;url=${target}`)[0].whole, NONE.whole, target);
  }
  assert.equal(served(null)[0].whole, NONE.whole, 'nothing bound, nothing served');
});

test('a function is refused on the server, and said, whatever it would answer', () => {
  let asked = 0;
  wire([renderer({ allowRefresh: allowRefresh(() => (asked++, true)) })]);
  const [pages, said] = served('https://page.example/next');
  assert.equal(pages.encoded, NONE.encoded);
  assert.equal(pages.later, NONE.later);
  assert.equal(said, 3, 'one for each refresh');
  assert.equal(asked, 0);
});
