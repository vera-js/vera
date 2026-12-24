/**
 * **The server passes leave `data-vd-untrusted` alone**, as the client does: nothing on or under the marker is marked,
 * given a rule, counted or reported, in its own tree or in a shadow root below it. One table over every pass a page can
 * call (`renderHostMotion` lean and whole-page, `renderMotion` with its sheet and inline), each with unmarked elements
 * beside the marked ones as the control: a pass that serves nothing would pass every other line here.
 */
import { parsePage } from '@verajs/ssr';
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { routed, toKinetics } from './motion-kinetics-route.mjs';

/** Two values, so a rule written for the marked content alone is seen in the sheet. */
const value = (from, play) => `{ keyframes: { opacity: '0% ${from}, 100% 1' }, play: '${play}' }`;
const motion = (id, from, play) => `<p id="${id}" data-vd-motion="${value(from, play)}"></p>`;
/** A value every pass refuses and reports: it never closes. */
const REFUSED = `<p id="refused" data-vd-motion="{ keyframes: { nosuchkey: '0, 1' }"></p>`;

let count = 0;
const bundles = async () => {
  const key = `?ssr-untrusted-${++count}`;
  const parts = await Promise.all(['host', 'intersection', 'scroll', 'kinetics'].map((name) => load(`motion/${name}`, key)));
  const { renderHostMotion: lean } = await load('motion/host-ssr', key);
  const { renderHostMotion: full, renderMotion } = await load('motion/ssr', key);
  return Object.assign({ lean, full, renderMotion }, ...parts);
};
const host = (b) => [b.motionHost({ play: 0.6 }), b.intersection];

const PASSES = [
  ['host-ssr, played', '0.6', (b, doc) => b.lean(doc, { wire: host(b) })],
  ['host-ssr, scrub', 'scroll', (b, doc) => b.lean(doc, { wire: [...host(b), b.scroll] })],
  ['ssr, played', '0.6', (b, doc) => b.full(doc, { wire: [...host(b), b.kinetics] })],
  ['ssr, kinetics', 'scroll', (b, doc) => b.full(doc, { wire: [...host(b), b.kinetics, toKinetics] })],
  ['renderMotion', 'scroll', (b, doc) => b.renderMotion(doc, { diagnostics: false })],
  ['renderMotion, inline', 'scroll', (b, doc) => b.renderMotion(doc, { diagnostics: false, inline: true })],
];

const attach = (element, markup) => {
  const root = element.attachShadow({ mode: 'open' });
  root.innerHTML = markup;
  return root;
};
const served = (element) => element.hasAttribute('data-vm-motion');

for (const [name, play, pass] of PASSES) {
  test(`${name}: nothing on or under the marker is served, in any tree below it`, async () => {
    const { document } = new JSDOM(`<!doctype html><head></head><body>${motion('before', 0.1, play)}
      <div id="on" data-vd-untrusted data-vd-motion="${value(0.2, play)}">${motion('under', 0.2, play)}${REFUSED}<div id="host"></div></div>
      <div id="free-host"></div>${motion('after', 0.1, play)}</body>`).window;
    const root = attach(document.getElementById('host'), `${motion('deep', 0.2, play)}<div id="inner"></div>`);
    const deepest = attach(root.getElementById('inner'), motion('deepest', 0.2, play));
    /** A free root whose own markup holds a marker: the question is asked in every tree, not only the page's. */
    const free = attach(document.getElementById('free-host'), `${motion('free', 0.1, play)}<div data-vd-untrusted>${motion('own', 0.2, play)}</div>`);
    const before = routed.count;
    const report = pass(await bundles(), document);
    if (name.includes('kinetics')) assert.ok(routed.count > before, 'CONTROL: the elements went to kinetics');

    for (const element of [document.getElementById('before'), document.getElementById('after'), free.getElementById('free')])
      assert.equal(served(element), true, `CONTROL: #${element.id}, unmarked, is served`);
    for (const element of [document.getElementById('on'), document.getElementById('under'), document.getElementById('refused'),
      root.getElementById('deep'), deepest.getElementById('deepest'), free.getElementById('own')])
      assert.equal(served(element), false, `#${element.id} is left as it was`);
    assert.equal(document.getElementById('host').hasAttribute('data-vm-served'), false, 'the covered host is not tagged');
    assert.equal(root.querySelector('style'), null, 'and its root is given no sheet');

    const text = [document, free].map((tree) => [...tree.querySelectorAll('style')].map((style) => style.textContent).join('')).join('');
    assert.match(text, /0?\.1\b/, 'CONTROL: the served value is in the rules');
    assert.doesNotMatch(text, /opacity: 0?\.2\b|: 0?\.2;/, 'the covered value is in none');
    assert.deepEqual([report.rendered, report.skipped, report.problems], [3, 0, []], 'and the report does not count it');
  });
}

test('CONTROL: the refused value is counted, and named in development, when no marker covers it', async () => {
  for (const [name, , pass] of PASSES) {
    const { document } = new JSDOM(`<!doctype html><head></head><body>${REFUSED}</body>`).window;
    const report = pass(await bundles(), document);
    assert.deepEqual([report.rendered, report.skipped], [0, 1], name);
    if (!isProduction) assert.equal(report.problems.length, 1, name);
  }
});

test('a page `parsePage` parsed is read the same way', async () => {
  for (const [name, play, pass] of PASSES) {
    const page = parsePage(`<!doctype html><html><head></head><body>${motion('free', 0.1, play)}<div data-vd-untrusted>${motion('under', 0.2, play)}</div></body></html>`);
    assert.equal(pass(await bundles(), page).rendered, 1, name);
    assert.equal(served(page.querySelector('#free')), true, `CONTROL: ${name}`);
    assert.equal(served(page.querySelector('#under')), false, name);
  }
});

test('and so is one whose `<html>` or `<body>` tag carries the marker', async () => {
  for (const [name, play, pass] of PASSES)
    for (const [html, body, rendered] of [[' data-vd-untrusted', '', 0], ['', ' class="a" DATA-VD-UNTRUSTED', 0], ['', ' title="a>b" data-vd-untrusted', 0], [' lang="en"', ' title="data-vd-untrusted"', 1]]) {
      const text = `<!doctype html><html${html}><head></head><body${body}>${motion('p', 0.1, play)}</body></html>`;
      const page = parsePage(text);
      const report = pass(await bundles(), page);
      assert.deepEqual([report.rendered, report.skipped], [rendered, 0], `${name}: <html${html}><body${body}>`);
      assert.equal(served(page.querySelector('#p')), rendered === 1, name);
      if (rendered === 0) assert.equal(String(page), text, 'and the page comes back as it was');
    }
  /** A `>` in a value of the `<html>` tag: the page is declined whole, so no pass reads half a tag. */
  assert.throws(() => parsePage('<!doctype html><html title="a>b" data-vd-untrusted><head></head><body></body></html>'), /ssr-page-declined/);
});
