/**
 * **What a `data-vd-fetch` answer is, is what its `content-type` says:** `text/html` is markup and is swapped in, JSON is a
 * state patch, and anything else is refused (`fetch-not-html`) with nothing written, before its body is read. Against a real
 * server, since the rule is about what a server says; its addresses take the type to answer with.
 */
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { createServer } from 'node:http';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { printed } from './console-args.mjs';

/** Requests asked for, by path and query, and the ids of the endless answers whose connection the page closed. */
const asked = [];
const closed = new Set();
const server = createServer((req, res) => {
  const { searchParams, pathname } = new URL(req.url, 'http://x');
  asked.push(req.url);
  const type = searchParams.get('type');
  const code = Number(searchParams.get('code') ?? 200);
  res.writeHead(code, type === null ? {} : { 'content-type': type });
  if (pathname === '/endless') {
    res.write('<b class="arrived">x</b>');
    res.on('close', () => closed.add(searchParams.get('id')));
    return;
  }
  if (code !== 200) return res.end();
  const as = searchParams.get('as');
  res.end(as === 'json' ? '{"total":7}' : as === 'empty' ? '' : '<b class="arrived">x</b>');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
after(() => { server.closeAllConnections(); server.close(); });
const { port } = server.address();
const ORIGIN = `http://127.0.0.1:${port}`;
const FOREIGN = `http://localhost:${port}`;

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: `${ORIGIN}/` });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet', 'location']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = (callback) => setTimeout(() => callback(performance.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;

const said = [];
console.warn = (...args) => said.push(printed(args).join(' '));
console.error = (...args) => said.push(printed(args).join(' '));

const { wireDirectives, interactions, expressions, remote, settled, rejections } = await load('directives');
wireDirectives([expressions, interactions, remote({ allowedOrigins: [FOREIGN] })]);

/** Every type at once, each in a box of its own: a hundred requests one after another take twenty seconds. */
const each = (types, check) => Promise.all(types.map(check));
const until = async (probe, what) => {
  const end = performance.now() + 4000;
  while (performance.now() < end) {
    await settled();
    if (probe()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(`timed out waiting for: ${what}`);
};

let id = 0;
/** One address of its own per call, so no row is answered from another's cache. */
const at = (type, { path = '/', as = '', code = 200, origin = ORIGIN } = {}) =>
  `${origin}${path}?id=${++id}&as=${as}&code=${code}${type === null ? '' : `&type=${encodeURIComponent(type)}`}`;

/** Mounts one box that fetches `url` on a click, clicks it, and answers what it holds once the request is over. */
const ask = async (url, options = '') => {
  const host = document.createElement('div');
  host.innerHTML = `<div data-vd-state="{ total: 1, phase: 'none' }"><i data-vd-text="phase"></i><b data-vd-text="total"></b><p data-vd-fetch="{ url: '${url}', on: 'click', into: 'self', status: 'phase'${options} }"><u>before</u></p></div>`;
  document.body.append(host);
  await settled();
  const box = host.querySelector('p');
  const phase = () => host.querySelector('i').textContent;
  box.click();
  await until(() => phase() === 'idle' || phase() === 'error', `${url} was answered`);
  const out = {
    phase: phase(), total: host.querySelector('b').textContent, kept: box.querySelector('u') !== null, arrived: box.querySelectorAll('.arrived').length,
    codes: rejections(box).map((r) => r.code), texts: rejections(box).map((r) => `${r.message} ${r.fix}`),
  };
  host.remove();
  await settled();
  return out;
};

const REFUSED = ['application/pdf', 'audio/mpeg', 'image/gif', 'image/svg+xml', 'text/plain', 'text/plain; charset=utf-8', 'text/markdown',
  'application/xhtml+xml', 'application/octet-stream', 'text/html5', 'text/html-x', 'text/html, image/gif', 'text/plain; note=text/html', 'text/x; note=json', 'application/jsonp', '', null];
/** By the network, by a request that may be replayed (`cache`), and added to what is there. */
const WAYS = { replace: '', cache: ', cache: 60', append: ", place: 'append'", prepend: ", place: 'prepend'" };

for (const [way, options] of Object.entries(WAYS)) {
  test(`${way}: an answer that is neither HTML nor JSON is refused, and nothing is written`, async () => {
    await each(REFUSED, async (type) => {
      const url = at(type);
      /** Twice: under `cache` the second would be the replay. */
      for (const turn of [1, 2]) {
        const got = await ask(url, options);
        const said = `${type}, turn ${turn}`;
        assert.equal(got.arrived, 0, `${said}: no markup`);
        assert.equal(got.kept, true, `${said}: the region is as it was`);
        assert.equal(got.total, '1', `${said}: no state`);
        assert.deepEqual(got.codes, ['fetch-not-html'], said);
        assert.equal(got.phase, 'error', `${said}: the status`);
      }
      assert.equal(asked.filter((line) => ORIGIN + line === url).length, 2, `${type}: a refused answer is not held for the next request`);
    });
  });

  test(`${way}: CONTROL: HTML is swapped in and JSON patches, however the type is written`, async () => {
    await each(['text/html', 'text/html; charset=utf-8', 'text/html;charset=utf-8', 'TEXT/HTML', ' text/html ; charset=utf-8'], async (type) => {
      const url = at(type);
      for (const turn of [1, 2]) {
        const got = await ask(url, options);
        assert.deepEqual([got.arrived, got.kept, got.phase, got.codes], [1, way === 'append' || way === 'prepend', 'idle', []], `${type}, turn ${turn}`);
      }
      assert.equal(asked.filter((line) => ORIGIN + line === url).length, way === 'cache' ? 1 : 2, `${type}: under cache the second is the replay`);
    });
    await each(['application/json', 'application/json; charset=utf-8', 'application/problem+json', 'Application/JSON', 'text/json'], async (type) => {
      const url = at(type, { as: 'json' });
      for (const turn of [1, 2]) {
        const got = await ask(url, options);
        assert.deepEqual([got.total, got.arrived, got.kept, got.phase, got.codes], ['7', 0, true, 'idle', []], `${type}, turn ${turn}`);
      }
      assert.equal(asked.filter((line) => ORIGIN + line === url).length, way === 'cache' ? 1 : 2, `${type}: under cache the second is the replay`);
    });
  });
}

test('the refusal comes before the body, and ends the request: an answer that never ends is refused and its connection closed', async () => {
  const url = at('application/pdf', { path: '/endless' });
  const mine = new URL(url).searchParams.get('id');
  const got = await ask(url);
  assert.deepEqual([got.codes, got.phase], [['fetch-not-html'], 'error']);
  await until(() => closed.has(mine), 'the connection was closed');
});

test('an answer from another origin that is not JSON keeps its own code, whatever its type, and its status stays error', async () => {
  for (const type of ['text/html', 'application/pdf', null]) {
    const got = await ask(at(type, { origin: FOREIGN }));
    assert.deepEqual([got.codes, got.phase, got.arrived, got.kept], [['fetch-foreign-markup'], 'error', 0, true], `${type}`);
  }
  const data = await ask(at('application/json', { as: 'json', origin: FOREIGN }));
  assert.deepEqual([data.total, data.codes], ['7', []], 'CONTROL: its JSON patches');
});

test('204 and 205 say there is nothing to show: nothing is written or refused, and the status is idle', async () => {
  const post = ", method: 'POST'";
  for (const origin of [ORIGIN, FOREIGN]) for (const code of [204, 205]) for (const type of [null, 'text/html']) for (const options of [post, ', cache: 60']) {
    const url = at(type, { code, origin });
    for (const turn of [1, 2]) {
      const got = await ask(url, options);
      assert.deepEqual([got.codes, got.phase, got.kept, got.total], [[], 'idle', true, '1'], `${url}${options}, turn ${turn}`);
    }
    if (origin === ORIGIN) assert.equal(asked.filter((line) => ORIGIN + line === url).length, 2, 'not held for the next request');
  }
  const bare = await ask(at(null), post);
  assert.deepEqual([bare.codes, bare.phase], [['fetch-not-html'], 'error'], 'CONTROL: a 200 with no type is refused');
});

test('an empty text/html answer empties the target, as the next one from the cache does; a 204 leaves it', async () => {
  const url = at('text/html', { as: 'empty' });
  for (const options of [", method: 'POST'", ', cache: 60', ', cache: 60']) {
    const got = await ask(url, options);
    assert.deepEqual([got.codes, got.phase, got.kept, got.arrived], [[], 'idle', false, 0], options);
  }
  assert.equal(asked.filter((line) => ORIGIN + line === url).length, 2, 'CONTROL: the third was the cache\'s');
  assert.equal((await ask(at('text/html', { as: 'empty', code: 204 }), ", method: 'POST'")).kept, true);
});

test('the refusal names the type it was given and what to answer with', { skip: isProduction }, async () => {
  const [plain] = (await ask(at('text/plain'))).texts;
  assert.match(plain, /text\/plain/);
  assert.match(plain, /content-type: text\/html/);
  const [none] = (await ask(at(null))).texts;
  assert.match(none, /no content-type/);
});
