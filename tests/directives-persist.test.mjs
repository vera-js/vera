/**
 * **`persist` — the cases shared with omni's persist.** A comma list, each entry on its own; a repeated entry once; an
 * overlap in one list refused as `persist-overlap`, naming the later entry, while the rest wire; dotted paths restored
 * through their root; nothing stored until the visitor changes it; storage that throws runs live-only, said once a page.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet', 'location', 'history', 'PopStateEvent']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
const storage = dom.window.localStorage;
Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => storage });

const { wireDirectives, interactions, settled, rejections, stateOf } = await load('directives');
wireDirectives([interactions]);

const doc = dom.window.document;
const mount = async (html) => {
  const host = doc.createElement('div');
  host.innerHTML = html;
  doc.body.appendChild(host);
  await settled();
  return host;
};
const stored = (key) => {
  const raw = storage.getItem(`vd:${key}`);
  return raw === null ? null : JSON.parse(raw);
};
const codes = (el, code) => rejections(el).filter((r) => r.code === code);

test('shared case 1: "theme, intent" restores both and stores both once changed', async () => {
  storage.clear();
  storage.setItem('vd:theme', JSON.stringify('dark'));
  const host = await mount(`<div data-vd-state="{ theme: 'light', intent: 'buy' }" data-vd-persist="theme, intent"></div>`);
  const carrier = host.firstElementChild;
  assert.equal(stateOf(carrier).theme, 'dark', 'the stored choice came back');
  assert.equal(stateOf(carrier).intent, 'buy', 'CONTROL: nothing stored, the default stands');
  stateOf(carrier).intent = 'rent';
  await settled();
  assert.deepEqual([stored('theme'), stored('intent')], ['dark', 'rent'], 'both entries are kept');
  host.remove();
  await settled();
});

test('shared case 2: a dotted entry beside another is kept; "cart, cart.items" is refused as an overlap', async () => {
  storage.clear();
  storage.setItem('vd:cart.items', JSON.stringify(['tea']));
  const host = await mount(`<div data-vd-state="{ theme: 'light', cart: { items: [], total: 4 } }" data-vd-persist="theme, cart.items"></div>`);
  const carrier = host.firstElementChild;
  assert.deepEqual(stateOf(carrier).cart, { items: ['tea'], total: 4 }, 'the path restored through its root, its sibling kept');
  assert.deepEqual(codes(carrier, 'persist-overlap'), [], 'CONTROL: no overlap here');
  host.remove();
  await settled();

  storage.clear();
  const both = await mount(`<div data-vd-state="{ theme: 'light', cart: { items: [] } }" data-vd-persist="theme, cart, cart.items"></div>`);
  const refused = codes(both.firstElementChild, 'persist-overlap');
  assert.equal(refused.length, 1, 'one entry refused');
  if (!isProduction) assert.match(refused[0].message, /"cart\.items"/, 'named: the later entry');
  stateOf(both.firstElementChild).theme = 'dark';
  await settled();
  assert.equal(stored('theme'), 'dark', 'the rest still wired');
  both.remove();
  await settled();
});

test('shared case 2b: an overlap is refused in either order; siblings are not an overlap', async () => {
  storage.clear();
  const host = await mount(`
    <div data-vd-state="{ cart: { items: [], total: 0 } }" data-vd-persist="cart.items, cart"></div>
    <p data-vd-state="{ cart: { items: [], total: 0 } }" data-vd-persist="cart.items, cart.total"></p>`);
  const [reversed, siblings] = [host.querySelector('div'), host.querySelector('p')];
  const refused = codes(reversed, 'persist-overlap');
  assert.equal(refused.length, 1, 'the prefix written second is refused too');
  if (!isProduction) assert.match(refused[0].message, /"cart"/, 'named: the later entry');
  assert.deepEqual(codes(siblings, 'persist-overlap'), [], 'two siblings under one root both wire');
  host.remove();
  await settled();
});

test('shared case 3: "theme, theme" is one entry', async () => {
  storage.clear();
  const host = await mount(`<div data-vd-state="{ theme: 'light' }" data-vd-persist="theme, theme"></div>`);
  const carrier = host.firstElementChild;
  stateOf(carrier).theme = 'dark';
  await settled();
  assert.equal(stored('theme'), 'dark');
  assert.deepEqual(rejections(carrier), [], 'a repeat is not a mistake to report');
  host.remove();
  await settled();
});

test('shared case 4: an unchanged default is never stored, so a changed site default reaches a visitor who never chose', async () => {
  storage.clear();
  const first = await mount(`<div data-vd-state="{ theme: 'light' }" data-vd-persist="theme"></div>`);
  await settled();
  assert.equal(stored('theme'), null, 'the first visit stored nothing');
  first.remove();
  await settled();

  const later = await mount(`<div data-vd-state="{ theme: 'dark' }" data-vd-persist="theme"></div>`);
  const carrier = later.firstElementChild;
  assert.equal(stateOf(carrier).theme, 'dark', 'the new default reached them');
  stateOf(carrier).theme = 'light';
  await settled();
  assert.equal(stored('theme'), 'light', 'CONTROL: a change is stored');
  stateOf(carrier).theme = 'dark';
  await settled();
  assert.equal(stored('theme'), 'dark', 'and once chosen, a change back to the default is a choice too');
  later.remove();
  await settled();
});

test('shared case 5: storage that throws runs live-only, said once a page however many lists', async () => {
  const lines = [];
  const warn = console.warn;
  console.warn = (...args) => lines.push(args.map(String).join(' '));
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => { throw new dom.window.DOMException('denied', 'SecurityError'); } });
  try {
    const host = await mount(`
      <div data-vd-state="{ theme: 'light', intent: 'buy' }" data-vd-persist="theme, intent"></div>
      <p data-vd-state="{ theme: 'light' }" data-vd-persist="theme"></p>`);
    const [list, single] = [host.querySelector('div'), host.querySelector('p')];
    assert.equal(codes(list, 'persist-unavailable').length, 1, 'one note for a list of two');
    assert.equal(codes(single, 'persist-unavailable').length, 1, 'and one for the other element');
    stateOf(list).theme = 'dark';
    await settled();
    assert.equal(stateOf(list).theme, 'dark', 'the state still works, live');
    assert.equal(lines.filter((line) => line.includes('persist-unavailable')).length, 1, `the console says it once: ${lines.join(' | ')}`);
    host.remove();
    await settled();
  } finally {
    console.warn = warn;
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => storage });
  }
});

test('a stored value that does not parse drops that entry alone: the rest of the list is still remembered, and a change overwrites it', async () => {
  storage.clear();
  storage.setItem('vd:theme', '{not json');
  storage.setItem('vd:intent', JSON.stringify('rent'));
  const host = await mount(`<div data-vd-state="{ theme: 'light', intent: 'buy' }" data-vd-persist="theme, intent"></div>`);
  const carrier = host.firstElementChild;
  assert.deepEqual([stateOf(carrier).theme, stateOf(carrier).intent], ['light', 'rent'], 'the damaged entry keeps its default, the other restores');
  assert.equal(storage.getItem('vd:theme'), '{not json', 'the bad text is left in place (a rollback can still read what a newer deploy wrote)');
  assert.deepEqual(codes(carrier, 'persist-unavailable'), [], 'storage works, so nothing says otherwise');
  stateOf(carrier).theme = 'dark';
  stateOf(carrier).intent = 'sell';
  await settled();
  assert.deepEqual([stored('theme'), stored('intent')], ['dark', 'sell'], 'both entries still save');
  host.remove();
  await settled();
});
