/**
 * **`refreshTarget`: where a `<meta http-equiv="refresh">`'s content navigates**, by HTML's shared declarative refresh
 * steps. Each row is a step of the standard; `tests/browser/refresh-target.test.js` holds the same contents to where
 * three engines go. A plain object stands in for the document: only its `URL` and `baseURI` are read.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { isProduction } from './dist.mjs';
import { CONTENTS } from './fixtures/refresh-contents.mjs';

const { refreshTarget } = await import(`../packages/shared-utils/dist/${isProduction ? 'vera-shared-utils.min.js' : 'development/vera-shared-utils.js'}`);
const doc = { URL: 'https://page.example/at/here?q=1#frag', baseURI: 'https://base.example/dir/' };

for (const [content, expected] of CONTENTS)
  test(`${JSON.stringify(content)} goes to ${expected}`, () => {
    const url = refreshTarget(content, doc);
    const at = expected === 'nowhere' ? null : expected === 'itself' ? doc.URL : new URL(expected, doc.baseURI).href;
    assert.equal(url === null ? null : url.href, at);
  });

test('a target of any scheme is told as it is: the caller judges it', () => {
  assert.equal(refreshTarget('0;url=javascript:alert(1)', doc).protocol, 'javascript:');
  assert.equal(refreshTarget('0; url = java\nscript:alert(1)', doc).protocol, 'javascript:', 'a newline inside the scheme is dropped, as the URL parser drops it');
  assert.equal(refreshTarget('0;url="data:text/html,x"', doc).protocol, 'data:');
});

test('a URL that does not parse goes nowhere', () => {
  assert.equal(refreshTarget('0;url=https://[', doc), null);
});

test('a long content is read in one pass', () => {
  const at = performance.now();
  refreshTarget(`${'1'.repeat(200_000)}!`, doc);
  refreshTarget(`5${' '.repeat(200_000)}!`, doc);
  refreshTarget(`5;url${' '.repeat(200_000)}!`, doc);
  assert.ok(performance.now() - at < 1000, 'no content makes the pattern go back over itself');
});
