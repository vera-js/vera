/**
 * **A long select draws only the rows in view** (`@vera-components/select/window`). jsdom lays nothing out, so the window
 * sees its defaults (a 320 px view of 32 px rows, a view more on each side): these rows hold the counts, the ids, the sets
 * and the paths; the browser rows hold the scroll, the sizes and the anchoring.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of [
  'window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element',
  'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent',
  'KeyboardEvent', 'FormData', 'MutationObserver',
]) globalThis[key] = dom.window[key];

const { wire } = await load('core');
wire([(await load('renderer')).renderer, (await load('styles')).styles]);
await load('vera-components/select');

const frame = () => new Promise((resolve) => dom.window.requestAnimationFrame(resolve));
/** Frames until `ready` holds, at most 100: the window is a dynamic import. */
const until = async (ready, what) => {
  for (let i = 0; i < 100; i++) {
    if (ready()) return;
    await frame();
  }
  assert.fail(`never: ${what}`);
};
const root = (element) => element.shadowRoot ?? element;
const drawn = (element) => [...root(element).querySelectorAll('[part="option"]')];
const gaps = (element) => root(element).querySelectorAll('[part="gap"]').length;
const list = (element) => root(element).querySelector('[part="list"]');
const trigger = (element) => root(element).querySelector('[part="trigger"]');
const key = (element, name) =>
  trigger(element).dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

const many = (count, groups = 0) =>
  Array.from({ length: count }, (_, i) => ({
    label: `Option ${i}`,
    value: `v${i}`,
    ...(groups > 0 ? { group: `Group ${Math.floor(i / (count / groups))}` } : {}),
  }));

/** Made, given `options`, and waited on until the window (or, for a short list, a frame) has drawn. */
const mount = async (options, setup = () => {}) => {
  const element = dom.window.document.createElement('vera-select');
  setup(element);
  dom.window.document.body.append(element);
  element.options = options;
  await frame();
  if (options.length > 200) await until(() => gaps(element) > 0, 'the window drew');
  return element;
};

test('a short list is drawn whole and unchanged: no gap, no set size, no place', async () => {
  const element = await mount(many(12));
  element.open();
  await frame();
  assert.equal(drawn(element).length, 12);
  assert.equal(gaps(element), 0);
  assert.equal(root(element).querySelectorAll('[aria-setsize],[aria-posinset]').length, 0);
  element.remove();
});

test('1,500 options: the window loads as they are set, so the first open draws at most a window and its overscan', async () => {
  const element = await mount(many(1500));
  element.open();
  await frame();
  const rows = drawn(element);
  assert.ok(rows.length > 0 && rows.length <= 60, `drew ${rows.length} rows`);
  assert.equal(rows[0].getAttribute('data-index'), '0');
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length, 'ids are distinct');
  element.remove();
});

test('every drawn row says its place in the whole: "37 of 1,500"', async () => {
  const element = await mount(many(1500));
  element.open();
  await frame();
  for (const row of drawn(element)) {
    assert.equal(row.getAttribute('aria-setsize'), '1500');
    assert.equal(row.getAttribute('aria-posinset'), String(Number(row.getAttribute('data-index')) + 1));
  }
  element.remove();
});

test('grouped: the set is the group, the place is the row in it, and a drawn group keeps its heading', async () => {
  const element = await mount(many(1500, 3));
  element.open();
  key(element, 'End');
  await frame();
  await frame();
  const last = drawn(element).find((row) => row.getAttribute('data-index') === '1499');
  assert.ok(last, 'the last row is drawn once it is active');
  assert.equal(last.getAttribute('aria-setsize'), '500');
  assert.equal(last.getAttribute('aria-posinset'), '500');
  const group = last.closest('[part="group"]');
  assert.equal(group?.getAttribute('aria-label') ?? null, 'Group 2');
  assert.equal(group.querySelector('[part="group-label"]')?.textContent, 'Group 2');
  element.remove();
});

test('the active row is always drawn: End names a node that is there', async () => {
  const element = await mount(many(1500));
  element.open();
  await frame();
  key(element, 'End');
  await frame();
  const id = trigger(element).getAttribute('aria-activedescendant');
  assert.ok(id !== null, 'an active row is named');
  const target = root(element).querySelector(`[id="${id}"]`);
  assert.ok(target !== null, `aria-activedescendant="${id}" names a drawn row`);
  assert.equal(target.getAttribute('data-index'), '1499');
  element.remove();
});

test('a chosen row far down is drawn at the open', async () => {
  const element = await mount(many(1500));
  element.value = 'v1200';
  await frame();
  element.open();
  await frame();
  assert.ok(drawn(element).some((row) => row.getAttribute('data-index') === '1200'), 'the chosen row is drawn');
  element.remove();
});

test('the path is the whole count: a search below the threshold keeps the window, its list and its sets', async () => {
  const element = await mount(many(1500), (made) => made.setAttribute('searchable', ''));
  element.open();
  await frame();
  const before = list(element);
  const search = root(element).querySelector('[part="search"]');
  search.value = 'Option 14';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await frame();
  /** "Option 14" and "Option 140" to "Option 149", "Option 1400" to "Option 1499": 111 rows. */
  const rows = drawn(element);
  assert.ok(rows.length > 0 && rows.length <= 60, `drew ${rows.length} rows`);
  assert.equal(rows[0].getAttribute('aria-setsize'), '111');
  assert.equal(list(element), before, 'the same list');
  search.value = '';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await frame();
  assert.equal(list(element), before, 'the same list after clearing');
  assert.equal(drawn(element)[0].getAttribute('aria-setsize'), '1500');
  element.remove();
});
