/**
 * **<vera-tree>'s form entry given its options as properties**, as JSX gives them, through the built bundle, both builds: what it
 * hands the platform at each choice, reset and restore. jsdom has no form values, so the internals here are a stand-in that keeps
 * what was written; `tests/browser/tree-form.test.js` asks the engines.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle', 'FormData'])
  globalThis[key] = win[key];
const written = new WeakMap();
win.HTMLElement.prototype.attachInternals = function attachInternals() {
  const record = { entries: [], missing: false, message: '' };
  written.set(this, record);
  return {
    setFormValue: (data) => (record.entries = data === null ? [] : [...data]),
    setValidity: (flags, message = '') => Object.assign(record, { missing: flags.valueMissing === true, message }),
  };
};
const { effect, flush, signal } = await load('core');
await load('vera-components/tree/form');

const settle = async () => {
  flush();
  await new Promise((resolve) => win.setTimeout(resolve, 5));
  flush();
};
const ITEMS = '<ul><li data-value="a" aria-selected="true"><span>A</span></li><li data-value="b"><span>B</span></li></ul>';
const mount = async (properties, inner = ITEMS) => {
  const host = document.createElement('vera-tree');
  host.setAttribute('aria-label', 'Sections');
  host.innerHTML = inner;
  Object.assign(host, properties);
  document.body.replaceChildren(host);
  await settle();
  return host;
};
const press = async (host, value) => {
  host.querySelector(`[data-value="${value}"] span`).dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  await settle();
};
const sent = (host) => written.get(host)?.entries ?? [];

test('a name and a selection given as properties are sent after a choice, a reset and a restore', async () => {
  const host = await mount({ selection: 'single', name: 'section' });
  assert.deepEqual(sent(host), [['section', 'a']], 'CONTROL: as it connects');
  await press(host, 'b');
  assert.deepEqual(sent(host), [['section', 'b']]);
  host.formResetCallback();
  assert.deepEqual(sent(host), [['section', 'a']], 'a reset');
  host.formStateRestoreCallback('["b"]');
  assert.deepEqual(sent(host), [['section', 'b']], 'a restore');
  host.name = 'part';
  await settle();
  await press(host, 'a');
  assert.deepEqual(sent(host), [['part', 'a']], 'a new name');
  for (const none of [null, undefined]) {
    host.name = 'part';
    await settle();
    assert.equal(sent(host).length, 1, 'CONTROL');
    host.name = none;
    await settle();
    assert.deepEqual(sent(host), [], String(none));
    await press(host, 'b');
    assert.deepEqual(sent(host), [], `${none}, after a choice`);
  }
});

test('required and its message given as properties hold after a change of the items; false and undefined are not required', async () => {
  const none = ITEMS.replace(' aria-selected="true"', '');
  const host = await mount({ selection: 'single', name: 'section', required: true, requiredMessage: 'Pick one' }, none);
  const missing = () => [written.get(host).missing, written.get(host).message];
  assert.deepEqual(missing(), [true, 'Pick one'], 'CONTROL: as it connects');
  await press(host, 'b');
  assert.deepEqual(missing(), [false, '']);
  host.querySelector('[data-value="b"]').setAttribute('aria-selected', 'false');
  await settle();
  assert.deepEqual(missing(), [true, 'Pick one']);
  for (const off of [false, undefined, null]) {
    host.required = true;
    await settle();
    assert.equal(missing()[0], true, 'CONTROL');
    host.required = off;
    await settle();
    assert.equal(missing()[0], false, String(off));
  }
});

test("a reset inside a page's own effect does not subscribe that effect to the tree", async () => {
  const host = await mount({ selection: 'single', name: 'section' });
  const again = signal(0);
  let runs = 0;
  const watch = effect(
    () => {
      runs += again.value >= 0 ? 1 : 0;
      host.formResetCallback();
    },
    { owner: {} },
  );
  watch.run();
  assert.equal(runs, 1);
  host.name = 'part';
  await settle();
  assert.equal(runs, 1);
  again.value = 1;
  await settle();
  assert.equal(runs, 2, 'CONTROL: it follows what it reads itself');
  watch.stop();
});
