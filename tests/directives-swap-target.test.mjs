/**
 * **A swap never writes into a `<style>` or a `<script>`** (`swap-refused-target`), by `data-vd-fetch` or by
 * `data-vd-stream`, in any namespace and however it is placed. Where `into` names one, nothing is asked for; and the target
 * is asked again at every write, since the page may have changed. A poll has no row: its tick goes through the same `run`.
 * The server is real; the event source is a stand-in.
 */
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { createServer } from 'node:http';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const MARKUP = '<b class="arrived">x</b>';
/** The addresses asked for, and the answers held back until a row lets them go. */
const asked = [];
const held = [];
const server = createServer((req, res) => {
  asked.push(req.url);
  const json = req.url.includes('json');
  const answer = () => res.writeHead(200, { 'content-type': json ? 'application/json' : 'text/html' }).end(json ? '{"total":7}' : MARKUP);
  if (req.url.includes('held')) held.push(answer);
  else answer();
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
after(() => { server.closeAllConnections(); server.close(); });
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: `${ORIGIN}/` });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment',
  'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'CSSStyleSheet', 'location']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = (callback) => setTimeout(() => callback(performance.now()), 0);
globalThis.cancelAnimationFrame = clearTimeout;
console.warn = console.error = () => {};

const sources = [];
globalThis.EventSource = class {
  constructor(href) { this.href = href; this.readyState = 1; this.listeners = []; sources.push(this); }
  addEventListener(name, listener) { this.listeners.push(listener); }
  removeEventListener() {}
  say(data) { for (const listener of this.listeners) listener({ data, origin: ORIGIN }); }
  close() { this.readyState = 2; }
};

const { wireDirectives, interactions, expressions, remote, settled, rejections } = await load('directives');
wireDirectives([expressions, interactions, remote]);

const until = async (probe, what) => {
  const end = performance.now() + 4000;
  while (performance.now() < end) {
    await settled();
    if (probe()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(`timed out waiting for: ${what}`);
};
/** Longer than an answer from this machine takes: for what must not come. */
const quiet = async () => {
  await new Promise((resolve) => setTimeout(resolve, 60));
  await settled();
};
let id = 0;
const path = (kind = 'html') => `/${kind}-${++id}`;
const page = async (html) => {
  const host = document.createElement('div');
  host.innerHTML = `<div data-vd-state="{ total: 1, phase: 'none' }"><b class="total" data-vd-text="total"></b><i data-vd-text="phase"></i>${html}</div>`;
  /** A row that failed leaves its page: the next must not read it. */
  document.body.replaceChildren(host);
  await settled();
  const $ = (selector) => host.querySelector(selector);
  return { $, codes: (el) => rejections(el).map((r) => r.code), phase: () => $('i').textContent, close: async () => { host.remove(); await settled(); } };
};

/** What each target is written as; `it` is the element the swap would write into. */
const TARGETS = {
  style: (attributes, text) => `<style ${attributes}>${text}</style>`,
  script: (attributes, text) => `<script type="text/plain" ${attributes}>${text}</script>`,
  'svg style': (attributes, text) => `<svg><style ${attributes}>${text}</style></svg>`,
};
const div = (attributes, text) => `<div ${attributes}>${text}</div>`;

for (const [name, target] of Object.entries(TARGETS)) {
  for (const place of ['replace', 'append', 'prepend'])
    test(`fetch, ${place}: \`into\` names a ${name}: nothing is asked for or written; CONTROL: a div is`, async () => {
      const options = place === 'replace' ? '' : `, place: '${place}'`;
      const [to, control] = [path(), path()];
      const at = await page(`${target('class="it"', 'kept')}${div('class="shown"', '')}
        <button class="a" data-vd-fetch="{ url: '${to}', into: '.it', status: 'phase'${options} }"></button>
        <button class="b" data-vd-fetch="{ url: '${control}', into: '.shown'${options} }"></button>`);
      at.$('.a').click();
      at.$('.b').click();
      await until(() => at.$('.shown .arrived'), 'CONTROL: the div');
      await quiet();
      assert.deepEqual([asked.includes(to), at.$('.it').textContent, at.codes(at.$('.a')), at.phase()], [false, 'kept', ['swap-refused-target'], 'none']);
      assert.deepEqual([asked.includes(control), at.codes(at.$('.b'))], [true, []], 'CONTROL');
      await at.close();
    });

  test(`fetch on a ${name} itself, with no \`into\`: a state patch is applied, markup is refused, from the network and from the cache`, async () => {
    const [html, json] = [path(), path('json')];
    const at = await page(`${target(`class="it" data-vd-fetch="{ url: '${html}', cache: 60, status: 'phase' }"`, 'kept')}
      ${target(`class="patch" data-vd-fetch="{ url: '${json}' }"`, 'kept')}`);
    at.$('.patch').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await until(() => at.$('.total').textContent === '7', 'the patch');
    for (const turn of [1, 2]) {
      at.$('.it').dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await until(() => at.codes(at.$('.it')).length === turn && at.phase() === 'idle', `turn ${turn}: refused`);
      assert.deepEqual([at.$('.it').textContent, at.codes(at.$('.it')).at(-1)], ['kept', 'swap-refused-target'], `turn ${turn}`);
    }
    assert.equal(asked.filter((url) => url === html).length, 1, 'the second was the replay');
    await at.close();
  });

  test(`fetch: the target is a ${name} only when the answer comes: it is not written; CONTROL: a div then is`, async () => {
    for (const [late, codes] of [[target, ['swap-refused-target']], [div, []]]) {
      const to = path('held');
      held.length = 0;
      const at = await page(`${div('class="it first"', 'first')}${late('class="second"', 'kept')}<button data-vd-fetch="{ url: '${to}', into: '.it' }"></button>`);
      at.$('button').click();
      await until(() => held.length === 1, 'the request');
      at.$('.first').classList.remove('it');
      at.$('.second').classList.add('it');
      held.pop()();
      await until(() => at.codes(at.$('button')).length || at.$('.arrived'), 'the answer');
      assert.deepEqual([at.codes(at.$('button')), at.$('.second').textContent, at.$('.first').textContent], [codes, codes.length ? 'kept' : 'x', 'first']);
      await at.close();
    }
  });

  test(`stream: \`into\` names a ${name}: none is opened; with no \`into\`, or one that is it only later, its markup is refused`, async () => {
    const [named, own, later] = [path(), path(), path()];
    const at = await page(`${target('class="it"', 'kept')}${target(`class="own" data-vd-stream="{ url: '${own}' }"`, 'kept')}${div('class="now"', '')}${target('class="then"', 'kept')}
      <p class="a" data-vd-stream="{ url: '${named}', into: '.it' }"></p><p class="b" data-vd-stream="{ url: '${later}', into: '.now' }"></p>`);
    const source = (url) => sources.find((one) => one.href.endsWith(url));
    assert.deepEqual([source(named), at.codes(at.$('.a'))], [undefined, ['swap-refused-target']]);
    source(own).say('{"total":7}');
    source(own).say(MARKUP);
    source(later).say(MARKUP);
    await until(() => at.$('.now .arrived') && at.$('.total').textContent === '7', 'CONTROL: the div is written, and a patch applied');
    assert.deepEqual([at.$('.own').textContent, at.codes(at.$('.own'))], ['kept', ['swap-refused-target']]);
    at.$('.now').classList.remove('now');
    at.$('.then').classList.add('now');
    source(later).say(MARKUP);
    await until(() => at.codes(at.$('.b')).length, 'refused once it is one');
    assert.deepEqual([at.$('.then').textContent, at.codes(at.$('.b'))], ['kept', ['swap-refused-target']]);
    await at.close();
  });
}
