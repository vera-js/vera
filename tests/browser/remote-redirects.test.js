/**
 * **The remote pack judges the address that ANSWERED, in a real engine:** a same-origin address may redirect, and `fetch`
 * and EventSource follow. The runner's own server is the second origin (`localhost` against `127.0.0.1`), and it allows
 * every request, as a site that wants the answer does. Node's fetch cannot stand in: the rule rests on `response.type`,
 * which only an engine's own response can say is `cors`.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, interactions, expressions, remote, settled, rejections } from '../../packages/directives/dist/development/vera-directives.js';
import { until } from './until.js';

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

for (const [what, to, code] of [
  ['markup from another site', `${OTHER}/wtr-open/a`, 'fetch-url-refused'],
  ['JSON from another site', `${OTHER}/wtr-open/json`, 'fetch-url-refused'],
  ['this site\'s markup, after a pass through another', `${OTHER}/wtr-hop?to=${encodeURIComponent(`${location.origin}/wtr-open/a`)}`, 'fetch-foreign-markup'],
]) it(`a redirect to ${what} is refused`, async () => {
  const host = await mount(`<b data-vd-text="total"></b><div id="box" data-vd-fetch="{ url: '${hop(to)}', on: 'load', into: 'self' }"></div>`);
  const box = host.querySelector('#box');
  await until(() => rejections(box).length > 0, 'refused', 5000);
  expect(rejections(box).map((r) => r.code).join()).to.equal(code);
  expect(host.querySelector('#foreign'), 'no markup').to.equal(null);
  expect(host.querySelector('b').textContent, 'no state').to.equal('1');
  host.remove();
});

it('a stream redirected to another site: no markup, the status is error, and it ends', async () => {
  const host = await mount(`<b data-vd-text="link"></b><div id="box" data-vd-stream="{ url: '${hop(`${OTHER}/wtr-open/sse`)}', status: 'link' }"></div>`);
  const box = host.querySelector('#box');
  await until(() => rejections(box).some((r) => r.code === 'stream-url-refused'), 'refused', 5000);
  await settled();
  expect(host.querySelector('#foreign'), 'no markup').to.equal(null);
  expect(host.querySelector('b').textContent).to.equal('error');
  host.remove();
});

it('CONTROL: a stream that stays on this origin is served', async () => {
  const host = await mount(`<div id="box" data-vd-stream="{ url: '${hop('/wtr-open/sse')}' }"></div>`);
  await until(() => host.querySelector('#foreign'), 'swapped', 5000);
  host.remove();
});
