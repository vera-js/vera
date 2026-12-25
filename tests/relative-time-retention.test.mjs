/**
 * **The first `<vera-relative-time>` of a page is let go when it leaves, while another is still followed** — measured by collection, in an isolated child process (`--expose-gc`). The clock has one
 * listener on the document, made when the first is followed: made in that one's scope, as a minifier puts it, it held the element for as long as anything was followed. A second element stays in the
 * page, so the clock runs on, and is still written. A planted one, held by a listener on the document, stays: the collection is read where it can be seen to fail.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { isProduction } from './dist.mjs';

const CHILD = `
  const { JSDOM } = await import('jsdom');
  const { window } = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = window[key];
  console.warn = () => {};
  const { load } = await import('./tests/dist.mjs');
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  await load('vera-components/relative-time');
  const task = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const words = [];
  const made = async (stays, planted) => {
    const host = document.createElement('vera-relative-time');
    host.innerHTML = '<time datetime="' + new Date(Date.now() - 3e6).toISOString() + '">then</time>';
    document.body.append(host);
    flush();
    await task(20);
    words.push(host.textContent);
    if (planted) document.addEventListener('formdata', () => host.isConnected);
    return stays ? host : new WeakRef(host);
  };
  const first = await made(false);
  const stays = await made(true);
  const planted = await made(false, true);
  const second = await made(false);
  for (const ref of [first, planted, second]) ref.deref().remove();
  flush();
  await task(200);
  /** jsdom's selector engine keeps what each selector last found; no engine does. */
  const impl = document[Object.getOwnPropertySymbols(document).find(({ description }) => description === 'impl')];
  const cached = impl._nwsapi !== undefined;
  delete impl._nwsapi;
  for (let i = 0; i < 8; i++) { global.gc(); await task(1); }
  /** The clock still hears the document, for the one that stays. */
  const Real = Date;
  globalThis.Date = class extends Real {
    constructor(...given) { given.length === 0 ? super(Real.now() + 36e5) : super(...given); }
    static now() { return Real.now() + 36e5; }
  };
  document.dispatchEvent(new window.Event('visibilitychange'));
  flush();
  await task(20);
  process.stdout.write(JSON.stringify({ cached, second: second.deref() !== undefined, words, first: first.deref() !== undefined, planted: planted.deref() !== undefined, later: stays.textContent }));
  process.exit(0);
`;

test('the first one of the page is collected once it left, and the clock goes on for the other', () => {
  const read = JSON.parse(execFileSync(process.execPath, [...(isProduction ? [] : ['--conditions', 'development']), '--expose-gc', '--no-warnings', '--input-type=module', '-e', CHILD], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));
  assert.equal(read.cached, true, "CONTROL: jsdom's selector engine is where the test empties it");
  assert.deepEqual(read.words, ['50 minutes ago', '50 minutes ago', '50 minutes ago', '50 minutes ago'], 'CONTROL: each was written');
  assert.equal(read.planted, true, 'CONTROL: what a listener on the document holds stays');
  assert.match(read.later, /^[12] hours? ago$/, 'the other is still followed');
  assert.equal(read.second, false, 'CONTROL: one that was not the first is held by nothing');
  assert.equal(read.first, false, 'the first is held by nothing');
});
