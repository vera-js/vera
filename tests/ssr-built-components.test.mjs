/**
 * **A component that code built is served as itself, whichever call places it.** Only `appendChild` told the render that
 * the node was a prepared instance; `insertBefore`, `before`, `after`, `replaceWith`, `replaceChild` and
 * `insertAdjacentElement` left the tag alone in the markup, so a fresh instance was built from it, without what the
 * parent had given it. The other way round, a component PARSED from markup is no instance: moved by `appendChild` it was
 * taken for one, and none of its code ran. And a component has its name while it is constructed, as in every engine:
 * `internals = this.attachInternals()`, the ordinary form control, took the render down.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToString } from '@verajs/ssr';

const PAGE = new URL('./fixtures/ssr/built-components-ssr.js', import.meta.url);
const render = async (tag, props) => (await renderToString(PAGE, { tag, props })).html;

test('a component built in code keeps what it was given, by every call that places a node', async () => {
  await render('built-host-ssr', { way: 'appendChild' });
  const { ways } = await import(PAGE);
  assert.ok(ways.length >= 13, `CONTROL: the ways are read (${ways.length})`);
  const lost = [];
  for (const way of ways) {
    const html = await render('built-host-ssr', { way });
    const kids = html.match(/<built-kid-ssr>.*?<\/built-kid-ssr>/g) ?? [];
    if (kids.length !== 1 || kids[0] !== '<built-kid-ssr><i>what it was given</i></built-kid-ssr>') lost.push(`${way}: ${kids.join(' ') || html}`);
    assert.equal(html.includes('vera-ssr-'), false, `${way}: no marker is served`);
  }
  assert.deepEqual(lost, []);
});

test('a component parsed from markup and moved is rendered from its tag, once, where it was put', async () => {
  for (const way of ['appendChild', 'after']) {
    const html = await render('built-mover-ssr', { way });
    assert.equal(html, '<built-mover-ssr><p></p><built-kid-ssr label="from its tag"><i>from its tag</i></built-kid-ssr></built-mover-ssr>', way);
  }
});

test('a form control takes its internals in its constructor, where it already has its name', async () => {
  const html = await render('built-control-ssr');
  assert.equal(html, '<built-control-ssr><template shadowrootmode="closed"><i>built-control-ssr|BUILT-CONTROL-SSR true true</i></template></built-control-ssr>');
});
