/**
 * **A `data-vd-fetch` that runs with nobody acting may only read.** On a person's act (a click, a submit, a key, a pointer
 * press, a field's change) an entry may use any method; on every other trigger only GET and HEAD, unless the app allows more
 * where it wires the pack: `remote({ allowAutoSend })`. Each row here counts the requests `fetch` was asked for.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { printed } from './console-args.mjs';
import { posix } from '../scripts/fs-path.mjs';
import { withoutComments } from './source-comments.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://127.0.0.1/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet', 'location', 'AbortController', 'AbortSignal']) globalThis[k] = dom.window[k];
/** Frames at once: nothing here is about their time, and each of some sixty mounts waits a few. */
globalThis.requestAnimationFrame = (callback) => setTimeout(() => callback(performance.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;

/** Every request asked for, as `METHOD /path`, with its body. */
const sent = [];
globalThis.fetch = async (href, init) => {
  const url = new URL(href);
  sent.push({ line: `${init.method} ${url.pathname}`, body: init.body });
  return { ok: true, status: 200, url: href, type: 'basic', headers: new Headers({ 'content-type': 'application/json' }), text: async () => '{}', json: async () => ({}) };
};

const said = [];
console.warn = (...args) => said.push(printed(args).join(' '));
console.error = (...args) => said.push(printed(args).join(' '));

const { wireDirectives, interactions, expressions, remote, settled, rejections, stateOf } = await load('directives');
const { poll } = await load('directives/poll');
wireDirectives([expressions, interactions, remote]);
const allow = (allowAutoSend) => wireDirectives([remote(allowAutoSend === undefined ? {} : { allowAutoSend })]);

const idle = async (ms = 0) => { if (ms) await new Promise((r) => setTimeout(r, ms)); await settled(); };
/** Mounts one element with `entry`, does `act` to it, and answers what was asked for and which codes were refused. */
const run = async (entry, act = () => {}, { state = '{}', put = (el, value) => el.setAttribute('data-vd-fetch', value), wait = 0 } = {}) => {
  sent.length = 0;
  const host = document.createElement('div');
  host.innerHTML = `<div data-vd-state="${state}"><button type="button"></button></div>`;
  const el = host.querySelector('button');
  put(el, entry);
  document.body.append(host);
  await idle();
  await act(el, host.firstElementChild);
  await idle(wait);
  const out = { sent: sent.map((r) => r.line), bodies: sent.map((r) => r.body), codes: rejections(el).map((r) => r.code), texts: rejections(el).map((r) => `${r.message} ${r.fix}`) };
  host.remove();
  await settled();
  return out;
};
const fire = (name) => (el) => { el.dispatchEvent(new Event(name, { bubbles: true, cancelable: true })); };

const PERSON = ['click', 'dblclick', 'submit', 'change', 'input', 'keydown', 'keyup', 'pointerdown', 'pointerup'];
const ITSELF = ['load', 'vera:in-view', 'focus', 'focusin', 'blur', 'toggle', 'scroll', 'mouseover', 'pointerenter', 'pointermove', 'animationstart',
  'transitionend', 'error', 'app:tick', 'click load', 'Click', 'clicked', 'preclick', ''];

test('each of a person\'s acts sends, by POST', async () => {
  allow();
  for (const name of PERSON) {
    const got = await run(`{ url: '/a', method: 'POST', on: '${name}', body: { n: 1 } }`, fire(name));
    assert.deepEqual([got.sent, got.bodies, got.codes], [['POST /a'], ['{"n":1}'], []], name);
  }
  assert.deepEqual((await run(`{ url: '/a', method: 'DELETE' }`, (el) => el.click())).sent, ['DELETE /a'], 'the default is a click, and el.click() is one');
});

test('any other trigger is refused, by any method but GET and HEAD, and nothing is sent', async () => {
  allow();
  for (const name of ITSELF) {
    const got = await run(`{ url: '/a', method: 'POST', on: '${name}' }`, name && !name.includes(' ') ? fire(name) : (el) => el.click());
    assert.deepEqual([got.sent, got.codes], [[], ['fetch-auto-send']], `on: '${name}'`);
  }
  for (const method of ['PUT', 'PATCH', 'DELETE', 'post', 'QUERY'])
    assert.deepEqual((await run(`{ url: '/a', method: '${method}', on: 'load' }`)).sent, [], method);
  const body = await run(`{ url: '/a', on: 'load', body: { n: 1 } }`);
  assert.deepEqual([body.sent, body.codes], [[], ['fetch-auto-send']], 'a body with no method is a POST');
  const late = await run(`{ url: '/a', method: 'POST', on: 'app:tick', debounce: 5 }`, fire('app:tick'), { wait: 30 });
  assert.deepEqual([late.sent, late.codes], [[], ['fetch-auto-send']], 'and a debounced one');
});

test('CONTROL: what reads is asked for on any trigger', async () => {
  allow();
  assert.deepEqual((await run(`{ url: '/a', on: 'load' }`)).sent, ['GET /a']);
  assert.deepEqual((await run(`{ url: '/a', method: 'head', on: 'load' }`)).sent, ['HEAD /a']);
  assert.deepEqual((await run(`{ url: '/a', on: 'app:tick', debounce: 5 }`, fire('app:tick'), { wait: 30 })).sent, ['GET /a']);
});

test('a method that state turns into POST is refused then', async () => {
  allow();
  const got = await run(`{ url: '/a', method: how, on: 'app:tick' }`, async (el, carrier) => {
    fire('app:tick')(el);
    await idle();
    stateOf(carrier).how = 'POST';
    await idle();
    fire('app:tick')(el);
  }, { state: `{ how: 'GET' }` });
  assert.deepEqual([got.sent, got.codes], [['GET /a'], ['fetch-auto-send']]);
});

test('however the attribute was written, the same rule holds', async () => {
  const ways = {
    upper: (el, value) => el.setAttribute('DATA-VD-FETCH', value),
    namespaced: (el, value) => el.setAttributeNS('urn:x', 'data-vd-fetch', value),
    prefixed: (el, value) => el.setAttributeNS('urn:x', 'x:data-vd-fetch', value),
    suffixed: (el, value) => el.setAttribute('data-vd-fetch-again', value),
    changed: (el, value) => { el.setAttribute('data-vd-fetch', `{ url: '/a' }`); el.setAttribute('data-vd-fetch', value); },
  };
  const entry = `{ url: '/a', method: 'POST', on: 'load' }`;
  const ran = [];
  for (const [name, put] of Object.entries(ways)) {
    allow();
    assert.deepEqual((await run(entry, () => {}, { put })).sent, [], name);
    allow(true);
    if ((await run(entry, () => {}, { put })).sent.length) ran.push(name);
  }
  assert.ok(ran.includes('upper') && ran.includes('changed'), `CONTROL: allowed, they send: ${ran}`);
});

test('the wiring allows it: for every address, or by a rule that says true', async () => {
  const entry = `{ url: '/seen?x=1', method: 'post', on: 'load' }`;
  allow(true);
  assert.deepEqual((await run(entry)).sent, ['POST /seen']);
  const asked = [];
  allow((url, method, element) => { asked.push([url instanceof URL, url.href, method, element.localName]); return url.pathname === '/seen'; });
  assert.deepEqual((await run(entry)).sent, ['POST /seen']);
  assert.deepEqual(asked, [[true, 'http://127.0.0.1/seen?x=1', 'POST', 'button']], 'asked once, with the address, the method and the element');
  const other = await run(`{ url: '/other', method: 'POST', on: 'load' }`);
  assert.deepEqual([other.sent, other.codes], [[], ['fetch-auto-send']]);
  asked.length = 0;
  await run(`{ url: '/seen', on: 'load' }`);
  await run(`{ url: '/seen', method: 'POST' }`, (el) => el.click());
  assert.deepEqual(asked, [], 'not asked about a read, nor about a person\'s act');
  allow((url) => { url.pathname = '/moved'; return true; });
  assert.deepEqual((await run(entry)).sent, ['POST /seen'], 'a rule that writes to its address changes nothing');
});

test('only true allows, and a rule that throws does not', async () => {
  const entry = `{ url: '/a', method: 'POST', on: 'load' }`;
  for (const answer of [async () => true, () => 1, () => 'yes', () => undefined, () => ({}), 'true', 1, false, null]) {
    allow(answer);
    const got = await run(entry);
    assert.deepEqual([got.sent, got.codes], [[], ['fetch-auto-send']], String(answer));
  }
  said.length = 0;
  for (const thrown of [new Error('no such rule'), Object.create(null)]) {
    allow(() => { throw thrown; });
    const got = await run(entry);
    assert.deepEqual([got.sent, got.codes], [[], ['fetch-auto-send-threw']]);
  }
  const lines = said.filter((line) => line.includes('fetch-auto-send-threw'));
  assert.equal(lines.length, 1, `said, though plain refusals were said before: ${said.join('\n')}`);
  if (!isProduction) assert.ok(lines[0].includes('no such rule'), lines[0]);
  allow();
  assert.deepEqual((await run(entry)).sent, [], 'wired again without the option, the rule is gone');
});

test('development names the trigger, the method and the two ways out', { skip: isProduction }, async () => {
  allow();
  const [line = ''] = (await run(`{ url: '/a', method: 'put', on: 'load' }`)).texts;
  for (const part of [`on: 'load'`, 'PUT', 'a click or a submit', 'remote({ allowAutoSend:']) assert.ok(line.includes(part), `${part} in: ${line}`);
  said.length = 0;
  allow(true);
  assert.deepEqual(said.filter((entry) => entry.includes('unknown-option')), []);
});

const source = readFileSync(new URL('../packages/directives/src/remote.ts', import.meta.url), 'utf8');
/** The polling module reads options of the same entry, so it is read with it. */
const pollSource = withoutComments(readFileSync(new URL('../packages/directives/src/poll.ts', import.meta.url), 'utf8'));
/** What each option of an entry can do to the request. A key the source reads that is not here is red until it is sorted. */
const KEYS = { url: 'reads', on: 'reads', into: 'reads', place: 'reads', status: 'reads', debounce: 'reads', animate: 'reads', cache: 'reads', every: 'reads', idle: 'reads', when: 'reads', method: 'writes', body: 'writes' };
const keysOf = (text) => new Set([...text.matchAll(/\bread\('(\w+)'\)|\bcfg\[?'(\w+)'\]|\bcfg\.(\w+)/g)].map((m) => m[1] ?? m[2] ?? m[3]));

test('method and body are the only two options that make a fetch write', async () => {
  const fetchPart = source.slice(source.indexOf('const fetchDirective'), source.indexOf('const streamDirective'));
  assert.ok(fetchPart.length > 5000, 'the fetch directive was found');
  assert.deepEqual([...keysOf(pollSource)].sort(), ['every', 'idle', 'when'], 'the polling module was read');
  assert.deepEqual([...new Set([...keysOf(fetchPart), ...keysOf(pollSource)])].sort(), Object.keys(KEYS).sort());
  assert.ok(keysOf(`${fetchPart} read('verb')`).has('verb'), 'a new key is seen');
  wireDirectives([remote({ poll })]);
  const values = { url: `'/a'`, on: `'load'`, into: `'self'`, place: `'append'`, status: `'phase'`, debounce: '1', animate: 'true', cache: '1', every: `'60s'`, idle: `'15m'`, when: 'true' };
  const reads = Object.keys(KEYS).filter((key) => KEYS[key] === 'reads');
  assert.deepEqual(Object.keys(values).sort(), reads.slice().sort());
  const got = await run(`{ ${reads.map((key) => `${key}: ${values[key]}`).join(', ')} }`, () => {}, { state: `{ phase: '' }`, wait: 30 });
  assert.deepEqual([got.sent, got.bodies], [['GET /a'], [undefined]]);
});

test('no pack acts in a person\'s place: none clicks or submits', () => {
  const ACTS = /\.(?:click|submit|requestSubmit)\s*\(/;
  const packages = new URL('../packages/', import.meta.url);
  const files = ['directives', 'shared-utils', 'motion'].flatMap((name) =>
    readdirSync(new URL(`${name}/src/`, packages), { recursive: true }).map((file) => `${name}/src/${posix(file)}`)).filter((file) => file.endsWith('.ts'));
  assert.ok(files.length > 40, `${files.length} files`);
  assert.deepEqual(files.filter((file) => ACTS.test(withoutComments(readFileSync(new URL(file, packages), 'utf8')))), []);
  assert.ok(ACTS.test(withoutComments('el.click(); // said')) && ACTS.test('form.requestSubmit()'), 'a planted one is seen');
  assert.ok(!ACTS.test(withoutComments('/* el.click() */ go();')), 'a comment may name the calls');
});
