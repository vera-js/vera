/**
 * **Markup over a WebSocket is opt-in** (`remote({ socketMarkup: true })`): by default a socket's messages patch state
 * only and a markup message is refused (`stream-socket-markup`), because nothing on a WebSocket names the origin that
 * answered its handshake while pushed markup runs with the page's authority. Its own file, so its own process: wiring the
 * pack sets the page's remote settings, and the rows here wire it twice, default then opted in.
 *
 * The socket is a stand-in (jsdom's would need a server that speaks the protocol); what is under test is what the pack
 * does with a message, which the stand-in hands it exactly as a socket would.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';
import { printed } from './console-args.mjs';

const ORIGIN = 'http://127.0.0.1:8123';
const FOREIGN = 'http://localhost:8123';
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: `${ORIGIN}/` });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'location']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const sockets = [];
globalThis.WebSocket = class {
  constructor(href) { this.href = href; this.readyState = 0; sockets.push(this); }
  send() {}
  close() { this.readyState = 3; }
};

const { wireDirectives, expressions, interactions, remote, settled, rejections } = await load('directives');
const doc = dom.window.document;

/** One stream on `url`, its socket opened, a JSON push and a markup push delivered; what the page did with each. */
const push = async (url) => {
  const host = doc.createElement('div');
  host.innerHTML = `
    <div data-vd-state="{ total: 0 }">
      <b data-vd-text="total"></b>
      <div id="zone" data-vd-stream="{ url: '${url}', into: '#zone' }"></div>
    </div>`;
  doc.body.appendChild(host);
  await settled();
  const socket = sockets.find((s) => s.href.startsWith(url));
  assert.ok(socket, `a socket opened on ${url}`);
  socket.readyState = 1;
  socket.onopen?.();
  socket.onmessage?.({ data: '{"total": 41}' });
  socket.onmessage?.({ data: '<button id="pushed">live</button>' });
  await settled();
  const zone = host.querySelector('#zone');
  const result = {
    total: host.querySelector('b').textContent,
    swapped: zone.querySelector('#pushed') !== null,
    codes: rejections(zone).map((r) => r.code),
  };
  host.remove();
  await settled();
  return result;
};

test('by default a same-origin socket patches state, and its markup is refused, not swapped', async () => {
  wireDirectives([expressions, interactions, remote({ allowedOrigins: [FOREIGN] })]);
  const got = await push('ws://127.0.0.1:8123/live');
  assert.equal(got.total, '41', 'CONTROL: the socket delivers, and its JSON patches state');
  assert.equal(got.swapped, false, 'a socket\'s markup is not swapped without the opt-in');
  assert.deepEqual(got.codes, ['stream-socket-markup'], 'the refusal names its code');
});

test('remote({ socketMarkup: true }) swaps a same-origin socket\'s markup; another origin\'s is still refused', async () => {
  const said = [];
  const orig = console.warn;
  console.warn = (...a) => { said.push(printed(a).join(' ')); };
  try {
    wireDirectives([remote({ allowedOrigins: [FOREIGN], socketMarkup: true })]);
  } finally {
    console.warn = orig;
  }
  assert.deepEqual(said.filter((line) => line.includes('unknown-option')), [], 'socketMarkup is an option of remote()');

  const own = await push('ws://127.0.0.1:8123/opted');
  assert.equal(own.total, '41', 'JSON still patches state');
  assert.equal(own.swapped, true, 'the opted-in socket\'s markup is swapped');
  assert.deepEqual(own.codes, [], 'and nothing is refused');

  const foreign = await push('ws://localhost:8123/elsewhere');
  assert.equal(foreign.total, '41', 'CONTROL: the allowed origin\'s JSON patches state');
  assert.equal(foreign.swapped, false, 'another origin\'s markup is never swapped, opt-in or not');
  assert.deepEqual(foreign.codes, ['stream-foreign-markup'], 'and it keeps its own code');
});

test('a near miss of socketMarkup is named in development', () => {
  const said = [];
  const orig = console.warn;
  console.warn = (...a) => { said.push(printed(a).join(' ')); };
  try {
    wireDirectives([remote({ socketmarkup: true })]);
  } finally {
    console.warn = orig;
  }
  const named = said.filter((line) => line.includes('unknown-option') && line.includes('socketmarkup'));
  if (isProduction) assert.equal(named.length, 0, 'production carries no option check');
  else assert.equal(named.length, 1, `CONTROL: the near miss is named once (${said.join(' | ')})`);
});
