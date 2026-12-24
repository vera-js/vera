/**
 * **A component on or under `data-vd-untrusted` is served without its directives' first state**, as the client leaves it:
 * its own template's directives, the ones in its children, and those of every component in it, in shadow and in light DOM,
 * from both render functions. The server renders each component detached, so what covers it is read off the markup that
 * holds its tag (`packages/ssr/src/vera/cover.ts`).
 *
 * Each `cover-leaf` reads `ON` when the server evaluated its directive and `off` when it did not. Every row holds an
 * uncovered one that must read `ON`: a render that evaluated nothing would pass the rest.
 */
import { renderToString, renderToStringAsync } from '@verajs/ssr';
import { takeDirectiveNames, untrusted, wireDirectives } from '@verajs/directives';
import assert from 'node:assert/strict';
import test from 'node:test';

const url = new URL('./fixtures/ssr/untrusted-ssr.js', import.meta.url);
const RENDERS = [['renderToString', renderToString], ['renderToStringAsync', renderToStringAsync]];
const FREE = '<cover-leaf id="free"></cover-leaf>';
/** id -> what its reading says. */
const readings = (html) => Object.fromEntries([...html.matchAll(/id="r-([\w-]+)"[^>]*>(\w*)</g)].map(([, id, text]) => [id, text]));
const leaf = (id, more = '') => `<cover-leaf id="${id}"${more}></cover-leaf>`;
const light = (id) => `<cover-light id="${id}"></cover-light>`;

/** Before the pack is wired, and first: wiring it is for the life of the process. */
test('with no `untrusted` pack wired the marker changes nothing', async () => {
  for (const [name, render] of RENDERS) {
    const { html } = await render(url, { children: `<div data-vd-untrusted>${leaf('a')}${light('b')}</div>${FREE}` });
    assert.deepEqual(readings(html), { a: 'ON', b: 'ON', free: 'ON' }, name);
  }
  wireDirectives([untrusted]);
});

/** [what, markup, the ids left alone, the ids evaluated beside `free`] */
const ROWS = [
  ['a component under it, in shadow and in light DOM', `<div data-vd-untrusted>${leaf('a')}<p>${light('b')}</p></div>`, ['a', 'b']],
  ['the marker on the component\'s own tag', `${leaf('a', ' data-vd-untrusted')}<cover-light id="b" data-vd-untrusted=""></cover-light>`, ['a', 'b']],
  ['a component inside a covered one, by its template', `<div data-vd-untrusted><cover-nest id="a"></cover-nest><cover-nest-light id="b"></cover-nest-light></div>`, ['a-in', 'b-in']],
  ['and inside one that carries the marker itself', `<cover-nest id="a" data-vd-untrusted></cover-nest><cover-nest-light id="b" data-vd-untrusted></cover-nest-light>`, ['a-in', 'b-in']],
  ['a component among a covered component\'s children', `<div data-vd-untrusted><cover-page>${leaf('a')}<cover-page>${light('b')}</cover-page></cover-page></div>`, ['a', 'b']],
  ['directives written among a covered component\'s children', `<div data-vd-untrusted><cover-page><b id="r-a" data-vd-state="{ n: 'ON' }" data-vd-text="n">off</b></cover-page></div>`, ['a']],
  ['a marker among an uncovered component\'s children', `<cover-page>${leaf('x')}<div data-vd-untrusted>${leaf('a')}</div></cover-page>`, ['a'], ['x']],
  ['written in capitals, or with a value', `<div DATA-VD-Untrusted>${leaf('a')}</div><div data-vd-untrusted="false">${leaf('b')}</div>`, ['a', 'b']],
  ['its region ends where its element does', `<div data-vd-untrusted><div><br><img src="x"><ul><li>1<li>2</ul><p>t</div>${leaf('a')}</div>${leaf('x')}<div>${leaf('y')}</div>`, ['a'], ['x', 'y']],
  ['a void element covers itself alone', `<input data-vd-untrusted>${leaf('x')}`, [], ['x']],
  ['`<template>` content and self-closed SVG do not disturb the region', `<div data-vd-untrusted><template><i></template><svg><path d="M0 0"/><g></g></svg>${leaf('a')}</div>${leaf('x')}`, ['a'], ['x']],
  ['tags that do not nest cover what follows', `<div data-vd-untrusted><table><tbody><tr><td></div>${leaf('a')}</td></tr></tbody></table>${leaf('b')}`, ['a', 'b']],
  ['an end tag a browser ignores ends no region', `<span data-vd-untrusted><p></span>${leaf('a')}`, ['a']],
  ['nor does a component\'s, over an open list item', `<cover-page data-vd-untrusted><li></cover-page>${leaf('a')}`, ['a']],
  ['the name in text, a comment or a value is no marker', `<p title="data-vd-untrusted">data-vd-untrusted<!-- <div data-vd-untrusted> --></p><div data-vd-untrusted-by="x">${leaf('x')}</div>`, [], ['x']],
];

for (const [name, render] of RENDERS) {
  for (const [what, markup, covered, evaluated = []] of ROWS) {
    test(`${name}: ${what}`, async () => {
      const { html } = await render(url, { children: `${FREE}${markup}` });
      const got = readings(html);
      assert.equal(got.free, 'ON', 'CONTROL: the component no marker covers is evaluated');
      assert.deepEqual(got, Object.fromEntries([['free', 'ON'], ...covered.map((id) => [id, 'off']), ...evaluated.map((id) => [id, 'ON'])]));
    });
  }

  test(`${name}: a marker a template writes is read as served, and nothing else can set or clear the answer`, async () => {
    const { html } = await render(url, { tag: 'cover-holes' });
    assert.deepEqual(readings(html), {
      hole: 'off', bool: 'off', 'bool-off': 'ON', spread: 'off', 'own-hole': 'off', clears: 'off', sets: 'ON', names: 'ON',
    });
  });

  test(`${name}: the marker on the tag the render is asked for covers the whole of it`, async () => {
    const marked = await render(url, { tag: 'cover-nest', attributes: { id: 'a', 'data-vd-untrusted': '' } });
    const free = await render(url, { tag: 'cover-nest', attributes: { id: 'a' } });
    assert.deepEqual([readings(marked.html), readings(free.html)], [{ 'a-in': 'off' }, { 'a-in': 'ON' }]);
    for (const value of [true, false])
      await assert.rejects(render(url, { tag: 'cover-leaf', attributes: { id: 'a' }, props: { _$covered$: value } }), /ssr-prop-refused/);
  });

  test(`${name}: a covered component names no directive to preload`, async () => {
    const names = async (markup) => {
      takeDirectiveNames();
      await render(url, { children: markup });
      return takeDirectiveNames().sort();
    };
    assert.deepEqual(await names(`<div data-vd-untrusted>${leaf('a')}</div>`), []);
    assert.deepEqual(await names(leaf('a')), ['state', 'text'], 'CONTROL: an uncovered one names both');
  });
}
