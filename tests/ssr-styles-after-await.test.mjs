/**
 * **A component's styles are its own, whenever it began.** On a server `renderToStringAsync` waits for each component, and siblings wait side by side: what one
 * adopts after its wait is still filed under it, not under the sibling that began last. A class gives its styles once in a process, so one filed wrongly is
 * missing from every later page that holds only it. The server reads the name from the two lines `@verajs/styles` opens a component's block with (`OWN_BLOCK`, a twin):
 * this is red too when either of the two is written another way.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { renderToStringAsync } = await import('@verajs/ssr');
const url = new URL('./fixtures/ssr/styles-after-await-ssr.js', import.meta.url);

test("siblings that wait before their setup: each page has the styles of what is on it", async () => {
  const both = await renderToStringAsync(url, { tag: 'styles-await-page' });
  assert.match(both.html, /<styles-await-a[^>]*>.*<p>a<\/p>/s, 'CONTROL: the first is drawn');
  assert.match(both.html, /<styles-await-b[^>]*>.*<p>b<\/p>/s, 'CONTROL: the second is drawn');
  for (const name of ['a', 'b']) assert.match(both.styles, new RegExp(`--from: ${name}`), `the page of both has ${name}'s`);
  for (const [name, other] of [['a', 'b'], ['b', 'a']]) {
    const alone = await renderToStringAsync(url, { tag: `styles-await-${name}` });
    assert.match(alone.styles, new RegExp(`--from: ${name}`), `a page of ${name} alone has its styles`);
    assert.doesNotMatch(alone.styles, new RegExp(`--from: ${other}`), `and not ${other}'s`);
  }
});
