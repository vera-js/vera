/**
 * **A server render never emits a CSS-escaped image reference** (2026-11-28). Paint refuses the image-sourcing names
 * (`url(`, `image-set(`, …) by reading the authored text, and CSS decodes an escape inside a function name before it
 * parses: `u\72l(x.png)` and `\75 rl(x.png)` both spell `url(x.png)`. On the server there is no `CSS.supports` to
 * catch what the name test misses, so both reached the emitted sheet verbatim, and every browser that loaded the page
 * fetched the image. Paint now refuses any backslash.
 *
 * The render runs as the README says (a jsdom page passed to `renderMotion`), twice: with no server DOM in the
 * process, then with vera's server DOM installed, the global environment a vera SSR process runs in. The global
 * `document` itself is refused as not a page (`tests/motion-ssr-not-a-page.test.mjs`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

/** The paint rows themselves: directives' motion pack that wrapped them is retired (2026-12-05). */
const { renderMotion, paintRows: paint } = await load('motion/internal');

const ESCAPES = ['u\\72l(b.png)', '\\75 rl(c.png)'];
const CONTROLS = ['blue', 'linear-gradient(red, blue)'];

/** One element, its background list from `value` to red, rendered with paint wired. */
const render = (value) => {
  const page = new JSDOM(`<!doctype html><html><head></head><body><div data-vd-motion="{ keyframes: { background: '0% ${value}, 100% red' } }">x</div></body></html>`).window.document;
  const report = renderMotion(page, { wire: [paint] });
  const css = [...page.querySelectorAll('style')].map((style) => style.textContent).join('\n');
  return { report, css };
};

const pins = (where) => {
  for (const value of CONTROLS) {
    const { report, css } = render(value);
    assert.equal(report.rendered, 1, `${where}: CONTROL ${value} renders`);
    assert.ok(css.includes(`background: ${value}`), `${where}: CONTROL ${value} reaches the sheet, so the sheet is read`);
  }
  for (const value of ESCAPES) {
    const { report, css } = render(value);
    assert.equal(report.rendered, 0, `${where}: ${value} is refused, not rendered`);
    assert.ok(!css.includes('\\'), `${where}: no backslash reaches any sheet (${value})`);
    assert.ok(!/background:/.test(css), `${where}: nothing of the refused list reaches any sheet (${value})`);
  }
  /** `src()`, css-values-4's other URL function: no engine ships it yet, so only the name list stands here. */
  const { report, css } = render('src(&quot;d.png&quot;)');
  assert.equal(report.rendered, 0, `${where}: src() is refused, not rendered`);
  assert.ok(!css.includes('d.png'), `${where}: src() reaches no sheet`);
};

test('a jsdom page with no server DOM: both escape spellings are refused, the controls render', () => {
  assert.equal(typeof globalThis.document, 'undefined', 'CONTROL: no server DOM in this process yet');
  pins('no server DOM');
});

test("a jsdom page under vera's server DOM: both escape spellings are refused, the controls render", async () => {
  await import('@verajs/ssr');
  assert.equal(typeof globalThis.document, 'object', "CONTROL: vera's server DOM is installed");
  pins("vera's server DOM");
});
