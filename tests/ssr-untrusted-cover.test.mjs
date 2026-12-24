/**
 * **Where a `data-vd-untrusted` region ends, case by case**: `coveredIn` (`packages/ssr/src/vera/cover.ts`) reads tags and
 * builds no tree, so each row states what a parser says of the component after the region and what the reading answers.
 * Where the two differ the reading covers more, never less; `tests/ssr-untrusted-fuzz.test.mjs` asks the same of markup
 * nobody wrote by hand, and the cases it found are kept here.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const { coveredIn } = await import('../packages/ssr/dist/vera/cover.js');
const { freshScan, scanTag } = await import('../packages/ssr/dist/vera/tokenizer.js');
/** The component the markup belongs to, when nothing covers it. */
const HOST = { _attributes: new Map() };
const parser = new (new JSDOM().window.DOMParser)();

test('a host that is covered covers every component in it, whatever its markup says', () => {
  assert.equal(coveredIn('<x-c></x-c>', HOST), null, 'CONTROL: a free host, and markup without the marker');
  assert.equal(coveredIn('<x-c></x-c>', { _$covered$: true, _attributes: new Map() }), true, 'by where its tag stands');
  assert.equal(coveredIn('<x-c></x-c>', { _attributes: new Map([['data-vd-untrusted', '']]) }), true, 'by its own attribute');
});

/** [the markup, whether the component scan is to see a marked tag in it]; one on an end tag counts, since it only asks for the whole reading */
const SEEN = [
  ['<p data-vd-untrusted>', true],
  ['<P DATA-VD-Untrusted="">', true],
  ['<p title="a"data-vd-untrusted/>', true],
  ['<svg><g data-vd-untrusted></g></svg>', true],
  ['<p title="data-vd-untrusted">data-vd-untrusted</p><!-- <p data-vd-untrusted> -->', false],
  ['<p a<b data-vd-untrusted>', true],
  ['<p data-vd-untrusted data-vd-untrusted>', true],
  ['</p data-vd-untrusted>', true],
  ['<p <data-vd-untrusted>', false],
  ['<p data-vd-untruster>', false],
];

test('the component scan says whether a tag is marked, whatever the tag is', () => {
  for (const [markup, marked] of SEEN) {
    const tags = [];
    scanTag(markup, freshScan(0), undefined, tags);
    assert.equal(tags.marked === true, marked, markup);
  }
});

/** [what, the markup before the component, whether a parser puts the component on or under the marker, the reading's answer] */
const ROWS = [
  ['a region closed as written', '<div data-vd-untrusted><p>a</p></div>', false, false],
  ['a </form> after a <b> its start tag ended with the <p>: the <b> opens again inside the form and stays', '<p><b><form data-vd-untrusted>a</form>', true, true],
  ['the same form, marked inside another region', '<p><b><x-box data-vd-untrusted><form data-vd-untrusted>a</form></x-box>', true, true],
  ['a </form> after a <b> left open further up', '<div><b></div><form data-vd-untrusted>a</form>', true, true],
  ['a </form> with every <b> before it closed', '<p><b>a</b></p><form data-vd-untrusted><b>a</b></form>', false, false],
  ['a form in a form: in a table its end tag uses up the outer one, which never closes', '<form data-vd-untrusted><table><form></form></table></form>', true, true],
  ['a </ul> that a browser ignores, over a marked <li>: the <button> inside ended the <ul> already', '<button><ul data-vd-untrusted><li><button></button></li><li data-vd-untrusted></ul>', true, true],
  ['a marked <body>: its end tag ends nothing, what follows goes into it', '<body data-vd-untrusted><p>a</p></body>', true, true],
  ['a marked <html>, the same', '<html data-vd-untrusted><body><p>a</p></body></html>', true, true],
  ['a </body> inside a region ends nothing there either', '<div data-vd-untrusted></body><p>a</p></div>', false, false],
  ['a marked element that is never closed', '<div data-vd-untrusted><p>a</p>', true, true],
  ['a marked element its parent closes: a parser ends it there, the reading goes on to the end', '<section><div data-vd-untrusted></section>', false, true],
  ['a marked <li> without its end tag', '<ul><li data-vd-untrusted>a</ul>', false, true],
];

for (const [what, before, inside, covered] of ROWS)
  test(`${what}: ${covered ? 'covered' : 'free'}`, () => {
    const markup = `${before}<x-c></x-c>`;
    const { body } = parser.parseFromString(`<!doctype html><body>${markup}`, 'text/html');
    assert.equal(body.querySelector('x-c').closest('[data-vd-untrusted]') !== null, inside, 'CONTROL: the parser');
    assert.equal(coveredIn(markup, HOST).has(before.length), covered);
  });

test('a marked <body> after a component: a browser puts the marker on the body already open, so the one before it is covered', () => {
  const markup = '<x-c></x-c><body data-vd-untrusted><p>a</p>';
  const { body } = parser.parseFromString(`<!doctype html><body>${markup}`, 'text/html');
  assert.equal(body.querySelector('x-c').closest('[data-vd-untrusted]'), body, 'CONTROL: the parser');
  assert.equal(coveredIn(markup, HOST).has(0), true);
});
