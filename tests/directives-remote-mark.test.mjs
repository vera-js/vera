/**
 * **Every `data-vd-fetch` request says `x-vera-fetch: 1`**, whatever the entry or the page's own `remote({ headers })` hold, in
 * any spelling: a server may rely on it to tell a directive's request from the app's own. Read from what a real server received.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const received = [];
const server = createServer((request, response) => {
  received.push(request.headers);
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end('{}');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const dom = new JSDOM('<!doctype html><body></body>', { url: `http://127.0.0.1:${server.address().port}/` });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'location']) globalThis[key] = dom.window[key];
const { activate, expressions, interactions, remote, settled, wireDirectives } = await load('directives');
wireDirectives([expressions, interactions]);
test.after(() => { server.close(); server.closeAllConnections(); });

/** The headers one click's request arrived with. */
const sent = async (options, entry = '') => {
  wireDirectives([remote(options)]);
  const host = document.body.appendChild(document.createElement('div'));
  host.innerHTML = `<div data-vd-state="{ n: 1 }"><button data-vd-fetch="{ url: '/state', body: { n: n }${entry} }"></button></div>`;
  activate(host);
  await settled();
  const before = received.length;
  host.querySelector('button').click();
  for (let tries = 0; received.length === before && tries < 200; tries++) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(received.length, before + 1, 'CONTROL: one request arrived');
  host.remove();
  return received.at(-1);
};

for (const [what, options, entry] of [
  ['nothing', {}],
  ["the page's own headers", { headers: { 'x-vera-fetch': 'no' } }],
  ["the page's own headers, in capitals", { headers: { 'X-Vera-Fetch': 'no' } }],
  ['the entry', {}, ", headers: { 'x-vera-fetch': 'no' }"],
])
  test(`x-vera-fetch is 1 with ${what} setting it`, async () => {
    assert.equal((await sent(options, entry))['x-vera-fetch'], '1');
  });

test("the page's other headers arrive, and a body is JSON whatever spelling the page gave its type", async () => {
  const headers = await sent({ headers: { 'X-Token': 'T', 'Content-Type': 'text/plain' } });
  assert.deepEqual([headers['x-token'], headers['content-type'], headers['x-vera-fetch']], ['T', 'application/json', '1']);
});
