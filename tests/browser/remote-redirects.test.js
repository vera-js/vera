/**
 * **The remote pack judges the address that ANSWERED, in a real engine:** a same-origin address may redirect, and `fetch`
 * and EventSource follow. The runner's own server is the second origin (`localhost` against `127.0.0.1`), and it allows
 * every request, as a site that wants the answer does. Node's fetch cannot stand in: the rule rests on `response.type`,
 * which only an engine's own response can say is `cors`.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, interactions, expressions, remote, settled, rejections } from '../../packages/directives/dist/development/vera-directives.js';
import { until } from './until.js';
import { ENGINE, ON } from './engine.js';

wireDirectives([expressions, interactions, remote]);
const OTHER = `http://${location.hostname === 'localhost' ? '127.0.0.1' : 'localhost'}:${location.port}`;
const hop = (to) => `/wtr-hop?to=${encodeURIComponent(to)}`;
const mount = async (markup) => {
  const host = document.createElement('div');
  host.setAttribute('data-vd-state', "{ total: 1, link: '' }");
  host.innerHTML = markup;
  document.body.append(host);
  await settled();
  return host;
};

it('CONTROL: this origin\'s own markup and a redirect that stays on it are swapped in', async () => {
  for (const url of ['/wtr-open/a', hop('/wtr-open/a')]) {
    const host = await mount(`<div data-vd-fetch="{ url: '${url}', on: 'load', into: 'self' }"></div>`);
    await until(() => host.querySelector('#foreign'), `${url} was swapped`, 3000);
    host.remove();
  }
});

/**
 * The last row ends at the page's own address, so its url says nothing and only `response.type` tells. WebKit fails that
 * hop itself, before any answer reaches the pack: there the row holds what WebKit does, not the pack's rule, and it goes
 * red if WebKit starts to allow it.
 */
const run = crypto.randomUUID();
for (const [what, to, code] of [
  ['markup from another site', `${OTHER}/wtr-open/a?id=${run}`, 'fetch-url-refused'],
  ['JSON from another site', `${OTHER}/wtr-open/json?id=${run}`, 'fetch-url-refused'],
  ['this site\'s markup, after a pass through another', `${OTHER}/wtr-hop?id=${run}-back&to=${encodeURIComponent(`${location.origin}/wtr-open/a`)}`, { Chromium: 'fetch-foreign-markup', Firefox: 'fetch-foreign-markup', WebKit: 'fetch-threw' }[ENGINE?.name]],
]) it(`a redirect to ${what} is refused`, async () => {
  const host = await mount(`<b data-vd-text="total"></b><div id="box" data-vd-fetch="{ url: '${hop(to)}', on: 'load', into: 'self' }"></div>`);
  const box = host.querySelector('#box');
  await until(() => rejections(box).length > 0 || host.querySelector('#foreign'), 'refused, or swapped', 3000);
  expect(host.querySelector('#foreign') === null, 'no markup').to.equal(true);
  expect(rejections(box).map((r) => r.code).join()).to.equal(code);
  const asked = await (await fetch('/wtr-hops')).json();
  const id = new URL(to).searchParams.get('id');
  expect(asked.includes(`GET ${new URL(OTHER).host} ${id}`), `CONTROL: the other site was asked (${asked.join('; ')})`).to.equal(true);
  expect(host.querySelector('b').textContent, 'no state').to.equal('1');
  host.remove();
});

it('a stream redirected to another site: no markup, the status is error, and it ends', async () => {
  const host = await mount(`<b data-vd-text="link"></b><div id="box" data-vd-stream="{ url: '${hop(`${OTHER}/wtr-open/sse`)}', status: 'link' }"></div>`);
  const box = host.querySelector('#box');
  await until(() => rejections(box).some((r) => r.code === 'stream-url-refused'), 'refused', 3000);
  await settled();
  expect(host.querySelector('#foreign'), 'no markup').to.equal(null);
  expect(host.querySelector('b').textContent).to.equal('error');
  host.remove();
});

it('CONTROL: a stream that stays on this origin is served', async () => {
  const host = await mount(`<div id="box" data-vd-stream="{ url: '${hop('/wtr-open/sse')}' }"></div>`);
  await until(() => host.querySelector('#foreign'), 'swapped', 3000);
  host.remove();
});

/**
 * A service worker's own `new Response` is this site's answer (`basic`, at the page's address) and is served; one it passes
 * on from another site is that site's, and is refused. In a window of its own, since a worker controls only the pages under its path; opened BEFORE the worker is registered, and
 * claimed by it, since Firefox 159 (under Playwright) sent the requests of a page loaded under an active worker to the server.
 */
it('a service worker: its own answer is served, and another site\'s answer it passes on is refused', async function () {
  this.timeout(20000);
  expect('serviceWorker' in navigator, `${ON}: CONTROL: this engine runs a worker under the runner`).to.equal(true);
  const inner = window.open('/wtr-sw/page');
  let registration = null;
  try {
    expect(inner !== null, `${ON}: CONTROL: the window opened`).to.equal(true);
    await until(() => inner.d, `${ON}: the page under its path`, 4000);
    registration = await inner.navigator.serviceWorker.register('/wtr-sw/worker.js');
    await until(() => inner.navigator.serviceWorker.controller, `${ON}: the worker claimed the page`, 4000);
    inner.d.wireDirectives([inner.d.expressions, inner.d.interactions, inner.d.remote]);
    const id = crypto.randomUUID();
    const host = inner.document.createElement('div');
    host.setAttribute('data-vd-state', '{ total: 1 }');
    host.innerHTML = `<p id="made-box" data-vd-fetch="{ url: '/wtr-sw/made', on: 'load', into: 'self' }"></p><p id="pass-box" data-vd-fetch="{ url: '/wtr-sw/pass?id=${id}', on: 'load', into: 'self' }"></p>`;
    inner.document.body.append(host);
    inner.d.activate?.(inner.document);
    await inner.d.settled();
    await until(() => host.querySelector('#made'), `${ON}: CONTROL: the worker's own answer is served`, 4000);
    const passed = host.querySelector('#pass-box');
    await until(() => inner.d.rejections(passed).length > 0 || host.querySelector('#foreign'), `${ON}: refused, or swapped`, 4000);
    expect(host.querySelector('#foreign') === null, `${ON}: no markup from the other site`).to.equal(true);
    expect(inner.d.rejections(passed).map((r) => r.code).join(), ON).to.equal('fetch-url-refused');
    const asked = await (await fetch('/wtr-hops')).json();
    expect(asked.some((line) => line.endsWith(id)), `${ON}: CONTROL: the worker asked the other site (${asked.slice(-3).join('; ')})`).to.equal(true);
  } finally {
    await registration?.unregister();
    inner?.close();
  }
});
