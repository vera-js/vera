/**
 * **A page that sends its own headers refuses every redirect, unless it opts in** (`remote({ headers })`,
 * `remote({ redirects: true })`), in a real engine: a header value such as a token would otherwise reach wherever a
 * same-origin address redirects, before the page sees any answer. Refused, the second request is never made, and the
 * refusal has its own code (`fetch-redirect-refused`), told apart from a network failure (`fetch-threw`).
 *
 * The pack's settings are per page, so each setting gets a window of its own (`/wtr-remote-page?o=…`, the runner's
 * route). `/wtr-hops` lists every request that carried an id, so a row shows which address was, or was never, asked.
 */
import { expect } from '@esm-bundle/chai';
import { until } from './until.js';
import { ON } from './engine.js';

const OTHER = `http://${location.hostname === 'localhost' ? '127.0.0.1' : 'localhost'}:${location.port}`;
const hop = (to, id = '') => `/wtr-hop?${id ? `id=${id}&` : ''}to=${encodeURIComponent(to)}`;
/**
 * How often `id`'s address was asked: every method (`never asked` means not even a preflight), or one method. A request
 * to another site always preflights first (the pack always sends `x-vera-fetch`), so "asked once" counts the GETs.
 */
const asked = async (id, method = '') =>
  (await (await fetch('/wtr-hops')).json()).filter((line) => line.endsWith(` ${id}`) && line.startsWith(method)).length;
const HEADERS = { 'x-token': 'T0K' };

/** Runs `body` with a window whose remote pack has `options`, and closes it after. */
const withPage = async (options, body) => {
  const inner = window.open(`/wtr-remote-page?o=${encodeURIComponent(JSON.stringify(options))}`);
  try {
    expect(inner !== null, `${ON}: CONTROL: the window opened`).to.equal(true);
    await until(() => inner.d, `${ON}: the page wired its pack`, 4000);
    await body(async (markup) => {
      const host = inner.document.createElement('div');
      host.setAttribute('data-vd-state', '{ total: 1 }');
      host.innerHTML = markup;
      inner.document.body.append(host);
      inner.d.activate?.(inner.document);
      await inner.d.settled();
      return host;
    }, inner.d);
  } finally {
    inner?.close();
  }
};
const codes = (d, el) => d.rejections(el).map((r) => r.code).join();

it('with headers set, a redirect on this origin and one to another site are refused, and neither address is asked', async function () {
  this.timeout(15000);
  const here = crypto.randomUUID();
  const there = crypto.randomUUID();
  await withPage({ headers: HEADERS }, async (mount, d) => {
    const host = await mount(`<p id="here" data-vd-fetch="{ url: '${hop(`/wtr-open/a?id=${here}`)}', on: 'load', into: 'self' }"></p><p id="there" data-vd-fetch="{ url: '${hop(`${OTHER}/wtr-open/a?id=${there}`)}', on: 'load', into: 'self' }"></p>`);
    for (const id of ['here', 'there']) {
      const box = host.querySelector(`#${id}`);
      await until(() => d.rejections(box).length > 0 || box.querySelector('#foreign'), `${ON}: ${id} refused, or swapped`, 4000);
      expect(box.querySelector('#foreign') === null, `${ON}: ${id}: no markup`).to.equal(true);
      expect(codes(d, box), `${ON}: ${id}`).to.equal('fetch-redirect-refused');
    }
    expect(await asked(here), `${ON}: the address on this origin was never asked`).to.equal(0);
    expect(await asked(there), `${ON}: the other site was never asked`).to.equal(0);
  });
});

it('with headers and redirects: true, a redirect on this origin is served, and one to another site is judged by where it answered', async function () {
  this.timeout(15000);
  const there = crypto.randomUUID();
  await withPage({ headers: HEADERS, redirects: true }, async (mount, d) => {
    const host = await mount(`<p id="here" data-vd-fetch="{ url: '${hop('/wtr-open/a')}', on: 'load', into: 'self' }"></p><p id="there" data-vd-fetch="{ url: '${hop(`${OTHER}/wtr-open/a?id=${there}`)}', on: 'load', into: 'self' }"></p>`);
    await until(() => host.querySelector('#here #foreign'), `${ON}: the redirect on this origin was followed and swapped`, 4000);
    const box = host.querySelector('#there');
    await until(() => d.rejections(box).length > 0 || box.querySelector('#foreign'), `${ON}: refused, or swapped`, 4000);
    expect(box.querySelector('#foreign') === null, `${ON}: no markup from the other site`).to.equal(true);
    expect(codes(d, box), ON).to.equal('fetch-url-refused');
    expect(await asked(there, 'GET '), `${ON}: CONTROL: opted in, the redirect was followed to the other site`).to.equal(1);
  });
});

it('CONTROL: with no headers, a POST answered by a redirect on this origin is followed and served', async function () {
  this.timeout(15000);
  await withPage({ allowAutoSend: true }, async (mount, d) => {
    const host = await mount(`<p id="box" data-vd-fetch="{ url: '${hop('/wtr-open/a')}', method: 'POST', body: { a: 1 }, on: 'load', into: 'self' }"></p>`);
    const box = host.querySelector('#box');
    await until(() => box.querySelector('#foreign') || d.rejections(box).length > 0, `${ON}: swapped, or refused`, 4000);
    expect(codes(d, box), ON).to.equal('');
    expect(box.querySelector('#foreign') !== null, `${ON}: the redirected POST's answer was swapped`).to.equal(true);
  });
});

it('CONTROL: with headers set, a network failure reads fetch-threw, not the redirect code', async function () {
  this.timeout(15000);
  await withPage({ headers: HEADERS, allowedOrigins: ['http://127.0.0.1:1'] }, async (mount, d) => {
    const host = await mount(`<p id="box" data-vd-fetch="{ url: 'http://127.0.0.1:1/closed', on: 'load', into: 'self' }"></p>`);
    const box = host.querySelector('#box');
    await until(() => d.rejections(box).length > 0, `${ON}: refused`, 8000);
    expect(codes(d, box), ON).to.equal('fetch-threw');
  });
});

/** Two clicks inside `cache`'s window: the cache never turns a refusal into a swap. */
const twice = async (d, box) => {
  box.click();
  await until(() => d.rejections(box).length >= 1, `${ON}: the first click was refused`, 4000);
  box.click();
  await until(() => d.rejections(box).length >= 2, `${ON}: the second click was refused`, 4000);
};

it('a refused redirect leaves nothing in the cache: the second click asks again and is refused again', async function () {
  this.timeout(15000);
  const id = crypto.randomUUID();
  await withPage({ headers: HEADERS }, async (mount, d) => {
    const host = await mount(`<p id="box" data-vd-fetch="{ url: '${hop('/wtr-open/a', id)}', cache: 60, into: 'self' }">go</p>`);
    const box = host.querySelector('#box');
    await twice(d, box);
    expect(codes(d, box), ON).to.equal('fetch-redirect-refused,fetch-redirect-refused');
    expect(await asked(id, 'GET '), `${ON}: each click asked the redirecting address (no cached answer)`).to.equal(2);
  });
});

it('another site\'s markup is not kept: the second click asks that site again and is refused again (CONTROL: its JSON is kept, and asked for once)', async function () {
  this.timeout(15000);
  const id = crypto.randomUUID();
  await withPage({ allowedOrigins: [OTHER] }, async (mount, d) => {
    const host = await mount(`<p id="box" data-vd-fetch="{ url: '${hop(`${OTHER}/wtr-open/a?id=${id}`)}', cache: 60, into: 'self' }">go</p>`);
    const box = host.querySelector('#box');
    await twice(d, box);
    expect(box.querySelector('#foreign') === null, `${ON}: no markup`).to.equal(true);
    expect(codes(d, box), ON).to.equal('fetch-foreign-markup,fetch-foreign-markup');
    expect(await asked(id, 'GET '), `${ON}: each click asked it, as a refused answer is held for nobody`).to.equal(2);

    /** The same way there, the same `cache`, and an answer that may be applied: the second element's comes from the cache. */
    const kept = crypto.randomUUID();
    for (const which of ['the first', 'the second']) {
      const other = await mount(`<p data-vd-fetch="{ url: '${hop(`${OTHER}/wtr-open/a.json?id=${kept}`)}', cache: 60, on: 'load' }"><b data-vd-text="total"></b></p>`);
      await until(() => other.querySelector('b').textContent === '666', () => `${ON}: CONTROL, ${which} has the answer, not ${other.textContent}, ${codes(d, other.firstElementChild)}`, 4000);
    }
    expect(await asked(kept, 'GET '), `${ON}: CONTROL, asked once`).to.equal(1);
  });
});
