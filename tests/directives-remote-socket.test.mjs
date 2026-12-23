/**
 * **Markup over a WebSocket is opt-in** (`remote({ socketMarkup: true })`): by default a socket's messages patch state
 * only and a markup message is refused (`stream-socket-markup`), because nothing on a WebSocket names the origin that
 * answered its handshake while pushed markup runs with the page's authority. Its own file, so its own process: wiring the
 * pack sets the page's remote settings, and the rows here wire it again and again, default then opted in. **What a stream
 * sends over one is opt-in too** (`remote({ socketSend: true })`, `stream-socket-send`).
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
  sent = [];
  send(data) { this.sent.push(data); }
  close() { this.readyState = 3; }
};

const { wireDirectives, expressions, interactions, remote, untrusted, settled, rejections } = await load('directives');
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

/** One stream that sends its `out`: a write before its socket opens and one after; what left, and what the page did. */
const pump = async (path) => {
  const host = doc.createElement('div');
  host.innerHTML = `
    <div data-vd-state="{ total: 0, out: '', link: '' }">
      <b data-vd-text="total"></b><i data-vd-text="link"></i>
      <button id="first" data-vd-on-click="{ out: 'first' }"></button><button id="second" data-vd-on-click="{ out: 'second' }"></button>
      <p data-vd-stream="{ url: 'ws://127.0.0.1:8123/${path}', send: 'out', status: 'link' }"></p>
    </div>`;
  doc.body.appendChild(host);
  await settled();
  const socket = sockets.find((s) => s.href.endsWith(`/${path}`));
  assert.ok(socket, `a socket opened on ${path}`);
  host.querySelector('#first').click();
  await settled();
  const early = socket.sent.length;
  socket.readyState = 1;
  socket.onopen?.();
  host.querySelector('#second').click();
  socket.onmessage?.({ data: '{"total": 41}' });
  await settled();
  const result = {
    early,
    sent: socket.sent,
    total: host.querySelector('b').textContent,
    link: host.querySelector('i').textContent,
    codes: rejections(host.querySelector('p')).map((r) => r.code),
  };
  host.remove();
  await settled();
  return result;
};

test('by default a socket opens and patches state, and nothing its send key holds leaves, before it opens or after', async () => {
  for (const [path, options] of [['none', undefined], ['off', { socketSend: false }], ['word', { socketSend: 'true' }], ['one', { socketSend: 1 }]]) {
    wireDirectives([options ? remote(options) : remote]);
    const got = await pump(path);
    assert.deepEqual(got.sent, [], `${path}: nothing was sent`);
    assert.equal(got.total, '41', `${path}: its messages patch state`);
    assert.equal(got.link, 'open', `${path}: and its status is written`);
    assert.deepEqual(got.codes, ['stream-socket-send'], `${path}: the refusal names its code, once`);
  }
});

test('remote({ socketSend: true }) sends what the key holds, the write made before the socket opened first', async () => {
  wireDirectives([remote({ socketSend: true })]);
  const got = await pump('sends');
  assert.equal(got.early, 0, 'nothing before it opens');
  assert.deepEqual(got.sent, ['"first"', '"second"']);
  assert.deepEqual(got.codes, []);

  wireDirectives([remote({})]);
  assert.deepEqual((await pump('again')).sent, [], 'wired again without it, nothing is sent');
});

test('a stream under data-vd-untrusted opens no socket, with socketSend or without', async () => {
  for (const socketSend of [false, true]) {
    wireDirectives([untrusted, remote({ socketSend })]);
    const stream = (path) => `<p data-vd-stream="{ url: 'ws://127.0.0.1:8123/${path}-${socketSend}', send: 'out' }"></p>`;
    const host = doc.createElement('div');
    host.innerHTML = `<div data-vd-state="{ out: 1 }">${stream('beside')}<div data-vd-untrusted>${stream('under')}</div></div>`;
    doc.body.appendChild(host);
    await settled();
    const opened = (path) => sockets.some((s) => s.href.endsWith(`/${path}-${socketSend}`));
    assert.ok(opened('beside'), 'CONTROL: the same stream outside the marker opens its socket');
    assert.ok(!opened('under'));
    host.remove();
    await settled();
  }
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
