/**
 * **`remote()`'s options are checked by name** (an option it does not have is a mistake): `redirects` is one of them, and
 * a near miss (`redirect`) is still named, in development. Its own file, so its own process: wiring the pack sets the
 * page's remote settings, which no other file's rows should inherit.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';
import { printed } from './console-args.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://127.0.0.1/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'location']) globalThis[k] = dom.window[k];
const { wireDirectives, expressions, interactions, remote } = await load('directives');

test('redirects is an option of remote(); a near miss is named in development', () => {
  const said = [];
  const orig = console.warn;
  console.warn = (...a) => { said.push(printed(a).join(' ')); };
  try {
    wireDirectives([expressions, interactions, remote({ headers: { 'x-token': 'T' }, redirects: true })]);
    assert.deepEqual(said.filter((line) => line.includes('unknown-option')), [], 'redirects and headers are known');
    wireDirectives([remote({ redirect: true })]);
    const named = said.filter((line) => line.includes('unknown-option') && line.includes('redirect'));
    if (isProduction) assert.equal(named.length, 0, 'production carries no option check');
    else assert.equal(named.length, 1, `CONTROL: the near miss is named once (${said.join(' | ')})`);
  } finally {
    console.warn = orig;
  }
});
