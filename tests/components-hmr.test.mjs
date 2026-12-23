/**
 * **A component's registration guard lets hmr swap it**. Every component's register module defines its tag
 * only when the tag is free, so a real second copy of the package warns `defined-twice` and stands down. Under
 * `@verajs/hmr` (development), the module evaluated again (a fresh URL, as a Vite re-run is) finds its tag held by the
 * class hmr registered, which hmr marks with `Symbol.for('vera.hot')`: the guard reads the mark and defines again, so
 * hmr swaps the live elements. Before the guard read it, the re-run warned and the live elements kept the old code.
 *
 * A swap is read off the registered prototype: hmr copies the new class's members onto it, so its accessors and methods
 * are the new evaluation's functions (its declared attributes' accessors; the lifecycle callbacks are hmr's forwarders,
 * kept). CONTROL: core's own `define` of a tag with an attribute, twice under hmr, is read the same way. One row per
 * guard form the components use: the one-line form (button), select's helper, tree's form entry. The stand-down of a
 * real second copy without hmr stays held by each package's own rows (`tests/<name>-package.test.mjs`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { distUrl, isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'HTMLButtonElement', 'HTMLInputElement', 'HTMLTemplateElement', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'InputEvent', 'ElementInternals'])
  if (dom.window[key] !== undefined) globalThis[key] = dom.window[key];
const { define, html, wire, flush } = await load('core');
const { renderer } = await load('renderer');
const { hmr } = await load('hmr');
wire([renderer, hmr]);
const settle = async () => { flush(); await new Promise((resolve) => setTimeout(resolve, 0)); flush(); };

/** Every function on a prototype (methods, getters, setters), by key: hmr's swap replaces them with the new ones. */
const functionsOf = (proto) => {
  const out = new Map();
  for (const key of Reflect.ownKeys(proto)) {
    const d = Reflect.getOwnPropertyDescriptor(proto, key);
    for (const f of [d.value, d.get, d.set]) if (typeof f === 'function') out.set(`${String(key)}:${f === d.value ? 'value' : f === d.get ? 'get' : 'set'}`, f);
  }
  return out;
};
/** How many of the prototype's functions are new since `before`: a swap renews the ones the new class brings. */
const renewed = (proto, before) => [...functionsOf(proto)].filter(([key, f]) => before.has(key) && before.get(key) !== f).length;

/** The second evaluation, with everything it says captured: the swap, the warnings and a throw, if any. */
const again = async (tag, run) => {
  const Registered = customElements.get(tag);
  const before = functionsOf(Registered.prototype);
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(args.join(' '));
  let threw = null;
  try {
    await run();
    await settle();
  } catch (error) {
    threw = error;
  } finally {
    console.warn = warn;
  }
  return { renewed: renewed(Registered.prototype, before), kept: customElements.get(tag) === Registered, said, threw, marked: Registered[Symbol.for('vera.hot')] === true, total: before.size };
};

test('CONTROL: core\'s own define, twice under hmr, swaps (renewed functions, nothing said, nothing thrown)', { skip: isProduction && 'hmr is development-only' }, async () => {
  define({ tag: 'x-hmr-guard-control', attributes: ['label'] }, () => () => html`<i>one</i>`);
  const live = document.body.appendChild(document.createElement('x-hmr-guard-control'));
  await settle();
  const seen = await again('x-hmr-guard-control', () => define({ tag: 'x-hmr-guard-control', attributes: ['label'] }, () => () => html`<i>two</i>`));
  assert.equal(seen.threw, null);
  assert.deepEqual(seen.said, []);
  assert.equal(seen.kept, true, 'hmr keeps the registered class and swaps its members');
  assert.ok(seen.total > 0 && seen.renewed > 0, `the swap is seen on the prototype: ${seen.renewed} of ${seen.total} functions renewed`);
  assert.match(live.textContent || live.shadowRoot?.textContent || '', /two/);
  live.remove();
});

for (const [form, name, tag] of [
  ['the one-line guard', 'vera-components/button', 'vera-button'],
  ['select\'s own define helper', 'vera-components/select', 'vera-select'],
  ['tree\'s form entry', 'vera-components/tree/form', 'vera-tree'],
])
  test(`${form} (${tag}): its register evaluated again under hmr ${isProduction ? 'stands down (hmr is development-only)' : 'defines again, and hmr swaps the live element'}`, async () => {
    await import(distUrl(name, '?hmr-guard=1'));
    const live = document.body.appendChild(document.createElement(tag));
    await settle();
    assert.equal(isProduction || customElements.get(tag)[Symbol.for('vera.hot')] === true, true, 'CONTROL: hmr registered (and marked) the class');
    const seen = await again(tag, () => import(distUrl(name, '?hmr-guard=2')));
    assert.equal(seen.threw, null, String(seen.threw));
    assert.equal(seen.kept, true);
    if (isProduction) assert.equal(seen.renewed, 0, 'production: nothing swaps');
    else {
      assert.deepEqual(seen.said.filter((line) => line.includes('defined-twice')), [], 'no defined-twice for a tag hmr manages');
      assert.ok(seen.renewed > 0, `the second define went through hmr's swap: ${seen.renewed} of ${seen.total} functions renewed`);
    }
    assert.equal(live.isConnected, true, 'the live element is kept');
    live.remove();
  });
